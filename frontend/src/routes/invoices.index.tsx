import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, Play } from "lucide-react";
import { toast } from "sonner";

import { EmptyState, LoadError, TableSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { Pill, StatusBadge } from "@/components/status-badge";
import { statusLabel } from "@/lib/status";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatBRL, formatCycle, formatDate } from "@/lib/format";
import { customersQuery, invoicesQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { runBillingCycle } from "@/services/api";
import type { InvoiceStatus } from "@/types/billing";

const INVOICE_STATUSES: InvoiceStatus[] = ["OPEN", "OVERDUE", "PAID", "CANCELLED"];

function isInvoiceStatus(value: unknown): value is InvoiceStatus {
  return typeof value === "string" && (INVOICE_STATUSES as string[]).includes(value);
}

export const Route = createFileRoute("/invoices/")({
  validateSearch: (search: Record<string, unknown>): { status?: InvoiceStatus } => {
    const status = search["status"];
    return isInvoiceStatus(status) ? { status } : {};
  },
  head: () => ({
    meta: pageMeta("Invoices", "Invoices by status and billing cycle runs."),
  }),
  component: InvoicesPage,
});

function InvoicesPage() {
  const { status } = Route.useSearch();
  const queryClient = useQueryClient();
  const invoices = useQuery(invoicesQuery(status));
  const customers = useQuery(customersQuery());

  const billing = useMutation({
    mutationFn: () => runBillingCycle(),
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["invoices"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["usage"] }),
      ]);
      toast.success(
        `${formatCycle(result.cycle)} cycle billed · ${result.invoicesCreated} invoices generated`,
      );
    },
    onError: (error) => toast.error(error.message),
  });

  if (invoices.isError)
    return <LoadError title="Invoices unavailable" message="Please try again." />;

  const customerName = new Map(customers.data?.map((customer) => [customer.id, customer.name]));
  const filterClass = (active: boolean) =>
    cn(
      "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
      active
        ? "border-primary bg-primary text-primary-foreground"
        : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground",
    );

  return (
    <>
      <PageHeader
        title="Invoices"
        description="Running the billing cycle closes the open cycle and invoices every active postpaid subscription."
        actions={
          <Button onClick={() => billing.mutate()} disabled={billing.isPending}>
            <Play />
            {billing.isPending ? "Running…" : "Run billing cycle"}
          </Button>
        }
      />

      <nav aria-label="Filter by status" className="mb-5 flex flex-wrap gap-2">
        <Link to="/invoices" className={filterClass(!status)}>
          All
        </Link>
        {INVOICE_STATUSES.map((option) => (
          <Link
            key={option}
            to="/invoices"
            search={{ status: option }}
            className={filterClass(status === option)}
          >
            {statusLabel(option)}
          </Link>
        ))}
      </nav>

      <Card className="overflow-hidden">
        {invoices.isPending ? (
          <TableSkeleton rows={8} />
        ) : invoices.data.length === 0 ? (
          <EmptyState
            message={
              status ? `No ${statusLabel(status).toLowerCase()} invoices.` : "No invoices yet."
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Invoice</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Cycle</TableHead>
                <TableHead>Due date</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="pr-6">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.data.map((invoice) => (
                <TableRow key={invoice.id} className="group relative">
                  <TableCell className="pl-6">
                    <Link
                      to="/invoices/$invoiceId"
                      params={{ invoiceId: invoice.id }}
                      className="font-mono text-xs after:absolute after:inset-0 group-hover:text-primary-glow"
                    >
                      {invoice.id}
                    </Link>
                    {invoice.anomaly ? (
                      <Pill tone="warning" className="ml-3">
                        <AlertTriangle className="size-3" />
                        Anomaly
                      </Pill>
                    ) : null}
                  </TableCell>
                  <TableCell className="font-medium">
                    {customerName.get(invoice.customerId) ?? "—"}
                  </TableCell>
                  <TableCell>{formatCycle(invoice.cycle)}</TableCell>
                  <TableCell className="tabular text-muted-foreground">
                    {formatDate(invoice.dueDate)}
                  </TableCell>
                  <TableCell className="tabular text-right font-medium">
                    {formatBRL(invoice.total)}
                  </TableCell>
                  <TableCell className="pr-6">
                    <StatusBadge status={invoice.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </>
  );
}
