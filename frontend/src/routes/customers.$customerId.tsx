import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

import { EmptyState, LoadError, PageSkeleton, TableSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatBRL, formatDate } from "@/lib/format";
import { customerQuery, plansQuery, subscriptionsQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/customers/$customerId")({
  head: () => ({
    meta: [
      ...pageMeta("Customer", "Customer profile and subscriptions."),
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CustomerDetailPage,
});

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="mt-1.5 truncate text-sm">{children}</dd>
    </div>
  );
}

function CustomerDetailPage() {
  const { customerId } = Route.useParams();
  const customer = useQuery(customerQuery(customerId));
  const subscriptions = useQuery(subscriptionsQuery(customerId));
  const plans = useQuery(plansQuery);

  if (customer.isPending) return <PageSkeleton />;
  if (customer.isError) {
    return <LoadError title="Customer not found" message="This customer does not exist." />;
  }

  const planById = new Map(plans.data?.map((plan) => [plan.id, plan]));

  return (
    <>
      <PageHeader
        title={customer.data.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={customer.data.status} />
            <StatusBadge status={customer.data.customerType} dot={false} />
          </span>
        }
        back={{ label: "Customers", link: { to: "/customers" } }}
      />

      <Card className="mb-6">
        <CardContent className="p-6">
          <dl className="grid gap-6 sm:grid-cols-3">
            <Field label="Document">
              <span className="font-mono">{customer.data.document}</span>
            </Field>
            <Field label="Email">{customer.data.email}</Field>
            <Field label="Customer ID">
              <span className="font-mono">{customer.data.id}</span>
            </Field>
          </dl>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle className="text-base">Subscriptions</CardTitle>
          <CardDescription>Open a subscription to see usage and register events.</CardDescription>
        </CardHeader>
        {subscriptions.isPending || plans.isPending ? (
          <TableSkeleton rows={2} />
        ) : !subscriptions.data || subscriptions.data.length === 0 ? (
          <EmptyState message="This customer has no subscriptions." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Plan</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Start date</TableHead>
                <TableHead>Billing day</TableHead>
                <TableHead className="text-right">Prepaid balance</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12 pr-6" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {subscriptions.data.map((subscription) => {
                const plan = planById.get(subscription.planId);
                return (
                  <TableRow key={subscription.id} className="group relative">
                    <TableCell className="pl-6 font-medium">
                      <Link
                        to="/subscriptions/$subscriptionId"
                        params={{ subscriptionId: subscription.id }}
                        className="after:absolute after:inset-0 group-hover:text-primary-glow"
                      >
                        {plan?.name ?? subscription.planId}
                      </Link>
                      <span className="ml-2 font-mono text-xs text-muted-foreground">
                        {subscription.id}
                      </span>
                    </TableCell>
                    <TableCell>
                      {plan ? <StatusBadge status={plan.type} dot={false} /> : "—"}
                    </TableCell>
                    <TableCell>{formatDate(subscription.startDate)}</TableCell>
                    <TableCell className="tabular">Day {subscription.billingDay}</TableCell>
                    <TableCell className="tabular text-right">
                      {subscription.prepaidBalance !== undefined
                        ? formatBRL(subscription.prepaidBalance)
                        : "—"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={subscription.status} />
                    </TableCell>
                    <TableCell className="pr-6 text-muted-foreground">
                      <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>
    </>
  );
}
