"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { CALENDAR_FORMAT_LABELS, calendarMonth, calendarToday, calendarWeek, isCalendarDate, shiftCalendarDate, shiftCalendarMonth, type CalendarPost } from "@/lib/social/calendar";
import { blankSlide, DEFAULT_PALETTE_ID } from "@/lib/social/canvas";
import type { GoogleCalendarEvent } from "@/lib/social/googleCalendar/client";
import type { GoogleCalendarSyncResult } from "@/lib/social/googleCalendar/sync";
import type { SocialPost } from "@/lib/social/types";
import {
  buildCancelConfirmMessage,
  buildRemoveDateConfirmMessage,
  buildRescheduleConfirmMessage,
  cancelAllZernioSchedules,
  formatZernioTime,
  groupSchedulesByPostId,
  isActiveZernioSchedule,
  rescheduleAllZernioSchedules,
  selectDisplaySchedules,
  shiftIsoToLocalDate,
  zernioBadgeText,
  zernioContentLabel,
  zernioStatusLabel,
  type ZernioCalendarSchedule,
} from "@/lib/social/zernio/calendarSchedules";
import AdminShell from "../AdminShell";
import { api, Toast, useToast } from "../client";
import styles from "../admin.module.css";
import calendar from "./editorialCalendar.module.css";

const endpoint = "/api/social/calendar";
const dayLabel = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "UTC", weekday: "long", day: "numeric", month: "long",
});
const weekLabel = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", dateStyle: "medium" });
const monthLabel = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", month: "long", year: "numeric" });
const weekdayLabel = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "short" });
/** pt-BR dates take a capital on the first letter only ("Quinta-feira, 10 de dezembro"). */
const capitalizeFirst = (text: string) => text.charAt(0).toLocaleUpperCase("pt-BR") + text.slice(1);

const postFormats = {
  studio_doc: { label: CALENDAR_FORMAT_LABELS.studio_doc, path: "/admin/estudio" },
  reel: { label: CALENDAR_FORMAT_LABELS.reel, path: "/admin/reels" },
  carousel: { label: CALENDAR_FORMAT_LABELS.carousel, path: "/admin/estudio" },
  single_card: { label: CALENDAR_FORMAT_LABELS.single_card, path: "/admin/estudio" },
} satisfies Record<CalendarPost["format"], { label: string; path: string }>;

type ZernioScheduleItem = ZernioCalendarSchedule;

type CalendarState = { posts: CalendarPost[]; today: string };
type CalendarLoad = CalendarState | "error" | null;
type View = "month" | "week";
const queryParam = (name: string) => typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get(name);

function CalendarPostRow({ post, pending, onSave }: {
  post: CalendarPost;
  pending: boolean;
  onSave: (id: string, date: string | null) => void;
}) {
  const format = postFormats[post.format];
  const title = post.title || "Post sem título";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const date = new FormData(event.currentTarget).get("plannedDate");
    if (typeof date === "string" && date && date !== post.plannedDate) onSave(post.id, date);
  }

  return (
    <li className={calendar.post}>
      <div className={calendar.postTitle}>
        <Link href={`${format.path}/${encodeURIComponent(post.id)}`}>{title}</Link>
        <span>{format.label}</span>
      </div>
      <form className={calendar.form} onSubmit={submit}>
        <input
          key={post.plannedDate ?? ""}
          type="date"
          name="plannedDate"
          required
          min="0001-01-01"
          max="9999-12-31"
          className={styles.input}
          aria-label={`Data de ${title}`}
          defaultValue={post.plannedDate ?? ""}
          disabled={pending}
        />
        <button type="submit" className={`${styles.button} ${styles.small}`} disabled={pending}>
          {post.plannedDate ? "Salvar data" : "Definir data"}
        </button>
        {post.plannedDate ? (
          <button type="button" className={`${styles.button} ${styles.small} ${styles.ghost}`}
            disabled={pending} onClick={() => onSave(post.id, null)}>
            Remover data
          </button>
        ) : null}
      </form>
    </li>
  );
}

