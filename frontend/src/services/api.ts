/**
 * Mini-Billing data layer.
 *
 * This is the ONLY place the UI gets data from. Every function is async and returns
 * plain objects, backed by an in-memory mock. To connect the real Java API, keep the
 * exported function signatures and replace each body with an HTTP call.
 */
import type {
  BillingRunResult,
  Customer,
  CustomerInput,
  CustomerUsage,
  DashboardSummary,
  Invoice,
  InvoiceItem,
  InvoiceStatus,
  Plan,
  PlanInput,
  PlanRevenue,
  RegisterUsageInput,
  Subscription,
  UsageEvent,
  UsageSummary,
  UsageType,
} from "@/types/billing";

// ---------------------------------------------------------------------------
// Mock infrastructure
// ---------------------------------------------------------------------------

const LATENCY_MS = 180;
const TAX_RATE = 0.18;
const BUSINESS_DISCOUNT_RATE = 0.05;
/** An invoice is flagged when it exceeds this multiple of the subscription's average. */
const ANOMALY_FACTOR = 2;

interface Db {
  plans: Plan[];
  customers: Customer[];
  subscriptions: Subscription[];
  usageEvents: UsageEvent[];
  invoices: Invoice[];
  /** Billing cycle each usage event belongs to (internal bookkeeping). */
  eventCycle: Map<string, string>;
  sequence: number;
}

let db: Db | null = null;

function getDb(): Db {
  db ??= createSeed();
  return db;
}

function respond<T>(value: T): Promise<T> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(structuredClone(value)), LATENCY_MS);
  });
}

function fail(message: string): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error(message)), LATENCY_MS);
  });
}

const round2 = (value: number) => Math.round(value * 100) / 100;
const pad2 = (value: number) => String(value).padStart(2, "0");

function nextCycle(cycle: string): string {
  const year = Number(cycle.slice(0, 4));
  const month = Number(cycle.slice(5, 7));
  return month === 12 ? `${year + 1}-01` : `${year}-${pad2(month + 1)}`;
}

function nextId(state: Db, prefix: string): string {
  state.sequence += 1;
  return `${prefix}-${state.sequence}`;
}

function latestBilledCycle(state: Db): string {
  return state.invoices.reduce((max, inv) => (inv.cycle > max ? inv.cycle : max), "0000-00");
}

function openCycle(state: Db): string {
  return nextCycle(latestBilledCycle(state));
}

function allowanceFor(plan: Plan, type: UsageType): number {
  if (type === "DATA") return plan.dataAllowanceMb;
  if (type === "VOICE") return plan.voiceAllowanceMin;
  return plan.smsAllowance;
}

function overageRateFor(plan: Plan, type: UsageType): number {
  if (type === "DATA") return plan.dataOverageRatePerMb;
  if (type === "VOICE") return plan.voiceOverageRatePerMin;
  return plan.smsOverageRate;
}

function eventsInCycle(state: Db, subscriptionId: string, cycle: string): UsageEvent[] {
  return state.usageEvents.filter(
    (event) => event.subscriptionId === subscriptionId && state.eventCycle.get(event.id) === cycle,
  );
}

function usedInCycle(state: Db, subscriptionId: string, cycle: string, type: UsageType): number {
  return eventsInCycle(state, subscriptionId, cycle)
    .filter((event) => event.type === type)
    .reduce((sum, event) => sum + event.quantity, 0);
}

/** Only the part of the usage that exceeds the plan allowance is charged. */
function overageCharge(plan: Plan, type: UsageType, usedBefore: number, quantity: number): number {
  const allowance = allowanceFor(plan, type);
  const overBefore = Math.max(0, usedBefore - allowance);
  const overAfter = Math.max(0, usedBefore + quantity - allowance);
  return round2((overAfter - overBefore) * overageRateFor(plan, type));
}

const USAGE_LABEL: Record<UsageType, { name: string; unit: string }> = {
  DATA: { name: "Data", unit: "MB" },
  VOICE: { name: "Voice", unit: "min" },
  SMS: { name: "SMS", unit: "messages" },
};

