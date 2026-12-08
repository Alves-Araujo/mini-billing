// Domain types for Mini-Billing. Field names mirror the future Java API contract.

export type PlanType = "PREPAID" | "POSTPAID";
export type PlanStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export interface Plan {
  id: string;
  name: string;
  type: PlanType;
  dataAllowanceMb: number;
  voiceAllowanceMin: number;
  smsAllowance: number;
  basePrice: number;
  dataOverageRatePerMb: number;
  voiceOverageRatePerMin: number;
  smsOverageRate: number;
  status: PlanStatus;
  version: number;
}

export type PlanInput = Omit<Plan, "id" | "version">;

export type CustomerType = "INDIVIDUAL" | "BUSINESS";
export type CustomerStatus = "ACTIVE" | "SUSPENDED";

export interface Customer {
  id: string;
  name: string;
  document: string;
  customerType: CustomerType;
  email: string;
  status: CustomerStatus;
}

export type CustomerInput = Omit<Customer, "id">;

export type SubscriptionStatus = "ACTIVE" | "CANCELLED";

export interface Subscription {
  id: string;
  customerId: string;
  planId: string;
  startDate: string;
  billingDay: number;
  status: SubscriptionStatus;
  /** Only present for prepaid subscriptions. */
  prepaidBalance?: number;
}

export type UsageType = "DATA" | "VOICE" | "SMS";

export interface UsageEvent {
  id: string;
  subscriptionId: string;
  type: UsageType;
  quantity: number;
  occurredAt: string;
  chargedAmount: number;
}

export interface RegisterUsageInput {
  subscriptionId: string;
  type: UsageType;
  quantity: number;
}

export type InvoiceStatus = "OPEN" | "OVERDUE" | "PAID" | "CANCELLED";

export interface InvoiceItem {
  description: string;
  amount: number;
}

export interface Invoice {
  id: string;
  subscriptionId: string;
  customerId: string;
  /** Billing cycle in YYYY-MM format, e.g. "2026-11". */
  cycle: string;
  items: InvoiceItem[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  dueDate: string;
  status: InvoiceStatus;
  anomaly: boolean;
}

// ---------- Aggregated views returned by the API ----------

/** Consumption of a subscription in its open (not yet billed) cycle. */
export interface UsageSummary {
  subscriptionId: string;
  cycle: string;
  dataUsedMb: number;
  voiceUsedMin: number;
  smsUsed: number;
}

export interface BillingRunResult {
  cycle: string;
  invoicesCreated: number;
}

export interface PlanRevenue {
  planId: string;
  planName: string;
  revenue: number;
}

export interface CustomerUsage {
  customerId: string;
  customerName: string;
  dataUsedMb: number;
  voiceUsedMin: number;
  smsUsed: number;
}

export interface DashboardSummary {
  /** Latest billed cycle; all figures below refer to it. */
  cycle: string;
  cycleRevenue: number;
  overdueInvoices: number;
  overdueAmount: number;
  activeCustomers: number;
  totalCustomers: number;
  revenueByPlan: PlanRevenue[];
  topCustomersByUsage: CustomerUsage[];
}