function CalendarChip({
  post,
  pending,
  syncedGoogle,
  zernioSchedules,
  zernioErrors,
  onSave,
  onRefreshZernio,
  onCancelZernio,
}: {
  post: CalendarPost;
  pending: boolean;
  syncedGoogle: boolean;
  zernioSchedules: ZernioScheduleItem[];
  zernioErrors: Record<string, string>;
  onSave: (id: string, date: string | null) => void;
  onRefreshZernio: (schedules: ZernioScheduleItem[]) => void;
  onCancelZernio: (schedules: ZernioScheduleItem[]) => void;
}) {
  const title = post.title || "Post sem título";
  const format = postFormats[post.format];
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const displaySchedules = selectDisplaySchedules(zernioSchedules);
  const activeSchedules = zernioSchedules.filter(isActiveZernioSchedule);
  const scheduleMeta = displaySchedules.map(sch => ({
    schedule: sch,
    label: zernioStatusLabel(sch),
    badge: zernioBadgeText(sch),
    time: formatZernioTime(sch.scheduledFor),
    error: zernioErrors[sch.id] ?? sch.errorMessage,
  }));

  return (
    <li className={calendar.chip}>
      <Link href={`${format.path}/${encodeURIComponent(post.id)}`} title={`${title} · ${format.label}${syncedGoogle ? " · Sincronizado no Google" : ""}`}>
        {syncedGoogle ? "✓ " : ""}{title}
      </Link>
      {scheduleMeta.length > 0 ? (
        <span className={calendar.chipBadges}>
          {scheduleMeta.map(({ schedule, label, badge, time, error }) => (
            <span
              key={schedule.id}
              className={calendar.igBadge}
              data-error={schedule.status === "failed" || schedule.status === "partial" || undefined}
              title={`${label}${time ? ` · ${time}` : ""}${error ? ` — ${error}` : ""}`}
            >
              {badge}
            </span>
          ))}
        </span>
      ) : null}
      <details ref={detailsRef} className={calendar.chipMenu}>
        <summary aria-label={`Remarcar ${title}`}>⋯</summary>
        <div className={calendar.chipMenuContent}>
          <span>
            {format.label}
            {syncedGoogle ? " · Google ✓" : ""}
            {scheduleMeta.length === 1
              ? ` · ${scheduleMeta[0]!.label}${scheduleMeta[0]!.time ? ` (${scheduleMeta[0]!.time})` : ""}`
              : ""}
          </span>
          {scheduleMeta.length > 1 ? (
            <ul className={calendar.chipStatusList}>
              {scheduleMeta.map(({ schedule, label, time }) => (
                <li key={schedule.id}>
                  {label}{time ? ` (${time})` : ""}
                </li>
              ))}
            </ul>
          ) : null}
          {scheduleMeta.filter(item => item.error).map(({ schedule, error }) => (
            <span key={`err-${schedule.id}`} style={{ color: "var(--bad)", fontSize: 11.5, lineHeight: 1.35 }}>
              Motivo{scheduleMeta.length > 1 ? ` (${zernioContentLabel(schedule)})` : ""}: {error}
            </span>
          ))}
          <form onSubmit={event => {
            event.preventDefault();
            const date = new FormData(event.currentTarget).get("plannedDate");
            if (typeof date === "string" && date && date !== post.plannedDate) {
              if (detailsRef.current) detailsRef.current.open = false;
              onSave(post.id, date);
            }
          }}>
            <label>Remarcar
              <input type="date" name="plannedDate" defaultValue={post.plannedDate ?? ""}
                key={post.plannedDate ?? ""} aria-label={`Nova data de ${title}`} required disabled={pending} />
            </label>
            <button type="submit" disabled={pending}>Salvar</button>
            <button type="button" disabled={pending} onClick={() => {
              if (detailsRef.current) detailsRef.current.open = false;
              onSave(post.id, null);
            }}>Remover data</button>
            {displaySchedules.length > 0 ? (
              <button type="button" disabled={pending} onClick={() => {
                if (detailsRef.current) detailsRef.current.open = false;
                onRefreshZernio(displaySchedules);
              }}>Atualizar status Instagram</button>
            ) : null}
            {activeSchedules.length > 0 ? (
              <button type="button" disabled={pending} style={{ color: "var(--bad)" }} onClick={() => {
                if (detailsRef.current) detailsRef.current.open = false;
                onCancelZernio(activeSchedules);
              }}>
                {activeSchedules.length > 1
                  ? `Cancelar envios no Instagram (${activeSchedules.length})`
                  : "Cancelar envio no Instagram"}
              </button>
            ) : null}
          </form>
        </div>
      </details>
    </li>
  );
}

function ExternalGoogleChip({ event }: { event: GoogleCalendarEvent }) {
  return (
    <li
      className={calendar.chip}
      style={{ background: "#f7f5f3", borderColor: "#e8e3de", color: "#635249" }}
      title={`Google Calendar: ${event.summary}`}
    >
      <span style={{ fontSize: 9.5, fontWeight: 700, padding: "0 4px", borderRadius: 4, background: "#e8e3de", color: "#3b2820", flex: "none" }}>
        G
      </span>
      {event.htmlLink ? (
        <a href={event.htmlLink} target="_blank" rel="noreferrer" style={{ fontWeight: 500 }}>
          {event.summary}
        </a>
      ) : (
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{event.summary}</span>
      )}
    </li>
  );
}