function buildInvoice(
  state: Db,
  subscription: Subscription,
  plan: Plan,
  customer: Customer,
  cycle: string,
  status: InvoiceStatus,
): Invoice {
  const items: InvoiceItem[] = [
    { description: `${plan.name} — monthly fee`, amount: plan.basePrice },
  ];
  const events = eventsInCycle(state, subscription.id, cycle);
  for (const type of ["DATA", "VOICE", "SMS"] as const) {
    const ofType = events.filter((event) => event.type === type);
    const charged = round2(ofType.reduce((sum, event) => sum + event.chargedAmount, 0));
    if (charged > 0) {
      const used = ofType.reduce((sum, event) => sum + event.quantity, 0);
      const excess = Math.max(0, used - allowanceFor(plan, type));
      const label = USAGE_LABEL[type];
      items.push({
        description: `${label.name} overage (${excess.toLocaleString("en-US")} ${label.unit})`,
        amount: charged,
      });
    }
  }

  const subtotal = round2(items.reduce((sum, item) => sum + item.amount, 0));
  const discount =
    customer.customerType === "BUSINESS" ? round2(subtotal * BUSINESS_DISCOUNT_RATE) : 0;
  const tax = round2((subtotal - discount) * TAX_RATE);
  const total = round2(subtotal - discount + tax);

  const previous = state.invoices.filter((inv) => inv.subscriptionId === subscription.id);
  const average =
    previous.length > 0 ? previous.reduce((sum, inv) => sum + inv.total, 0) / previous.length : 0;

  return {
    id: `inv-${cycle}-${subscription.id.replace("sub-", "")}`,
    subscriptionId: subscription.id,
    customerId: customer.id,
    cycle,
    items,
    subtotal,
    discount,
    tax,
    total,
    dueDate: `${nextCycle(cycle)}-${pad2(subscription.billingDay)}`,
    status,
    anomaly: average > 0 && total > average * ANOMALY_FACTOR,
  };
}

// ---------------------------------------------------------------------------
// Seed data
// ---------------------------------------------------------------------------

/** Small deterministic generator so the mock data is identical on every load. */
function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SEED_BILLED_CYCLES = ["2026-09", "2026-10", "2026-11"] as const;
const SEED_OPEN_CYCLE = "2026-12";

