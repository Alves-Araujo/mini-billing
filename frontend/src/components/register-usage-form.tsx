import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatBRL } from "@/lib/format";
import { registerUsage } from "@/services/api";
import type { RegisterUsageInput, UsageType } from "@/types/billing";

const USAGE_TYPES: { value: UsageType; label: string; unit: string }[] = [
  { value: "DATA", label: "Data", unit: "MB" },
  { value: "VOICE", label: "Voice", unit: "minutes" },
  { value: "SMS", label: "SMS", unit: "messages" },
];

export function RegisterUsageForm(props: { subscriptionId: string; disabled: boolean }) {
  const queryClient = useQueryClient();
  const [type, setType] = useState<UsageType>("DATA");
  const [quantity, setQuantity] = useState("");
  const unit = USAGE_TYPES.find((option) => option.value === type)?.unit ?? "";

  const mutation = useMutation({
    mutationFn: (input: RegisterUsageInput) => registerUsage(input),
    onSuccess: async (event) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["usage"] }),
        queryClient.invalidateQueries({ queryKey: ["subscriptions"] }),
      ]);
      setQuantity("");
      toast.success(
        event.chargedAmount > 0
          ? `Usage registered · ${formatBRL(event.chargedAmount)} charged as overage`
          : "Usage registered · within allowance",
      );
    },
    onError: (error) => toast.error(error.message),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate({ subscriptionId: props.subscriptionId, type, quantity: Number(quantity) });
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="usage-type">Type</Label>
        <Select
          value={type}
          onValueChange={(value) => setType(value as UsageType)}
          disabled={props.disabled}
        >
          <SelectTrigger id="usage-type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {USAGE_TYPES.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="usage-quantity">Quantity ({unit})</Label>
        <Input
          id="usage-quantity"
          type="number"
          inputMode="numeric"
          required
          min={1}
          step={1}
          value={quantity}
          disabled={props.disabled}
          onChange={(event) => setQuantity(event.target.value)}
        />
      </div>
      <Button type="submit" disabled={props.disabled || mutation.isPending}>
        {mutation.isPending ? "Registering…" : "Register usage"}
      </Button>
      {props.disabled ? (
        <p className="text-xs text-muted-foreground">
          This subscription is cancelled and no longer accepts usage.
        </p>
      ) : null}
    </form>
  );
}
