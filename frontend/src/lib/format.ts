const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const integer = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const dateTime = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});
const month = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** R$ 1.234,56 */
export function formatBRL(value: number): string {
  return brl.format(value);
}

/** Overage rates can be fractions of a cent, so keep up to 3 decimals. */
export function formatRate(value: number): string {
  return `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 3 })}`;
}

export function formatNumber(value: number): string {
  return integer.format(value);
}

/** Megabytes as "512 MB" or "15 GB". */
export function formatData(mb: number): string {
  return mb >= 1024 ? `${decimal.format(mb / 1024)} GB` : `${integer.format(mb)} MB`;
}

export function formatDate(iso: string): string {
  return date.format(new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso));
}

export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso));
}

/** "2026-11" -> "Nov 2026" */
export function formatCycle(cycle: string): string {
  return month.format(new Date(`${cycle}-01T00:00:00Z`));
}