function createSeed(): Db {
  const plans: Plan[] = [
    {
      id: "pln-001",
      name: "Start Prepaid 5GB",
      type: "PREPAID",
      dataAllowanceMb: 5120,
      voiceAllowanceMin: 100,
      smsAllowance: 50,
      basePrice: 29.9,
      dataOverageRatePerMb: 0.02,
      voiceOverageRatePerMin: 0.35,
      smsOverageRate: 0.15,
      status: "PUBLISHED",
      version: 1,
    },
    {
      id: "pln-002",
      name: "Control 15GB",
      type: "POSTPAID",
      dataAllowanceMb: 15360,
      voiceAllowanceMin: 500,
      smsAllowance: 200,
      basePrice: 59.9,
      dataOverageRatePerMb: 0.015,
      voiceOverageRatePerMin: 0.25,
      smsOverageRate: 0.1,
      status: "PUBLISHED",
      version: 3,
    },
    {
      id: "pln-003",
      name: "Unlimited Pro 50GB",
      type: "POSTPAID",
      dataAllowanceMb: 51200,
      voiceAllowanceMin: 2000,
      smsAllowance: 1000,
      basePrice: 119.9,
      dataOverageRatePerMb: 0.01,
      voiceOverageRatePerMin: 0.2,
      smsOverageRate: 0.08,
      status: "PUBLISHED",
      version: 1,
    },
    {
      id: "pln-004",
      name: "Business Fleet 100GB",
      type: "POSTPAID",
      dataAllowanceMb: 102400,
      voiceAllowanceMin: 5000,
      smsAllowance: 2000,
      basePrice: 249.9,
      dataOverageRatePerMb: 0.008,
      voiceOverageRatePerMin: 0.15,
      smsOverageRate: 0.05,
      status: "ARCHIVED",
      version: 2,
    },
  ];

  const customers: Customer[] = [
    {
      id: "cus-001",
      name: "Mariana Costa",
      document: "328.417.906-52",
      customerType: "INDIVIDUAL",
      email: "mariana.costa@email.com.br",
      status: "ACTIVE",
    },
    {
      id: "cus-002",
      name: "Rafael Oliveira",
      document: "104.662.378-19",
      customerType: "INDIVIDUAL",
      email: "rafael.oliveira@email.com.br",
      status: "ACTIVE",
    },
    {
      id: "cus-003",
      name: "Nexa Logística Ltda",
      document: "27.418.903/0001-64",
      customerType: "BUSINESS",
      email: "financeiro@nexalogistica.com.br",
      status: "ACTIVE",
    },
    {
      id: "cus-004",
      name: "Beatriz Almeida",
      document: "451.209.837-40",
      customerType: "INDIVIDUAL",
      email: "bia.almeida@email.com.br",
      status: "ACTIVE",
    },
    {
      id: "cus-005",
      name: "Thiago Santos",
      document: "219.584.763-08",
      customerType: "INDIVIDUAL",
      email: "thiago.santos@email.com.br",
      status: "ACTIVE",
    },
    {
      id: "cus-006",
      name: "Aurora Tech Soluções S.A.",
      document: "08.731.556/0001-20",
      customerType: "BUSINESS",
      email: "contas@auroratech.com.br",
      status: "ACTIVE",
    },
    {
      id: "cus-007",
      name: "Camila Ferreira",
      document: "673.920.145-77",
      customerType: "INDIVIDUAL",
      email: "camila.ferreira@email.com.br",
      status: "ACTIVE",
    },
    {
      id: "cus-008",
      name: "Lucas Pereira",
      document: "590.318.264-33",
      customerType: "INDIVIDUAL",
      email: "lucas.pereira@email.com.br",
      status: "SUSPENDED",
    },
  ];

  const subscriptions: Subscription[] = [
    {
      id: "sub-001",
      customerId: "cus-001",
      planId: "pln-002",
      startDate: "2025-03-10",
      billingDay: 10,
      status: "ACTIVE",
    },
    {
      id: "sub-002",
      customerId: "cus-002",
      planId: "pln-001",
      startDate: "2025-08-02",
      billingDay: 2,
      status: "ACTIVE",
      prepaidBalance: 42.5,
    },
    {
      id: "sub-003",
      customerId: "cus-003",
      planId: "pln-004",
      startDate: "2024-11-05",
      billingDay: 5,
      status: "ACTIVE",
    },
    {
      id: "sub-004",
      customerId: "cus-003",
      planId: "pln-004",
      startDate: "2025-02-05",
      billingDay: 5,
      status: "ACTIVE",
    },
    {
      id: "sub-005",
      customerId: "cus-004",
      planId: "pln-003",
      startDate: "2025-06-15",
      billingDay: 15,
      status: "ACTIVE",
    },
    {
      id: "sub-006",
      customerId: "cus-005",
      planId: "pln-001",
      startDate: "2026-01-20",
      billingDay: 20,
      status: "ACTIVE",
      prepaidBalance: 8.2,
    },
    {
      id: "sub-007",
      customerId: "cus-006",
      planId: "pln-004",
      startDate: "2025-04-20",
      billingDay: 20,
      status: "ACTIVE",
    },
    {
      id: "sub-008",
      customerId: "cus-007",
      planId: "pln-002",
      startDate: "2025-09-25",
      billingDay: 25,
      status: "ACTIVE",
    },
    {
      id: "sub-009",
      customerId: "cus-008",
      planId: "pln-002",
      startDate: "2025-01-08",
      billingDay: 8,
      status: "CANCELLED",
    },
  ];

  const state: Db = {
    plans,
    customers,
    subscriptions,
    usageEvents: [],
    invoices: [],
    eventCycle: new Map(),
    sequence: 1000,
  };

  // How much of the allowance each subscription typically consumes per cycle.
  const usageProfile: Record<string, number> = {
    "sub-001": 0.72,
    "sub-002": 0.55,
    "sub-003": 1.06,
    "sub-004": 0.8,
    "sub-005": 0.93,
    "sub-006": 0.9,
    "sub-007": 1.1,
    "sub-008": 0.6,
    "sub-009": 0.85,
  };
  const typeShare: Record<UsageType, number> = { DATA: 1, VOICE: 0.6, SMS: 0.4 };
  const random = createRandom(20261208);
  let eventNumber = 0;

  for (const subscription of subscriptions) {
    const plan = plans.find((p) => p.id === subscription.planId);
    if (!plan) continue;
    const profile = usageProfile[subscription.id] ?? 0.7;

    for (const cycle of [...SEED_BILLED_CYCLES, SEED_OPEN_CYCLE]) {
      const partial = cycle === SEED_OPEN_CYCLE;
      if (partial && subscription.status === "CANCELLED") continue;

      const drafts: {
        type: UsageType;
        quantity: number;
        day: number;
        hour: number;
        minute: number;
      }[] = [];
      for (const type of ["DATA", "VOICE", "SMS"] as const) {
        let factor = profile * typeShare[type] * (0.94 + random() * 0.12);
        // A roaming spike that later shows up as a billing anomaly.
        if (subscription.id === "sub-008" && cycle === "2026-11" && type === "DATA") factor = 2.05;
        if (partial) factor *= 0.28;

        const total = allowanceFor(plan, type) * factor;
        const count = partial
          ? type === "DATA"
            ? 2
            : 1
          : type === "DATA"
            ? 4
            : type === "VOICE"
              ? 3
              : 2;
        const weights = Array.from({ length: count }, () => 0.6 + random());
        const weightSum = weights.reduce((sum, w) => sum + w, 0);
        for (const weight of weights) {
          drafts.push({
            type,
            quantity: Math.max(1, Math.round((total * weight) / weightSum)),
            day: 1 + Math.floor(random() * (partial ? 7 : 28)),
            hour: 7 + Math.floor(random() * 15),
            minute: Math.floor(random() * 60),
          });
        }
      }

      drafts.sort((a, b) => a.day - b.day || a.hour - b.hour || a.minute - b.minute);
      for (const draft of drafts) {
        eventNumber += 1;
        const id = `evt-${String(eventNumber).padStart(4, "0")}`;
        const usedBefore = usedInCycle(state, subscription.id, cycle, draft.type);
        state.usageEvents.push({
          id,
          subscriptionId: subscription.id,
          type: draft.type,
          quantity: draft.quantity,
          occurredAt: `${cycle}-${pad2(draft.day)}T${pad2(draft.hour)}:${pad2(draft.minute)}:00Z`,
          chargedAmount: overageCharge(plan, draft.type, usedBefore, draft.quantity),
        });
        state.eventCycle.set(id, cycle);
      }
    }
  }

  const statusOverrides: Record<string, InvoiceStatus> = {
    "2026-10:sub-009": "OVERDUE",
    "2026-11:sub-001": "OPEN",
    "2026-11:sub-004": "OVERDUE",
    "2026-11:sub-005": "OPEN",
    "2026-11:sub-007": "OPEN",
    "2026-11:sub-008": "OPEN",
    "2026-11:sub-009": "CANCELLED",
  };

  for (const cycle of SEED_BILLED_CYCLES) {
    for (const subscription of subscriptions) {
      const plan = plans.find((p) => p.id === subscription.planId);
      const customer = customers.find((c) => c.id === subscription.customerId);
      if (!plan || !customer || plan.type !== "POSTPAID") continue;
      const status = statusOverrides[`${cycle}:${subscription.id}`] ?? "PAID";
      state.invoices.push(buildInvoice(state, subscription, plan, customer, cycle, status));
    }
  }

  return state;
}

