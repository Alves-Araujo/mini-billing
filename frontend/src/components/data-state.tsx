import { Link } from "@tanstack/react-router";
import { SearchX } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-3 p-6" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-9 w-full" />
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-10 w-72" />
      <div className="grid gap-5 md:grid-cols-3">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  return <p className="px-6 py-12 text-center text-sm text-muted-foreground">{message}</p>;
}

/** Shown when a record is missing or the data could not be loaded. */
export function LoadError({ title, message }: { title: string; message?: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-24 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <SearchX className="size-6" />
      </span>
      <h1 className="mt-5 text-xl font-semibold tracking-tight">{title}</h1>
      {message ? <p className="mt-2 text-sm text-muted-foreground">{message}</p> : null}
      <Button asChild variant="outline" className="mt-6">
        <Link to="/">Back to dashboard</Link>
      </Button>
    </div>
  );
}
