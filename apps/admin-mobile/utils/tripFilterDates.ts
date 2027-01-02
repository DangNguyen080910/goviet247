export type TripDates = { dateFrom: string; dateTo: string };

export function dateRange(today: string, preset: "today" | "tomorrow" | "week"): TripDates {
  const shift = (days: number) => new Date(Date.parse(today) + days * 86400000).toISOString().slice(0, 10);
  const dateFrom = preset === "tomorrow" ? shift(1) : today;
  return { dateFrom, dateTo: preset === "week" ? shift(6) : dateFrom };
}

export const displayDate = (iso: string) => iso.split("-").reverse().join("/");

export function parseDateRange(from: string, to: string): TripDates | null {
  const parse = (input: string) => {
    const value = input.trim();
    if (!value) return "";
    const iso = value.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, "$3-$2-$1");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !Number.isFinite(Date.parse(iso))) return null;
    return new Date(iso).toISOString().slice(0, 10) === iso ? iso : null;
  };
  const dateFrom = parse(from), dateTo = parse(to);
  if (dateFrom === null || dateTo === null || (dateFrom && dateTo && dateFrom > dateTo)) return null;
  return { dateFrom, dateTo };
}
