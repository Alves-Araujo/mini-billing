import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { statusLabel } from "@/components/status-badge";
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
import { createCustomer } from "@/services/api";
import type { CustomerInput, CustomerStatus, CustomerType } from "@/types/billing";

const CUSTOMER_TYPES: CustomerType[] = ["INDIVIDUAL", "BUSINESS"];
const CUSTOMER_STATUSES: CustomerStatus[] = ["ACTIVE", "SUSPENDED"];

const EMPTY: CustomerInput = {
  name: "",
  document: "",
  customerType: "INDIVIDUAL",
  email: "",
  status: "ACTIVE",
};

export function CustomerFormDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {props.open ? <CustomerForm onDone={() => props.onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function CustomerForm({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<CustomerInput>(EMPTY);

  const mutation = useMutation({
    mutationFn: (input: CustomerInput) => createCustomer(input),
    onSuccess: async (customer) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["customers"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      toast.success(`${customer.name} registered`);
      onDone();
    },
    onError: (error) => toast.error(error.message),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate({
      ...form,
      name: form.name.trim(),
      document: form.document.trim(),
      email: form.email.trim(),
    });
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-6">
      <DialogHeader>
        <DialogTitle>New customer</DialogTitle>
        <DialogDescription>Register an individual or a business account.</DialogDescription>
      </DialogHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="customer-name">Name</Label>
          <Input
            id="customer-name"
            required
            maxLength={100}
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="customer-type">Customer type</Label>
          <Select
            value={form.customerType}
            onValueChange={(value) => setForm({ ...form, customerType: value as CustomerType })}
          >
            <SelectTrigger id="customer-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CUSTOMER_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {statusLabel(type)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="customer-document">
            Document ({form.customerType === "BUSINESS" ? "CNPJ" : "CPF"})
          </Label>
          <Input
            id="customer-document"
            required
            maxLength={20}
            value={form.document}
            onChange={(event) => setForm({ ...form, document: event.target.value })}
            placeholder={form.customerType === "BUSINESS" ? "00.000.000/0001-00" : "000.000.000-00"}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="customer-email">Email</Label>
          <Input
            id="customer-email"
            type="email"
            required
            maxLength={255}
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="customer-status">Status</Label>
          <Select
            value={form.status}
            onValueChange={(value) => setForm({ ...form, status: value as CustomerStatus })}
          >
            <SelectTrigger id="customer-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CUSTOMER_STATUSES.map((status) => (
                <SelectItem key={status} value={status}>
                  {statusLabel(status)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? "Saving…" : "Register customer"}
        </Button>
      </DialogFooter>
    </form>
  );
}
