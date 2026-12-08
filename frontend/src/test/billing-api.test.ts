import { beforeEach, describe, expect, it } from "vitest";

import {
  createPlanVersion,
  getCustomers,
  getInvoices,
  getPlans,
  getSubscription,
  getUsageSummary,
  registerUsage,
  resetMockData,
  runBillingCycle,
  updatePlan,
} from "@/services/api";

describe("Mini-Billing mock API", () => {
  beforeEach(() => resetMockData());

  it("seeds 4 plans, 8 customers and 3 invoice cycles with exactly one anomaly", async () => {
    const [plans, customers, invoices] = await Promise.all([
      getPlans(),
      getCustomers(),
      getInvoices(),
    ]);
    expect(plans).toHaveLength(4);
    expect(customers).toHaveLength(8);
    expect(new Set(invoices.map((inv) => inv.cycle)).size).toBe(3);
    expect(invoices.filter((inv) => inv.anomaly)).toHaveLength(1);
  });

  it("creates a new plan version as a DRAFT copy with version + 1", async () => {
    const published = (await getPlans()).find((plan) => plan.status === "PUBLISHED");
    if (!published) throw new Error("seed has no published plan");

    const copy = await createPlanVersion(published.id);

    expect(copy).toEqual({
      ...published,
      id: copy.id,
      status: "DRAFT",
      version: published.version + 1,
    });
    expect(copy.id).not.toBe(published.id);
    const original = (await getPlans()).find((plan) => plan.id === published.id);
    expect(original).toEqual(published);
  });

  it("refuses to edit a PUBLISHED plan", async () => {
    const published = (await getPlans()).find((plan) => plan.status === "PUBLISHED");
    if (!published) throw new Error("seed has no published plan");
    const { id, version, ...input } = published;
    void version;

    await expect(updatePlan(id, { ...input, name: "Renamed" })).rejects.toThrow(/new version/i);
  });

  it("charges only usage above the allowance and deducts it from the prepaid balance", async () => {
    const before = await getSubscription("sub-002");
    const summary = await getUsageSummary("sub-002");
    // Start Prepaid 5GB: 50 SMS included, R$ 0.15 per extra SMS.
    const remaining = 50 - summary.smsUsed;

    const event = await registerUsage({
      subscriptionId: "sub-002",
      type: "SMS",
      quantity: remaining + 10,
    });

    expect(event.chargedAmount).toBeCloseTo(1.5, 2);
    const after = await getSubscription("sub-002");
    expect(after.prepaidBalance).toBeCloseTo((before.prepaidBalance ?? 0) - 1.5, 2);
  });

  it("run billing cycle creates OPEN invoices for the next cycle", async () => {
    const result = await runBillingCycle();

    expect(result.cycle).toBe("2026-12");
    const created = (await getInvoices()).filter((inv) => inv.cycle === "2026-12");
    expect(created).toHaveLength(result.invoicesCreated);
    expect(created.length).toBeGreaterThan(0);
    for (const invoice of created) {
      expect(invoice.status).toBe("OPEN");
      expect(invoice.total).toBeCloseTo(invoice.subtotal - invoice.discount + invoice.tax, 2);
    }
  });
});
