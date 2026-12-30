import type { SocialPost } from "./types";

export type CalendarPost = Pick<SocialPost, "id" | "title" | "format"> & {
  plannedDate: string | null;
};

export const CALENDAR_FORMAT_LABELS: Record<CalendarPost["format"], string> = {
  studio_doc: "Estúdio",
  reel: "Vídeo",
  carousel: "Carrossel",
  single_card: "Imagem",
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

/** Monday-first month grid, including the adjacent dates needed to complete each week. */
export function calendarMonth(value: string): string[] {
  const first = `${value.slice(0, 7)}-01`;
  const end = new Date(first);
  end.setUTCMonth(end.getUTCMonth() + 1);
  end.setUTCDate(0);
  const daysInMonth = end.getUTCDate();
  const leading = (new Date(first).getUTCDay() + 6) % 7;
  const count = Math.max(35, Math.ceil((leading + daysInMonth) / 7) * 7);
  return Array.from({ length: count }, (_, index) => shiftCalendarDate(first, index - leading));
}

export function shiftCalendarMonth(value: string, months: number): string {
  const date = new Date(`${value.slice(0, 7)}-01`);
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 10);
}