// ---------------------------------------------------------------------------
// Plans
// ---------------------------------------------------------------------------

export function getPlans(): Promise<Plan[]> {
  return respond(getDb().plans);
}

export function getPlan(id: string): Promise<Plan> {
  const plan = getDb().plans.find((p) => p.id === id);
  return plan ? respond(plan) : fail("Plan not found");
}

/** New plans always start at version 1. */
export function createPlan(input: PlanInput): Promise<Plan> {
  const state = getDb();
  const plan: Plan = { ...input, id: nextId(state, "pln"), version: 1 };
  state.plans.push(plan);
  return respond(plan);
}

/** Published plans are immutable: use createPlanVersion instead. */
export function updatePlan(id: string, input: PlanInput): Promise<Plan> {
  const state = getDb();
  const index = state.plans.findIndex((p) => p.id === id);
  const current = state.plans[index];
  if (!current) return fail("Plan not found");
  if (current.status === "PUBLISHED") {
    return fail("Published plans cannot be edited. Create a new version instead.");
  }
  const updated: Plan = { ...input, id: current.id, version: current.version };
  state.plans[index] = updated;
  return respond(updated);
}

/** Copies a plan into a new DRAFT with version + 1. The original is left untouched. */
export function createPlanVersion(id: string): Promise<Plan> {
  const state = getDb();
  const source = state.plans.find((p) => p.id === id);
  if (!source) return fail("Plan not found");
  const copy: Plan = {
    ...source,
    id: nextId(state, "pln"),
    status: "DRAFT",
    version: source.version + 1,
  };
  state.plans.push(copy);
  return respond(copy);
}

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------

