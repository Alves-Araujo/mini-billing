import { STATUS, type Tone } from "@/lib/status";
import { cn } from "@/lib/utils";

const TONE_CLASS: Record<Tone, string> = {
  success: "border-success/30 bg-success/10 text-success",
  warning: "border-warning/30 bg-warning/10 text-warning",
  danger: "border-destructive/35 bg-destructive/10 text-destructive",
  info: "border-primary-glow/30 bg-primary/15 text-primary-glow",
  neutral: "border-border bg-muted text-muted-foreground",
};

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
