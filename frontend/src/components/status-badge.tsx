import { cn } from "@/lib/utils";

type Tone = "success" | "warning" | "danger" | "info" | "neutral";

const TONE_CLASS: Record<Tone, string> = {
  success: "border-success/30 bg-success/10 text-success",
  warning: "border-warning/30 bg-warning/10 text-warning",
  danger: "border-destructive/35 bg-destructive/10 text-destructive",
  info: "border-primary-glow/30 bg-primary/15 text-primary-glow",
  neutral: "border-border bg-muted text-muted-foreground",
};

// Every status the API can return, mapped to a colour and a readable label.
const STATUS: Record<string, { label: string; tone: Tone }> = {
  DRAFT: { label: "Draft", tone: "warning" },
  PUBLISHED: { label: "Published", tone: "success" },
  ARCHIVED: { label: "Archived", tone: "neutral" },
  ACTIVE: { label: "Active", tone: "success" },
  SUSPENDED: { label: "Suspended", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
  OPEN: { label: "Open", tone: "info" },
  OVERDUE: { label: "Overdue", tone: "danger" },
  PAID: { label: "Paid", tone: "success" },
  PREPAID: { label: "Prepaid", tone: "neutral" },
  POSTPAID: { label: "Postpaid", tone: "info" },
  INDIVIDUAL: { label: "Individual", tone: "neutral" },
  BUSINESS: { label: "Business", tone: "info" },
  DATA: { label: "Data", tone: "info" },
  VOICE: { label: "Voice", tone: "success" },
  SMS: { label: "SMS", tone: "warning" },
};

export function statusLabel(status: string): string {
  return STATUS[status]?.label ?? status;
}

export function Pill({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium",
        TONE_CLASS[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status, dot = true }: { status: string; dot?: boolean }) {
  const entry = STATUS[status];
  return (
    <Pill tone={entry?.tone ?? "neutral"}>
      {dot ? <span className="size-1.5 rounded-full bg-current" /> : null}
      {entry?.label ?? status}
    </Pill>
  );
}
