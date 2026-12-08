import { queryOptions } from "@tanstack/react-query";

import * as api from "@/services/api";
import type { InvoiceStatus } from "@/types/billing";

// Query definitions shared by pages. Keys start with the entity name so a write can
// invalidate everything about that entity with one call.

export const dashboardQuery = queryOptions({
  queryKey: ["dashboard"],
  queryFn: () => api.getDashboardSummary(),
});

export const plansQuery = queryOptions({
  queryKey: ["plans"],
  queryFn: () => api.getPlans(),
});

export const customersQuery = (search = "") =>
  queryOptions({
    queryKey: ["customers", "list", search],
    queryFn: () => api.getCustomers(search ? { search } : {}),
  });

export const customerQuery = (id: string) =>
  queryOptions({
    queryKey: ["customers", "detail", id],
    queryFn: () => api.getCustomer(id),
  });

export const subscriptionsQuery = (customerId: string) =>
  queryOptions({
    queryKey: ["subscriptions", "list", customerId],
    queryFn: () => api.getSubscriptions({ customerId }),
  });

export const subscriptionQuery = (id: string) =>
  queryOptions({
    queryKey: ["subscriptions", "detail", id],
    queryFn: () => api.getSubscription(id),
  });

export const usageEventsQuery = (subscriptionId: string) =>
  queryOptions({
    queryKey: ["usage", "events", subscriptionId],
    queryFn: () => api.getUsageEvents(subscriptionId),
  });

export const usageSummaryQuery = (subscriptionId: string) =>
  queryOptions({
    queryKey: ["usage", "summary", subscriptionId],
    queryFn: () => api.getUsageSummary(subscriptionId),
  });

export const invoicesQuery = (status?: InvoiceStatus) =>
  queryOptions({
    queryKey: ["invoices", "list", status ?? "ALL"],
    queryFn: () => api.getInvoices(status ? { status } : {}),
  });

export const invoiceQuery = (id: string) =>
  queryOptions({
    queryKey: ["invoices", "detail", id],
    queryFn: () => api.getInvoice(id),
  });