export default function AdminEditorialCalendar() {
  const router = useRouter();
  const [data, setData] = useState<CalendarLoad>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [clientToday] = useState(() => calendarToday());
  const [anchor, setAnchor] = useState<string | null>(() => {
    const date = queryParam("data");
    return isCalendarDate(date) ? date : null;
  });
  const [view, setView] = useState<View>(() => queryParam("visao") === "semana" ? "week" : "month");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [miniMonthOpen, setMiniMonthOpen] = useState(false);
  const [candidate, setCandidate] = useState("");
  const [newPostTitle, setNewPostTitle] = useState("");
  const [pending, setPending] = useState(false);

  // G02 + G03 Google Calendar state
  const [googleConnected, setGoogleConnected] = useState(false);
  const [googleCalendarSelected, setGoogleCalendarSelected] = useState(false);
  const [googleNeedsReconnect, setGoogleNeedsReconnect] = useState(false);
  const [googleError, setGoogleError] = useState("");
  const [googleCalendarName, setGoogleCalendarName] = useState("");
  const [googleEvents, setGoogleEvents] = useState<GoogleCalendarEvent[]>([]);
  const [syncedPostIds, setSyncedPostIds] = useState<Set<string>>(new Set());

  // Zernio schedules state
  const [zernioSchedules, setZernioSchedules] = useState<ZernioScheduleItem[]>([]);
  const [zernioErrors, setZernioErrors] = useState<Record<string, string>>({});

  const periodHeading = useRef<HTMLHeadingElement>(null);
  const unscheduledHeading = useRef<HTMLHeadingElement>(null);
  const { toast, show, clear } = useToast();

  useEffect(() => {
    let active = true;
    api<CalendarState>(endpoint)
      .then(result => { if (active) setData(result); })
      .catch(() => { if (active) setData("error"); });
    return () => { active = false; };
  }, [loadAttempt]);

  const selectedDate = anchor ?? (data && data !== "error" ? data.today : null);
  const rangeDate = selectedDate ?? clientToday;
  useEffect(() => {
    if (!selectedDate) return;
    const url = new URL(window.location.href);
    url.searchParams.set("data", selectedDate);
    url.searchParams.set("visao", view === "week" ? "semana" : "mes");
    window.history.replaceState(window.history.state, "", url);
  }, [selectedDate, view]);

  const days = useMemo(
    () => (view === "month" ? calendarMonth(rangeDate) : calendarWeek(rangeDate)),
    [rangeDate, view],
  );
  const rangeFrom = days[0] ?? "";
  const rangeUntil = days[days.length - 1] ?? "";

  const loadExternalCalendars = useCallback((signal?: AbortSignal) => {
    if (!rangeFrom || !rangeUntil) return;
    // G03 Google Calendar external events + synced IDs
    fetch(`/api/social/google/events?from=${encodeURIComponent(rangeFrom)}&until=${encodeURIComponent(rangeUntil)}`, { cache: "no-store", signal })
      .then(async r => {
        if (signal?.aborted) return;
        const res = await r.json().catch(() => null);
        if (signal?.aborted) return;
        if (!r.ok) {
          setGoogleConnected(false);
          setGoogleCalendarSelected(false);
          setGoogleNeedsReconnect(false);
          setGoogleEvents([]);
          setGoogleError(typeof res?.error === "string" ? res.error : "Não foi possível consultar o Google Calendar.");
          return;
        }
        if (!res) return;
        setGoogleConnected(Boolean(res.connected));
        setGoogleCalendarSelected(Boolean(res.calendarSelected));
        setGoogleNeedsReconnect(Boolean(res.needsReconnect));
        setGoogleError(typeof res.error === "string" && !res.needsReconnect ? res.error : "");
        setGoogleCalendarName(typeof res.calendarName === "string" ? res.calendarName : "");
        setGoogleEvents(Array.isArray(res.events) ? (res.events as GoogleCalendarEvent[]) : []);
        setSyncedPostIds(new Set(Array.isArray(res.syncedPostIds) ? (res.syncedPostIds as string[]) : []));
      })
      .catch(err => {
        if (signal?.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
        setGoogleError("Não foi possível consultar o Google Calendar.");
      });

    // Zernio Instagram schedules in visible period
    const fromIso = `${rangeFrom}T00:00:00Z`;
    const untilIso = `${rangeUntil}T23:59:59Z`;
    fetch(`/api/social/zernio/schedules?from=${encodeURIComponent(fromIso)}&until=${encodeURIComponent(untilIso)}`, { cache: "no-store", signal })
      .then(r => (r.ok ? r.json() : null))
      .then(res => {
        if (signal?.aborted) return;
        if (res && Array.isArray(res.schedules)) {
          setZernioSchedules(res.schedules as ZernioScheduleItem[]);
        }
      })
      .catch(() => {});
  }, [rangeFrom, rangeUntil]);

  useEffect(() => {
    const controller = new AbortController();
    loadExternalCalendars(controller.signal);
    return () => controller.abort();
  }, [loadExternalCalendars]);

  function applyGoogleSyncFeedback(
    post: CalendarPost,
    googleSync: GoogleCalendarSyncResult | undefined,
    context: "save" | "create",
  ) {
    if (googleSync?.status === "synced") {
      setGoogleConnected(true);
      setGoogleCalendarSelected(true);
      setGoogleNeedsReconnect(false);
      setGoogleError("");
      if (googleSync.calendarName) setGoogleCalendarName(googleSync.calendarName);
      setSyncedPostIds(prev => {
        const next = new Set(prev);
        if (post.plannedDate) next.add(post.id);
        else next.delete(post.id);
        return next;
      });
      if (!post.plannedDate) {
        show(
          googleSync.action === "removed"
            ? "Data removida e evento apagado do Google Calendar."
            : "Post movido para Sem data.",
          "good",
        );
      } else {
        show("Data salva e sincronizada com Google Calendar!", "good");
      }
      return;
    }

    if (googleSync?.status === "error") {
      if (googleSync.needsReconnect) {
        setGoogleNeedsReconnect(true);
        setGoogleError("");
      } else {
        setGoogleError(googleSync.message);
      }
      setSyncedPostIds(prev => {
        const next = new Set(prev);
        next.delete(post.id);
        return next;
      });
      if (context === "create") {
        show(`Post criado e salvo na data no izibizi, mas não espelhou no Google Calendar: ${googleSync.message}`, "bad");
      } else if (!post.plannedDate) {
        show(`Post movido para Sem data no izibizi, mas não atualizou o Google Calendar: ${googleSync.message}`, "bad");
      } else {
        show(`Data salva no izibizi, mas falhou no Google Calendar: ${googleSync.message}`, "bad");
      }
      return;
    }

    if (googleSync?.status === "skipped" && googleSync.reason === "needs_calendar") {
      setGoogleConnected(true);
      setGoogleCalendarSelected(false);
      show(
        post.plannedDate
          ? "Data salva no izibizi. Escolha um calendário em Google Calendar para espelhar automaticamente."
          : "Post movido para Sem data.",
        "good",
      );
      return;
    }

    show(post.plannedDate ? "Data salva no calendário." : "Post movido para Sem data.", "good");
  }

  async function saveDate(id: string, plannedDate: string | null) {
    const activeIg = (scheduleByPostId.get(id) ?? []).filter(isActiveZernioSchedule);
    const hasActiveIg = activeIg.length > 0;

    if (hasActiveIg) {
      if (plannedDate === null) {
        const ok = window.confirm(buildRemoveDateConfirmMessage(activeIg));
        if (!ok) return;
      } else {
        const hasInsufficientLead = activeIg.some(
          sch => Date.parse(shiftIsoToLocalDate(sch.scheduledFor, plannedDate)) < Date.now() + 10 * 60_000,
        );
        if (hasInsufficientLead) {
          show("Para reagendar no Instagram, escolha uma data com pelo menos 10 minutos de antecedência.", "bad");
          return;
        }
        const ok = window.confirm(buildRescheduleConfirmMessage(activeIg, plannedDate));
        if (!ok) return;
      }
    }

    setPending(true);
    clear();
    try {
      if (hasActiveIg) {
        if (plannedDate === null) {
          const cancelResult = await cancelAllZernioSchedules(
            activeIg,
            async scheduleId => {
              const res = await fetch(`/api/social/zernio/schedules/${encodeURIComponent(scheduleId)}`, {
                method: "DELETE",
              });
              return res.ok;
            },
            "remove_date",
          );
          loadExternalCalendars();
          if (!cancelResult.ok) {
            throw new Error(cancelResult.message);
          }
        } else {
          const rescheduleResult = await rescheduleAllZernioSchedules(
            activeIg,
            plannedDate,
            async (scheduleId, scheduledFor) => {
              const res = await fetch(`/api/social/zernio/schedules/${encodeURIComponent(scheduleId)}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ scheduledFor }),
              });
              return res.ok;
            },
          );
          loadExternalCalendars();
          if (!rescheduleResult.ok) {
            throw new Error(rescheduleResult.message);
          }
        }
      }

      const { post, googleSync } = await api<{ post: CalendarPost; googleSync?: GoogleCalendarSyncResult }>(endpoint, {
        method: "PATCH",
        body: { id, plannedDate },
      });
      setData(current => current && current !== "error"
        ? { ...current, posts: current.posts.map(item => item.id === post.id ? post : item) }
        : current);
      if (post.plannedDate) {
        setAnchor(post.plannedDate);
        periodHeading.current?.focus();
      } else {
        unscheduledHeading.current?.focus();
      }
      applyGoogleSyncFeedback(post, googleSync, "save");
    } catch (error) {
      show(error);
    } finally {
      setPending(false);
    }
  }

  async function createPostOnSelectedDay(event: FormEvent) {
    event.preventDefault();
    if (!selectedDay || !newPostTitle.trim() || pending) return;
    setPending(true);
    clear();
    try {
      const now = new Date().toISOString();
      const title = newPostTitle.trim();
      const slide = blankSlide("carousel");
      const newPost: SocialPost = {
        id: `studio_${Date.parse(now).toString(36)}`,
        title,
        format: "studio_doc",
        status: "draft_ai",
        slides: [],
        studioDoc: {
          artDirection: "editorial",
          aspect: "carousel",
          blocks: [{ type: "socialCover", props: { eyebrow: "NOVO POST", title, subtitle: "", cta: "" } }],
          canvas: {
            version: 1,
            paletteId: DEFAULT_PALETTE_ID,
            slides: [{ ...slide, content: { kind: "free", title }, elements: [] }],
          },
        },
        caption: "",
        createdAt: now,
        updatedAt: now,
      };
      const createRes = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post: newPost }),
      });
      if (!createRes.ok) throw new Error("Não foi possível criar o post.");

      const { post: planned, googleSync } = await api<{ post: CalendarPost; googleSync?: GoogleCalendarSyncResult }>(endpoint, {
        method: "PATCH",
        body: { id: newPost.id, plannedDate: selectedDay },
      });
      setData(current => current && current !== "error"
        ? { ...current, posts: [planned, ...current.posts.filter(item => item.id !== planned.id)] }
        : current);
      setNewPostTitle("");
      if (googleSync?.status === "error") {
        applyGoogleSyncFeedback(planned, googleSync, "create");
        setPending(false);
        return;
      }
      if (googleSync?.status === "synced") {
        setSyncedPostIds(prev => new Set(prev).add(planned.id));
      }
      router.push(`/admin/estudio/${encodeURIComponent(newPost.id)}`);
    } catch (error) {
      show(error);
      setPending(false);
    }
  }

  async function refreshZernioSchedules(schedules: ZernioScheduleItem[]) {
    if (!schedules.length) return;
    setPending(true);
    try {
      const errorMessages: string[] = [];
      const failedLabels: string[] = [];
      for (const schedule of schedules) {
        const res = await fetch(`/api/social/zernio/schedules/${encodeURIComponent(schedule.id)}/refresh`, {
          method: "POST",
        });
        const payload = (await res.json().catch(() => null)) as (ZernioScheduleItem & { error?: string }) | null;
        if (!res.ok) {
          failedLabels.push(zernioContentLabel(schedule));
          continue;
        }
        if (payload?.errorMessage) {
          setZernioErrors(prev => ({ ...prev, [schedule.id]: payload.errorMessage! }));
          errorMessages.push(
            schedules.length > 1
              ? `${zernioContentLabel(schedule)}: ${payload.errorMessage}`
              : payload.errorMessage,
          );
        } else {
          setZernioErrors(prev => {
            if (!(schedule.id in prev)) return prev;
            const next = { ...prev };
            delete next[schedule.id];
            return next;
          });
        }
      }
      loadExternalCalendars();
      if (failedLabels.length > 0) {
        show(`Não foi possível atualizar o status no Instagram (${failedLabels.join(", ")}).`, "bad");
      } else if (errorMessages.length > 0) {
        show(`Instagram informou erro: ${errorMessages.join(" · ")}`, "bad");
      } else {
        show("Status do Instagram atualizado!", "good");
      }
    } catch (err) {
      show(err);
    } finally {
      setPending(false);
    }
  }

  async function cancelZernioSchedules(schedules: ZernioScheduleItem[]) {
    const active = schedules.filter(isActiveZernioSchedule);
    if (!active.length) return;
    const ok = window.confirm(buildCancelConfirmMessage(active));
    if (!ok) return;
    setPending(true);
    clear();
    try {
      const result = await cancelAllZernioSchedules(
        active,
        async scheduleId => {
          const res = await fetch(`/api/social/zernio/schedules/${encodeURIComponent(scheduleId)}`, {
            method: "DELETE",
          });
          return res.ok;
        },
        "cancel_only",
      );
      loadExternalCalendars();
      if (!result.ok) {
        show(result.message, "bad");
        return;
      }
      show(
        active.length > 1
          ? "Envios no Instagram cancelados. O post continua salvo."
          : "Envio no Instagram cancelado. O post continua salvo.",
        "good",
      );
    } catch (err) {
      show(err);
    } finally {
      setPending(false);
    }
  }

  const mobileWeekDays = selectedDate ? calendarWeek(selectedDay ?? selectedDate) : [];
  const mobileMonthDays = selectedDate ? calendarMonth(selectedDay ?? selectedDate) : [];
  const posts = data && data !== "error" ? data.posts : [];
  const unscheduled = posts.filter(post => post.plannedDate === null);
  const visiblePosts = posts.filter(post => post.plannedDate && (view === "month"
    ? post.plannedDate.slice(0, 7) === selectedDate?.slice(0, 7)
    : days.includes(post.plannedDate)));
  const agendaDays = days.filter(day =>
    posts.some(post => post.plannedDate === day)
    || googleEvents.some(ev => ev.date === day)
    || day === (data && data !== "error" ? data.today : "")
    || day === selectedDay,
  );
  const period = selectedDate && days.length
    ? view === "month" ? capitalizeFirst(monthLabel.format(new Date(`${selectedDate.slice(0, 7)}-01`)))
      : weekLabel.formatRange(new Date(days[0]), new Date(days[6]))
    : "";

  const scheduleByPostId = useMemo(
    () => groupSchedulesByPostId(zernioSchedules),
    [zernioSchedules],
  );

  function openDay(day: string) {
    setAnchor(day);
    setSelectedDay(day);
    setCandidate("");
  }

  function navigate(offset: number) {
    if (!selectedDate) return;
    setAnchor(view === "month" ? shiftCalendarMonth(selectedDate, offset) : shiftCalendarDate(days[0], offset * 7));
    setSelectedDay(null);
  }

  return (
    <AdminShell
      crumbs={[{ label: "Calendário" }]}
      actions={
        <>
          <Link href="/admin/integracoes/zernio" className={styles.button}>Instagram (Zernio)</Link>
          <Link href="/admin/integracoes/google" className={styles.button}>
            {googleConnected
              ? (googleCalendarSelected ? `Google: ${googleCalendarName || "Conectado"}` : "Google: Escolher calendário")
              : "Google Calendar"}
          </Link>
        </>
      }
    >
      <div className={styles.sheet}>
        <div className={styles.page} data-wide>
          <h1 className={styles.title}>Calendário editorial</h1>

          {googleNeedsReconnect ? (
            <div className={styles.panel} role="alert" style={{ padding: "10px 14px", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, background: "#fdf6ea", borderColor: "#f0d7ad" }}>
              <span style={{ fontSize: 13 }}>
                Conexão com o Google Calendar expirada, revogada ou sem permissão de escrita. Seus agendamentos no izibizi continuam salvos — reconecte para espelhar eventos na sua agenda.
              </span>
              <Link href="/admin/integracoes/google" className={`${styles.button} ${styles.small} ${styles.primary}`}>
                Reconectar Google →
              </Link>
            </div>
          ) : googleConnected && !googleCalendarSelected ? (
            <div className={styles.panel} style={{ padding: "10px 14px", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, background: "#fdf6ea", borderColor: "#f0d7ad" }}>
              <span style={{ fontSize: 13 }}>
                Conta Google conectada, mas falta escolher qual calendário usar para exibir compromissos e sincronizar pautas.
              </span>
              <Link href="/admin/integracoes/google" className={`${styles.button} ${styles.small} ${styles.primary}`}>
                Escolher calendário →
              </Link>
            </div>
          ) : googleError ? (
            <div className={styles.panel} role="alert" style={{ padding: "10px 14px", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, background: "#fff0f1", borderColor: "#f0c2c9", color: "#8c182c" }}>
              <span style={{ fontSize: 13 }}>{googleError}</span>
              <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className={`${styles.button} ${styles.small}`} onClick={() => loadExternalCalendars()}>
                  Tentar novamente
                </button>
                <Link href="/admin/integracoes/google" className={`${styles.button} ${styles.small}`}>
                  Configurar Google →
                </Link>
              </span>
            </div>
          ) : null}

          {data === "error" ? (
            <div className={calendar.empty}>
              <p role="alert">Não foi possível carregar o calendário.</p>
              <button type="button" className={styles.button} onClick={() => {
                setData(null);
                setLoadAttempt(attempt => attempt + 1);
              }}>Tentar novamente</button>
            </div>
          ) : !data ? (
            <p className={calendar.empty} role="status">Carregando calendário…</p>
          ) : (
            <div className={calendar.content} aria-busy={pending}>
              <header className={calendar.top}>
                <div className={calendar.periodControls}>
                  <button type="button" className={calendar.navButton} aria-label="Período anterior" onClick={() => navigate(-1)}>‹</button>
                  <button type="button" className={calendar.navButton} aria-label="Próximo período" onClick={() => navigate(1)}>›</button>
                  <button type="button" className={`${styles.button} ${styles.small}`} onClick={() => { setAnchor(data.today); setSelectedDay(null); }}>Hoje</button>
                  <h2 ref={periodHeading} tabIndex={-1}>{period}</h2>
                </div>
                <div className={calendar.viewSwitch} role="group" aria-label="Visualização do calendário">
                  <button type="button" aria-pressed={view === "month"} onClick={() => setView("month")}>Mês</button>
                  <button type="button" aria-pressed={view === "week"} onClick={() => setView("week")}>Semana</button>
                </div>
              </header>

              <div className={calendar.layout}>
                <div className={calendar.calendarArea}>
                  <div className={`${calendar.grid} ${view === "week" ? calendar.weekGrid : ""}`}>
                    {calendarWeek("2026-11-23").map(day => <span className={calendar.weekday} key={day}>
                      {weekdayLabel.format(new Date(day))}
                    </span>)}
                    {days.map(day => {
                      const items = posts.filter(post => post.plannedDate === day);
                      const extEvents = googleEvents.filter(ev => ev.date === day);
                      return (
                        <section key={day} className={calendar.day}
                          data-outside={view === "month" && day.slice(0, 7) !== selectedDate?.slice(0, 7) || undefined}
                          data-today={day === data.today || undefined}>
                          <button type="button" className={calendar.dayButton} aria-label={`Planejar post para ${dayLabel.format(new Date(day))}`}
                            aria-current={day === data.today ? "date" : undefined} onClick={() => openDay(day)}>
                            <time dateTime={day}>{Number(day.slice(8))}</time><span aria-hidden="true">＋</span>
                          </button>
                          {(items.length > 0 || extEvents.length > 0) ? (
                            <ul className={calendar.chips}>
                              {items.map(post => (
                                <CalendarChip
                                  key={post.id}
                                  post={post}
                                  pending={pending}
                                  syncedGoogle={syncedPostIds.has(post.id)}
                                  zernioSchedules={scheduleByPostId.get(post.id) ?? []}
                                  zernioErrors={zernioErrors}
                                  onSave={saveDate}
                                  onRefreshZernio={refreshZernioSchedules}
                                  onCancelZernio={cancelZernioSchedules}
                                />
                              ))}
                              {extEvents.map(ev => <ExternalGoogleChip key={ev.id} event={ev} />)}
                            </ul>
                          ) : null}
                        </section>
                      );
                    })}
                  </div>

                  {/* MOBILE APP-FIRST WEEK STRIP + EXPANDABLE MINI-MONTH */}
                  <div className={calendar.agenda}>
                    <div className={calendar.mobileCalendarHeader}>
                      <span style={{ fontSize: 12.5, fontWeight: 600, color: "var(--muted)" }}>
                        {miniMonthOpen ? "Mês completo" : "Esta semana"}
                      </span>
                      <button
                        type="button"
                        className={`${styles.button} ${styles.small}`}
                        aria-expanded={miniMonthOpen}
                        onClick={() => setMiniMonthOpen(v => !v)}
                      >
                        {miniMonthOpen ? "Ver só semana" : "Ver mini-mês"}
                      </button>
                    </div>
                    {miniMonthOpen ? (
                      <div className={calendar.miniMonthGrid} role="group" aria-label="Dias do mês">
                        {mobileMonthDays.map(day => {
                          const hasItems = posts.some(post => post.plannedDate === day) || googleEvents.some(ev => ev.date === day);
                          const isSelected = day === (selectedDay ?? selectedDate);
                          return (
                            <button
                              key={day}
                              type="button"
                              className={calendar.mobileDayPill}
                              data-today={day === data.today || undefined}
                              data-outside={day.slice(0, 7) !== (selectedDay ?? selectedDate ?? "").slice(0, 7) || undefined}
                              aria-pressed={isSelected}
                              onClick={() => openDay(day)}
                            >
                              <strong>{Number(day.slice(8))}</strong>
                              {hasItems ? <span className={calendar.mobileDot} aria-hidden /> : null}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className={calendar.mobileWeekStrip} role="group" aria-label="Dias da semana">
                        {mobileWeekDays.map(day => {
                          const hasItems = posts.some(post => post.plannedDate === day) || googleEvents.some(ev => ev.date === day);
                          const isSelected = day === (selectedDay ?? selectedDate);
                          return (
                            <button
                              key={day}
                              type="button"
                              className={calendar.mobileDayPill}
                              data-today={day === data.today || undefined}
                              aria-pressed={isSelected}
                              onClick={() => openDay(day)}
                            >
                              <small>{weekdayLabel.format(new Date(day)).replace(".", "").slice(0, 3)}</small>
                              <strong>{Number(day.slice(8))}</strong>
                              {hasItems ? <span className={calendar.mobileDot} aria-hidden /> : null}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {agendaDays.length ? agendaDays.map(day => {
                      const dayItems = posts.filter(post => post.plannedDate === day);
                      const dayGoogle = googleEvents.filter(ev => ev.date === day);
                      return (
                        <section key={day} className={calendar.agendaDay}>
                          <button type="button" onClick={() => openDay(day)}>{capitalizeFirst(dayLabel.format(new Date(day)))} <span>＋</span></button>
                          {(dayItems.length > 0 || dayGoogle.length > 0) ? (
                            <ul className={calendar.chips}>
                              {dayItems.map(post => (
                                <CalendarChip
                                  key={post.id}
                                  post={post}
                                  pending={pending}
                                  syncedGoogle={syncedPostIds.has(post.id)}
                                  zernioSchedules={scheduleByPostId.get(post.id) ?? []}
                                  zernioErrors={zernioErrors}
                                  onSave={saveDate}
                                  onRefreshZernio={refreshZernioSchedules}
                                  onCancelZernio={cancelZernioSchedules}
                                />
                              ))}
                              {dayGoogle.map(ev => <ExternalGoogleChip key={ev.id} event={ev} />)}
                            </ul>
                          ) : null}
                        </section>
                      );
                    }) : <p className={calendar.empty}>Nenhum post neste período. Toque em um dia acima para planejar.</p>}
                  </div>
                  {!visiblePosts.length && !googleEvents.length && (
                    <p className={calendar.periodEmpty}>Nenhum post planejado neste período. Escolha um dia para começar.</p>
                  )}
                </div>

                <aside className={calendar.sidebar}>
                  {selectedDay ? (
                    <section className={calendar.planPanel} aria-label={`Planejar ${dayLabel.format(new Date(selectedDay))}`}>
                      <div className={calendar.panelHead}>
                        <h3>Planejar {dayLabel.format(new Date(selectedDay))}</h3>
                        <button type="button" onClick={() => setSelectedDay(null)} aria-label="Fechar planejamento">×</button>
                      </div>

                      <form onSubmit={createPostOnSelectedDay} style={{ display: "grid", gap: 8, paddingBottom: 12, borderBottom: "1px solid var(--line)" }}>
                        <label>
                          Criar novo post já nesta data
                          <input
                            className={styles.input}
                            value={newPostTitle}
                            onChange={e => setNewPostTitle(e.target.value)}
                            placeholder="Tema ou título do novo post…"
                            disabled={pending}
                          />
                        </label>
                        <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={!newPostTitle.trim() || pending}>
                          ＋ Criar e abrir no Estúdio
                        </button>
                      </form>

                      <label>Escolher post existente
                        <select value={candidate} onChange={event => setCandidate(event.target.value)} disabled={pending}>
                          <option value="">Selecione um post</option>
                          {posts.map(post => <option key={post.id} value={post.id}>
                            {post.title || "Post sem título"}{post.plannedDate ? ` · ${post.plannedDate}` : " · sem data"}
                          </option>)}
                        </select>
                      </label>
                      <button type="button" className={styles.button} disabled={!candidate || pending}
                        onClick={() => void saveDate(candidate, selectedDay)}>Associar à data</button>
                    </section>
                  ) : null}

                  <section className={calendar.inbox} aria-labelledby="unscheduled-title">
                    <h2 id="unscheduled-title" ref={unscheduledHeading} tabIndex={-1}>Sem data <span>{unscheduled.length}</span></h2>
                    {unscheduled.length ? <ul className={calendar.list}>
                      {unscheduled.map(post => <CalendarPostRow key={post.id} post={post} pending={pending} onSave={saveDate} />)}
                    </ul> : <p className={calendar.empty}>{posts.length ? "Todos os posts têm data." : "Você ainda não tem posts."} <Link href="/admin/estudio">Ver meus posts</Link></p>}
                  </section>
                </aside>
              </div>
            </div>
          )}
        </div>
      </div>
      <Toast toast={toast} onClose={clear} />
    </AdminShell>
  );
}
