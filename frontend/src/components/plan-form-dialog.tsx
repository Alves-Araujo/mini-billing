import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { statusLabel } from "@/components/status-badge";
import { createPlan, updatePlan } from "@/services/api";
import type { Plan, PlanInput, PlanStatus, PlanType } from "@/types/billing";

const PLAN_TYPES: PlanType[] = ["PREPAID", "POSTPAID"];
const PLAN_STATUSES: PlanStatus[] = ["DRAFT", "PUBLISHED", "ARCHIVED"];

type NumericField =
  | "dataAllowanceMb"
  | "voiceAllowanceMin"
  | "smsAllowance"
  | "basePrice"
  | "dataOverageRatePerMb"
  | "voiceOverageRatePerMin"
  | "smsOverageRate";

const NUMERIC_FIELDS: { name: NumericField; label: string; step: string }[] = [
  { name: "dataAllowanceMb", label: "Data allowance (MB)", step: "1" },
  { name: "voiceAllowanceMin", label: "Voice allowance (min)", step: "1" },
  { name: "smsAllowance", label: "SMS allowance", step: "1" },
  { name: "basePrice", label: "Base price (R$)", step: "0.01" },
  { name: "dataOverageRatePerMb", label: "Data overage (R$/MB)", step: "0.001" },
  { name: "voiceOverageRatePerMin", label: "Voice overage (R$/min)", step: "0.001" },
  { name: "smsOverageRate", label: "SMS overage (R$/SMS)", step: "0.001" },
];

type FormState = { name: string; type: PlanType; status: PlanStatus } & Record<
  NumericField,
  string
>;

function initialState(plan: Plan | null): FormState {
  return {
    name: plan?.name ?? "",
    type: plan?.type ?? "POSTPAID",
    status: plan?.status ?? "DRAFT",
    dataAllowanceMb: plan ? String(plan.dataAllowanceMb) : "",
    voiceAllowanceMin: plan ? String(plan.voiceAllowanceMin) : "",
    smsAllowance: plan ? String(plan.smsAllowance) : "",
    basePrice: plan ? String(plan.basePrice) : "",
    dataOverageRatePerMb: plan ? String(plan.dataOverageRatePerMb) : "",
    voiceOverageRatePerMin: plan ? String(plan.voiceOverageRatePerMin) : "",
    smsOverageRate: plan ? String(plan.smsOverageRate) : "",
  };
}

interface PlanFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Plan being edited, or null to create a new one. */
  plan: Plan | null;
}

export function PlanFormDialog({ open, onOpenChange, plan }: PlanFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        {/* Remounting per plan resets the fields each time the dialog opens. */}
        {open ? (
          <PlanForm key={plan?.id ?? "new"} plan={plan} onDone={() => onOpenChange(false)} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function PlanForm({ plan, onDone }: { plan: Plan | null; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(() => initialState(plan));

  const mutation = useMutation({
    mutationFn: (input: PlanInput) => (plan ? updatePlan(plan.id, input) : createPlan(input)),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ["plans"] });
      toast.success(plan ? `${saved.name} updated` : `${saved.name} created`);
      onDone();
    },
    onError: (error) => toast.error(error.message),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate({
      name: form.name.trim(),
      type: form.type,
      status: form.status,
      dataAllowanceMb: Number(form.dataAllowanceMb),
      voiceAllowanceMin: Number(form.voiceAllowanceMin),
      smsAllowance: Number(form.smsAllowance),
      basePrice: Number(form.basePrice),
      dataOverageRatePerMb: Number(form.dataOverageRatePerMb),
      voiceOverageRatePerMin: Number(form.voiceOverageRatePerMin),
      smsOverageRate: Number(form.smsOverageRate),
    });
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-6">
      <DialogHeader>
        <DialogTitle>{plan ? `Edit ${plan.name}` : "Create plan"}</DialogTitle>
        <DialogDescription>
          {plan
            ? `Version ${plan.version}. Changes apply to this version only.`
            : "New plans start at version 1."}
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="plan-name">Name</Label>
          <Input
            id="plan-name"
            required
            maxLength={60}
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            placeholder="e.g. Control 20GB"
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="plan-type">Type</Label>
          <Select
            value={form.type}
            onValueChange={(value) => setForm({ ...form, type: value as PlanType })}
          >
            <SelectTrigger id="plan-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PLAN_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {statusLabel(type)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="plan-status">Status</Label>
          <Select
            value={form.status}
            onValueChange={(value) => setForm({ ...form, status: value as PlanStatus })}
          >
            <SelectTrigger id="plan-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PLAN_STATUSES.map((status) => (
                <SelectItem key={status} value={status}>
                  {statusLabel(status)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {NUMERIC_FIELDS.map((field) => (
          <div key={field.name} className="grid gap-2">
            <Label htmlFor={`plan-${field.name}`}>{field.label}</Label>
            <Input
              id={`plan-${field.name}`}
              type="number"
              inputMode="decimal"
              required
              min={0}
              step={field.step}
              value={form[field.name]}
              onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}
            />
          </div>
        ))}
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? "Saving…" : plan ? "Save changes" : "Create plan"}
        </Button>
      </DialogFooter>
    </form>
  );
}
