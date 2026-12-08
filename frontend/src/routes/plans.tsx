import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CopyPlus, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { EmptyState, LoadError, TableSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { PlanFormDialog } from "@/components/plan-form-dialog";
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
import { formatBRL, formatData, formatNumber, formatRate } from "@/lib/format";
import { plansQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";
import { createPlanVersion } from "@/services/api";
import type { Plan } from "@/types/billing";

export const Route = createFileRoute("/plans")({
  head: () => ({
    meta: pageMeta("Plans", "Mobile plans catalogue with allowances, prices and versions."),
  }),
  component: PlansPage,
});

function PlansPage() {
  const queryClient = useQueryClient();
  const { data: plans, isPending, isError } = useQuery(plansQuery);
  const [dialog, setDialog] = useState<{ open: boolean; plan: Plan | null }>({
    open: false,
    plan: null,
  });

  const newVersion = useMutation({
    mutationFn: (planId: string) => createPlanVersion(planId),
    onSuccess: async (copy) => {
      await queryClient.invalidateQueries({ queryKey: ["plans"] });
      toast.success(`${copy.name} v${copy.version} created as draft`);
    },
    onError: (error) => toast.error(error.message),
  });

  if (isError) return <LoadError title="Plans unavailable" message="Please try again." />;

  return (
    <>
      <PageHeader
        title="Plans"
        description="Published plans are locked. Create a new version to change them."
        actions={
          <Button onClick={() => setDialog({ open: true, plan: null })}>
            <Plus />
            Create plan
          </Button>
        }
      />

      <Card className="overflow-hidden py-0">
        {isPending ? (
          <TableSkeleton rows={4} />
        ) : plans.length === 0 ? (
          <EmptyState message="No plans yet. Create the first one." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Plan</TableHead>
                <TableHead>Allowance</TableHead>
                <TableHead>Overage rates</TableHead>
                <TableHead className="whitespace-nowrap text-right">Base price</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Version</TableHead>
                <TableHead className="pr-6 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {plans.map((plan) => (
                <TableRow key={plan.id}>
                  <TableCell className="whitespace-nowrap pl-6">
                    <span className="block font-medium">{plan.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {statusLabel(plan.type)}
                    </span>
                  </TableCell>
                  <TableCell className="tabular whitespace-nowrap">
                    <span className="block">{formatData(plan.dataAllowanceMb)}</span>
                    <span className="block text-xs text-muted-foreground">
                      {formatNumber(plan.voiceAllowanceMin)} min · {formatNumber(plan.smsAllowance)}{" "}
                      SMS
                    </span>
                  </TableCell>
                  <TableCell className="tabular whitespace-nowrap text-xs text-muted-foreground">
                    <span className="block">{formatRate(plan.dataOverageRatePerMb)}/MB</span>
                    <span className="block">
                      {formatRate(plan.voiceOverageRatePerMin)}/min ·{" "}
                      {formatRate(plan.smsOverageRate)}
                      /SMS
                    </span>
                  </TableCell>
                  <TableCell className="tabular text-right font-medium">
                    {formatBRL(plan.basePrice)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={plan.status} />
                  </TableCell>
                  <TableCell>
                    <Pill className="font-mono">v{plan.version}</Pill>
                  </TableCell>
                  <TableCell className="pr-6 text-right">
                    {plan.status === "PUBLISHED" ? (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={newVersion.isPending}
                        onClick={() => newVersion.mutate(plan.id)}
                        aria-label={`New version of ${plan.name}`}
                      >
                        <CopyPlus />
                        New version
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDialog({ open: true, plan })}
                        aria-label={`Edit ${plan.name}`}
                      >
                        <Pencil />
                        Edit
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <PlanFormDialog
        open={dialog.open}
        plan={dialog.plan}
        onOpenChange={(open) => setDialog((current) => ({ ...current, open }))}
      />
    </>
  );
}
