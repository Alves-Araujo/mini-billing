import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { MessageSquare, Phone, Wallet, Wifi, type LucideIcon } from "lucide-react";

import { EmptyState, LoadError, PageSkeleton, TableSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { RegisterUsageForm } from "@/components/register-usage-form";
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
import { formatBRL, formatCycle, formatData, formatDateTime, formatNumber } from "@/lib/format";
import {
  customerQuery,
  plansQuery,
  subscriptionQuery,
  usageEventsQuery,
  usageSummaryQuery,
} from "@/lib/queries";
import { pageMeta } from "@/lib/seo";
import type { UsageEvent } from "@/types/billing";

export const Route = createFileRoute("/subscriptions/$subscriptionId")({
  head: () => ({
    meta: [
      ...pageMeta("Subscription", "Allowance consumption and usage history of a subscription."),
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SubscriptionDetailPage,
});

function formatQuantity(event: UsageEvent): string {
  if (event.type === "DATA") return formatData(event.quantity);
  if (event.type === "VOICE") return `${formatNumber(event.quantity)} min`;
  return `${formatNumber(event.quantity)} SMS`;
}

function AllowanceCard(props: {
  label: string;
  icon: LucideIcon;
  used: number;
  allowance: number;
  format: (value: number) => string;
}) {
  const ratio = props.allowance > 0 ? props.used / props.allowance : 0;
  const percent = Math.round(ratio * 100);
  const over = props.used > props.allowance;
  const barClass = over ? "bg-destructive" : ratio >= 0.8 ? "bg-warning" : "bg-gradient-primary";

  return (
    <Card className="card-hover">
      <CardContent className="p-6">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            <props.icon className="size-4" />
            {props.label}
          </span>
          <span className={`tabular text-sm font-medium ${over ? "text-destructive" : ""}`}>
            {percent}%
          </span>
        </div>
        <p className="tabular mt-4 text-2xl font-semibold tracking-tight">
          {props.format(props.used)}
          <span className="ml-1.5 text-sm font-normal text-muted-foreground">
            of {props.format(props.allowance)}
          </span>
        </p>
        <div
          role="progressbar"
          aria-label={`${props.label} allowance used`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.min(percent, 100)}
          className="mt-4 h-2 overflow-hidden rounded-full bg-muted"
        >
          <div
            className={`h-full rounded-full transition-[width] duration-500 ${barClass}`}
            style={{ width: `${Math.min(percent, 100)}%` }}
          />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {over
            ? `${props.format(props.used - props.allowance)} over the allowance`
            : `${props.format(props.allowance - props.used)} remaining`}
        </p>
      </CardContent>
    </Card>
  );
}

function SubscriptionDetailPage() {
  const { subscriptionId } = Route.useParams();
  const subscription = useQuery(subscriptionQuery(subscriptionId));
  const summary = useQuery(usageSummaryQuery(subscriptionId));
  const events = useQuery(usageEventsQuery(subscriptionId));
  const plans = useQuery(plansQuery);
  const customerId = subscription.data?.customerId;
  const customer = useQuery({ ...customerQuery(customerId ?? ""), enabled: Boolean(customerId) });

  if (subscription.isError) {
    return <LoadError title="Subscription not found" message="This subscription does not exist." />;
  }
  if (subscription.isPending || plans.isPending || summary.isPending) return <PageSkeleton />;

  const plan = plans.data?.find((item) => item.id === subscription.data.planId);
  if (!plan || !summary.data) {
    return <LoadError title="Subscription unavailable" message="Please try again." />;
  }

  return (
    <>
      <PageHeader
        title={plan.name}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <StatusBadge status={subscription.data.status} />
            <StatusBadge status={plan.type} dot={false} />
            <span>
              {customer.data?.name ?? "…"} ·{" "}
              <span className="font-mono">{subscription.data.id}</span> · billing day{" "}
              {subscription.data.billingDay}
            </span>
          </span>
        }
        back={{
          label: customer.data?.name ?? "Customer",
          link: {
            to: "/customers/$customerId",
            params: { customerId: subscription.data.customerId },
          },
        }}
      />

      <h2 className="mb-4 text-sm font-medium text-muted-foreground">
        Allowance usage · {formatCycle(summary.data.cycle)} cycle
      </h2>
      <div className="grid gap-5 md:grid-cols-3">
        <AllowanceCard
          label="Data"
          icon={Wifi}
          used={summary.data.dataUsedMb}
          allowance={plan.dataAllowanceMb}
          format={formatData}
        />
        <AllowanceCard
          label="Voice"
          icon={Phone}
          used={summary.data.voiceUsedMin}
          allowance={plan.voiceAllowanceMin}
          format={(value) => `${formatNumber(value)} min`}
        />
        <AllowanceCard
          label="SMS"
          icon={MessageSquare}
          used={summary.data.smsUsed}
          allowance={plan.smsAllowance}
          format={(value) => `${formatNumber(value)} SMS`}
        />
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-3">
        <Card className="overflow-hidden xl:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Usage history</CardTitle>
            <CardDescription>Every usage event, newest first.</CardDescription>
          </CardHeader>
          {events.isPending ? (
            <TableSkeleton />
          ) : !events.data || events.data.length === 0 ? (
            <EmptyState message="No usage registered yet." />
          ) : (
            <div className="max-h-[520px] overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-6">Occurred at</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Quantity</TableHead>
                    <TableHead className="pr-6 text-right">Charged</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {events.data.map((event) => (
                    <TableRow key={event.id}>
                      <TableCell className="tabular pl-6 text-muted-foreground">
                        {formatDateTime(event.occurredAt)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={event.type} dot={false} />
                      </TableCell>
                      <TableCell className="tabular text-right">{formatQuantity(event)}</TableCell>
                      <TableCell
                        className={`tabular pr-6 text-right ${event.chargedAmount > 0 ? "font-medium text-warning" : "text-muted-foreground"}`}
                      >
                        {formatBRL(event.chargedAmount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>

        <div className="grid gap-6">
          {subscription.data.prepaidBalance !== undefined ? (
            <Card className="card-hover border-primary/40">
              <CardContent className="flex items-center justify-between gap-4 p-6">
                <div>
                  <p className="text-sm text-muted-foreground">Prepaid balance</p>
                  <p className="tabular mt-2 text-3xl font-semibold tracking-tight">
                    {formatBRL(subscription.data.prepaidBalance)}
                  </p>
                </div>
                <span className="flex size-10 items-center justify-center rounded-lg bg-primary/15 text-primary-glow">
                  <Wallet className="size-5" />
                </span>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Register usage</CardTitle>
              <CardDescription>
                Usage above the allowance is charged at the plan's overage rate.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <RegisterUsageForm
                subscriptionId={subscription.data.id}
                disabled={subscription.data.status !== "ACTIVE"}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