export function getCustomers(params: { search?: string } = {}): Promise<Customer[]> {
  const term = params.search?.trim().toLowerCase() ?? "";
  const customers = getDb().customers;
  if (!term) return respond(customers);
  return respond(
    customers.filter((customer) =>
      [customer.name, customer.document, customer.email].some((field) =>
        field.toLowerCase().includes(term),
      ),
    ),
  );
}

export function getCustomer(id: string): Promise<Customer> {
  const customer = getDb().customers.find((c) => c.id === id);
  return customer ? respond(customer) : fail("Customer not found");
}

export function createCustomer(input: CustomerInput): Promise<Customer> {
  const state = getDb();
  const customer: Customer = { ...input, id: nextId(state, "cus") };
  state.customers.push(customer);
  return respond(customer);
}

// ---------------------------------------------------------------------------
// Subscriptions and usage
// ---------------------------------------------------------------------------

export function getSubscriptions(params: { customerId?: string } = {}): Promise<Subscription[]> {
  const subscriptions = getDb().subscriptions;
  return respond(
    params.customerId
      ? subscriptions.filter((sub) => sub.customerId === params.customerId)
      : subscriptions,
  );
}

export function getSubscription(id: string): Promise<Subscription> {
  const subscription = getDb().subscriptions.find((sub) => sub.id === id);
  return subscription ? respond(subscription) : fail("Subscription not found");
}

/** Usage history of a subscription, newest first. */
export function getUsageEvents(subscriptionId: string): Promise<UsageEvent[]> {
  const events = getDb()
    .usageEvents.filter((event) => event.subscriptionId === subscriptionId)
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  return respond(events);
}

export function getUsageSummary(subscriptionId: string): Promise<UsageSummary> {
  const state = getDb();
  if (!state.subscriptions.some((sub) => sub.id === subscriptionId)) {
    return fail("Subscription not found");
  }
  const cycle = openCycle(state);
  return respond({
    subscriptionId,
    cycle,
    dataUsedMb: usedInCycle(state, subscriptionId, cycle, "DATA"),
    voiceUsedMin: usedInCycle(state, subscriptionId, cycle, "VOICE"),
    smsUsed: usedInCycle(state, subscriptionId, cycle, "SMS"),
  });
}

/**
 * Records usage in the open cycle. Usage inside the plan allowance is free; the
 * excess is charged at the plan's overage rate and, for prepaid subscriptions,
 * deducted from the prepaid balance.
 */
export function registerUsage(input: RegisterUsageInput): Promise<UsageEvent> {
  const state = getDb();
  const subscription = state.subscriptions.find((sub) => sub.id === input.subscriptionId);
  if (!subscription) return fail("Subscription not found");
  if (subscription.status !== "ACTIVE") return fail("This subscription is cancelled.");
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    return fail("Quantity must be greater than zero.");
  }
  const plan = state.plans.find((p) => p.id === subscription.planId);
  if (!plan) return fail("Plan not found");

  const cycle = openCycle(state);
  const usedBefore = usedInCycle(state, subscription.id, cycle, input.type);
  const event: UsageEvent = {
    id: nextId(state, "evt"),
    subscriptionId: subscription.id,
    type: input.type,
    quantity: input.quantity,
    occurredAt: new Date().toISOString(),
    chargedAmount: overageCharge(plan, input.type, usedBefore, input.quantity),
  };
  state.usageEvents.push(event);
  state.eventCycle.set(event.id, cycle);

  if (subscription.prepaidBalance !== undefined) {
    subscription.prepaidBalance = round2(
      Math.max(0, subscription.prepaidBalance - event.chargedAmount),
    );
  }
  return respond(event);
}

