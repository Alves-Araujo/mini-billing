import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Plus, Search } from "lucide-react";
import { useState } from "react";

import { CustomerFormDialog } from "@/components/customer-form-dialog";
import { EmptyState, LoadError, TableSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { customersQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/customers/")({
  validateSearch: (search: Record<string, unknown>): { q?: string } => {
    const q = search["q"];
    return typeof q === "string" && q.length > 0 ? { q } : {};
  },
  head: () => ({
    meta: pageMeta("Customers", "Search and register individual and business customers."),
  }),
  component: CustomersPage,
});

function CustomersPage() {
  const { q = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [formOpen, setFormOpen] = useState(false);
  const {
    data: customers,
    isPending,
    isError,
  } = useQuery({
    ...customersQuery(q),
    placeholderData: keepPreviousData,
  });

  if (isError) return <LoadError title="Customers unavailable" message="Please try again." />;

  return (
    <>
      <PageHeader
        title="Customers"
        description="Open a customer to see their subscriptions."
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <Plus />
            New customer
          </Button>
        }
      />

      <div className="relative mb-5 max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Search customers"
          placeholder="Search by name, document or email"
          className="pl-9"
          value={q}
          onChange={(event) => {
            const value = event.target.value;
            void navigate({ to: ".", search: value ? { q: value } : {}, replace: true });
          }}
        />
      </div>

      <Card className="overflow-hidden">
        {isPending ? (
          <TableSkeleton rows={8} />
        ) : customers.length === 0 ? (
          <EmptyState message={q ? `No customers match "${q}".` : "No customers yet."} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Name</TableHead>
                <TableHead>Document</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12 pr-6" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.map((customer) => (
                <TableRow key={customer.id} className="group relative">
                  <TableCell className="pl-6 font-medium">
                    {/* The link stretches over the whole row, so any click opens the customer. */}
                    <Link
                      to="/customers/$customerId"
                      params={{ customerId: customer.id }}
                      className="after:absolute after:inset-0 group-hover:text-primary-glow"
                    >
                      {customer.name}
                    </Link>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {customer.document}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={customer.customerType} dot={false} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">{customer.email}</TableCell>
                  <TableCell>
                    <StatusBadge status={customer.status} />
                  </TableCell>
                  <TableCell className="pr-6 text-muted-foreground">
                    <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <CustomerFormDialog open={formOpen} onOpenChange={setFormOpen} />
    </>
  );
}
