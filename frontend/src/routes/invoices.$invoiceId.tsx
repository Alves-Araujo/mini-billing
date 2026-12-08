import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle } from "lucide-react";

import { LoadError, PageSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatBRL, formatCycle, formatDate } from "@/lib/format";
import { customerQuery, invoiceQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/invoices/$invoiceId")({
  head: () => ({
    meta: [
      ...pageMeta("Invoice", "Invoice line items, discount, tax and total."),
      { name: "robots", content: "noindex" },
    ],
  }),
  component: InvoiceDetailPage,
});

function TotalRow(props: { label: string; value: string; strong?: boolean }) {
  return (
    <div
      className={
        props.strong
          ? "flex items-baseline justify-between border-t pt-4 text-lg font-semibold"
          : "flex items-baseline justify-between text-sm text-muted-foreground"
      }
    >
      <dt>{props.label}</dt>
      <dd className={`tabular ${props.strong ? "" : "text-foreground"}`}>{props.value}</dd>
    </div>
  );
}

function InvoiceDetailPage() {
  const { invoiceId } = Route.useParams();
  const invoice = useQuery(invoiceQuery(invoiceId));
  const customerId = invoice.data?.customerId;
  const customer = useQuery({ ...customerQuery(customerId ?? ""), enabled: Boolean(customerId) });

  if (invoice.isPending) return <PageSkeleton />;
  if (invoice.isError) {
    return <LoadError title="Invoice not found" message="This invoice does not exist." />;
  }

  const data = invoice.data;

  return (
    <>
      <PageHeader
        title={`Invoice ${data.id}`}
        description={
          <span className="flex flex-wrap items-center gap-3">
            <StatusBadge status={data.status} />
            <span>{formatCycle(data.cycle)} cycle</span>
          </span>
        }
        back={{ label: "Invoices", link: { to: "/invoices" } }}
      />

      {data.anomaly ? (
        <div
          role="alert"
          className="mb-6 flex items-start gap-4 rounded-xl border border-warning/50 bg-warning/10 p-5"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-warning/20 text-warning">
            <AlertTriangle className="size-5" />
          </span>
          <div>
            <p className="font-semibold text-warning">Billing anomaly detected</p>
            <p className="mt-1 text-sm text-foreground/85">
              This invoice is far above this subscription's usual amount. Review the line items
              before collecting it.
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid items-start gap-6 xl:grid-cols-3">
        <Card className="overflow-hidden xl:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Line items</CardTitle>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Description</TableHead>
                <TableHead className="pr-6 text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((item) => (
                <TableRow key={item.description}>
                  <TableCell className="pl-6">{item.description}</TableCell>
                  <TableCell className="tabular pr-6 text-right">
                    {formatBRL(item.amount)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <dl className="ml-auto grid max-w-sm gap-3 border-t p-6">
            <TotalRow label="Subtotal" value={formatBRL(data.subtotal)} />
            <TotalRow label="Discount" value={`− ${formatBRL(data.discount)}`} />
            <TotalRow label="Tax" value={formatBRL(data.tax)} />
            <TotalRow label="Total" value={formatBRL(data.total)} strong />
          </dl>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-5 text-sm">
              <div>
                <dt className="text-xs uppercase tracking-wider text-muted-foreground">Customer</dt>
                <dd className="mt-1.5">
                  <Link
                    to="/customers/$customerId"
                    params={{ customerId: data.customerId }}
                    className="font-medium text-primary-glow hover:underline"
                  >
                    {customer.data?.name ?? data.customerId}
                  </Link>
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-muted-foreground">
                  Subscription
                </dt>
                <dd className="mt-1.5">
                  <Link
                    to="/subscriptions/$subscriptionId"
                    params={{ subscriptionId: data.subscriptionId }}
                    className="font-mono text-primary-glow hover:underline"
                  >
                    {data.subscriptionId}
                  </Link>
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-muted-foreground">Cycle</dt>
                <dd className="mt-1.5">{formatCycle(data.cycle)}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-muted-foreground">Due date</dt>
                <dd className="tabular mt-1.5">{formatDate(data.dueDate)}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
