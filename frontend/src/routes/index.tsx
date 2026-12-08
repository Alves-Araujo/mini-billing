import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, TrendingUp, Users, type LucideIcon } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { EmptyState, LoadError, PageSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatBRL, formatCycle, formatData, formatNumber } from "@/lib/format";
import { dashboardQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: pageMeta("Dashboard", "Revenue, overdue invoices and top customers at a glance."),
  }),
  component: Dashboard,
});

const chartConfig = {
  revenue: { label: "Revenue", color: "var(--chart-1)" },
} satisfies ChartConfig;

function StatCard(props: {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  tone?: "primary" | "danger" | "success";
}) {
  const toneClass =
    props.tone === "danger"
      ? "bg-destructive/10 text-destructive"
      : props.tone === "success"
        ? "bg-success/10 text-success"
        : "bg-primary/15 text-primary-glow";
  return (
    <Card className="card-hover">
      <CardContent className="flex items-start justify-between gap-4 p-6">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{props.label}</p>
          <p className="tabular mt-2 truncate text-3xl font-semibold tracking-tight">
            {props.value}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">{props.hint}</p>
        </div>
        <span
          className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${toneClass}`}
        >
          <props.icon className="size-5" />
        </span>
      </CardContent>
    </Card>
  );
}

function Dashboard() {
  const { data, isPending, isError } = useQuery(dashboardQuery);

  if (isPending) return <PageSkeleton />;
  if (isError) return <LoadError title="Dashboard unavailable" message="Please try again." />;

  const cycleLabel = formatCycle(data.cycle);

  return (
    <>
      <PageHeader title="Dashboard" description={`Billing overview for the ${cycleLabel} cycle.`} />

      <div className="grid gap-5 md:grid-cols-3">
        <StatCard
          label="Current cycle revenue"
          value={formatBRL(data.cycleRevenue)}
          hint={`Invoiced in ${cycleLabel}`}
          icon={TrendingUp}
        />
        <StatCard
          label="Overdue invoices"
          value={formatNumber(data.overdueInvoices)}
          hint={`${formatBRL(data.overdueAmount)} outstanding`}
          icon={AlertTriangle}
          tone="danger"
        />
        <StatCard
          label="Active customers"
          value={formatNumber(data.activeCustomers)}
          hint={`of ${formatNumber(data.totalCustomers)} registered`}
          icon={Users}
          tone="success"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Revenue by plan</CardTitle>
            <CardDescription>{cycleLabel} invoices, taxes included</CardDescription>
          </CardHeader>
          <CardContent>
            {data.revenueByPlan.length === 0 ? (
              <EmptyState message="No revenue in this cycle yet." />
            ) : (
              <ChartContainer config={chartConfig} className="h-72 w-full">
                <BarChart
                  data={data.revenueByPlan}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
                >
                  <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                  <XAxis
                    type="number"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    tickCount={4}
                    tickFormatter={(value: number) => `R$ ${formatNumber(value)}`}
                  />
                  <YAxis
                    type="category"
                    dataKey="planName"
                    tickLine={false}
                    axisLine={false}
                    width={132}
                    tick={{ fontSize: 12 }}
                  />
                  <ChartTooltip
                    cursor={{ fill: "var(--accent)", opacity: 0.4 }}
                    content={
                      <ChartTooltipContent
                        formatter={(value) => (
                          <span className="tabular font-medium">{formatBRL(Number(value))}</span>
                        )}
                      />
                    }
                  />
                  <Bar
                    dataKey="revenue"
                    fill="var(--color-revenue)"
                    radius={[0, 6, 6, 0]}
                    maxBarSize={36}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Top customers by usage</CardTitle>
            <CardDescription>Ranked by data consumed in {cycleLabel}</CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12 pl-6">#</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">Data</TableHead>
                  <TableHead className="text-right">Voice</TableHead>
                  <TableHead className="pr-6 text-right">SMS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.topCustomersByUsage.map((row, index) => (
                  <TableRow key={row.customerId}>
                    <TableCell className="pl-6 text-muted-foreground">{index + 1}</TableCell>
                    <TableCell>
                      <Link
                        to="/customers/$customerId"
                        params={{ customerId: row.customerId }}
                        className="font-medium transition-colors hover:text-primary-glow"
                      >
                        {row.customerName}
                      </Link>
                    </TableCell>
                    <TableCell className="tabular text-right">
                      {formatData(row.dataUsedMb)}
                    </TableCell>
                    <TableCell className="tabular text-right">
                      {formatNumber(row.voiceUsedMin)} min
                    </TableCell>
                    <TableCell className="tabular pr-6 text-right">
                      {formatNumber(row.smsUsed)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
