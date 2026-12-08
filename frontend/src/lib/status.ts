export type Tone = "success" | "warning" | "danger" | "info" | "neutral";

// Every status the API can return, mapped to a colour and a readable label.
export const STATUS: Record<string, { label: string; tone: Tone }> = {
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
