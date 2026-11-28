import type { SocialPost } from "./types";

export type CalendarPost = Pick<SocialPost, "id" | "title" | "format"> & {
  plannedDate: string | null;
};

const brazilDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function calendarToday(now = new Date()): string {
  return brazilDate.format(now);
}

export function shiftCalendarDate(value: string, days: number): string {
  const date = new Date(value);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().split("T")[0];
}

export function calendarWeek(value: string): string[] {
  const weekday = new Date(value).getUTCDay();
  const daysSinceMonday = (weekday + 6) % 7;
  return Array.from({ length: 7 }, (_, index) => shiftCalendarDate(value, index - daysSinceMonday));
}