// ---------------------------------------------------------------------------
// Invoices
// ---------------------------------------------------------------------------

/** Invoices, newest cycle first. */
export function getInvoices(params: { status?: InvoiceStatus } = {}): Promise<Invoice[]> {
  const invoices = getDb()
    .invoices.filter((inv) => !params.status || inv.status === params.status)
    .sort((a, b) => b.cycle.localeCompare(a.cycle) || a.id.localeCompare(b.id));
  return respond(invoices);
}

export function getInvoice(id: string): Promise<Invoice> {
  const invoice = getDb().invoices.find((inv) => inv.id === id);
  return invoice ? respond(invoice) : fail("Invoice not found");
}

/**
 * Closes the open cycle: creates one OPEN invoice per active postpaid subscription
 * and starts the next cycle.
 */
export function runBillingCycle(): Promise<BillingRunResult> {
  const state = getDb();
  const cycle = openCycle(state);
  const created: Invoice[] = [];
  for (const subscription of state.subscriptions) {
    if (subscription.status !== "ACTIVE") continue;
    const plan = state.plans.find((p) => p.id === subscription.planId);
    const customer = state.customers.find((c) => c.id === subscription.customerId);
    if (!plan || !customer || plan.type !== "POSTPAID") continue;
    created.push(buildInvoice(state, subscription, plan, customer, cycle, "OPEN"));
  }
  if (created.length === 0) return fail("There are no active postpaid subscriptions to bill.");
  state.invoices.push(...created);
  return respond({ cycle, invoicesCreated: created.length });
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export function getDashboardSummary(): Promise<DashboardSummary> {
  const state = getDb();
  const cycle = latestBilledCycle(state);
  const cycleInvoices = state.invoices.filter(
    (inv) => inv.cycle === cycle && inv.status !== "CANCELLED",
  );
  const overdue = state.invoices.filter((inv) => inv.status === "OVERDUE");

  const revenueByPlan: PlanRevenue[] = [];
  for (const invoice of cycleInvoices) {
    const subscription = state.subscriptions.find((sub) => sub.id === invoice.subscriptionId);
    const plan = state.plans.find((p) => p.id === subscription?.planId);
    if (!plan) continue;
    const entry = revenueByPlan.find((row) => row.planId === plan.id);
    if (entry) entry.revenue = round2(entry.revenue + invoice.total);
    else revenueByPlan.push({ planId: plan.id, planName: plan.name, revenue: invoice.total });
  }
  revenueByPlan.sort((a, b) => b.revenue - a.revenue);

  const usage: CustomerUsage[] = state.customers.map((customer) => {
    const row: CustomerUsage = {
      customerId: customer.id,
      customerName: customer.name,
      dataUsedMb: 0,
      voiceUsedMin: 0,
      smsUsed: 0,
    };
    for (const subscription of state.subscriptions) {
      if (subscription.customerId !== customer.id) continue;
      row.dataUsedMb += usedInCycle(state, subscription.id, cycle, "DATA");
      row.voiceUsedMin += usedInCycle(state, subscription.id, cycle, "VOICE");
      row.smsUsed += usedInCycle(state, subscription.id, cycle, "SMS");
    }
    return row;
  });
  usage.sort((a, b) => b.dataUsedMb - a.dataUsedMb);

  return respond({
    cycle,
    cycleRevenue: round2(cycleInvoices.reduce((sum, inv) => sum + inv.total, 0)),
    overdueInvoices: overdue.length,
    overdueAmount: round2(overdue.reduce((sum, inv) => sum + inv.total, 0)),
    activeCustomers: state.customers.filter((c) => c.status === "ACTIVE").length,
    totalCustomers: state.customers.length,
    revenueByPlan,
    topCustomersByUsage: usage.slice(0, 5),
  });
}

/** Test helper: restores the mock data to its initial state. */
export function resetMockData(): void {
  db = null;
}
