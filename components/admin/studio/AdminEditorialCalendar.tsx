"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { calendarMonth, calendarWeek, isCalendarDate, shiftCalendarDate, shiftCalendarMonth, type CalendarPost } from "@/lib/social/calendar";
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

const postFormats = {
  studio_doc: { label: "Estúdio", path: "/admin/estudio" },
  reel: { label: "Vídeo", path: "/admin/reels" },
  carousel: { label: "Carrossel", path: "/admin/carrosseis" },
  single_card: { label: "Imagem", path: "/admin/carrosseis" },
} satisfies Record<CalendarPost["format"], { label: string; path: string }>;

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

function CalendarChip({ post, pending, onSave }: {
  post: CalendarPost;
  pending: boolean;
  onSave: (id: string, date: string | null) => void;
}) {
  const title = post.title || "Post sem título";
  const format = postFormats[post.format];
  const detailsRef = useRef<HTMLDetailsElement>(null);
  return <li className={calendar.chip}>
    <Link href={`${format.path}/${encodeURIComponent(post.id)}`} title={`${title} · ${format.label}`}>{title}</Link>
    <details ref={detailsRef} className={calendar.chipMenu}>
      <summary aria-label={`Remarcar ${title}`}>⋯</summary>
      <div className={calendar.chipMenuContent}>
        <span>{format.label}</span>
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
        </form>
      </div>
    </details>
  </li>;
}

export default function AdminEditorialCalendar() {
  const [data, setData] = useState<CalendarLoad>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [anchor, setAnchor] = useState<string | null>(() => {
    const date = queryParam("data");
    return isCalendarDate(date) ? date : null;
  });
  const [view, setView] = useState<View>(() => queryParam("visao") === "semana" ? "week" : "month");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [miniMonthOpen, setMiniMonthOpen] = useState(false);
  const [candidate, setCandidate] = useState("");
  const [pending, setPending] = useState(false);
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

  async function saveDate(id: string, plannedDate: string | null) {
    setPending(true);
    clear();
    try {
      const { post } = await api<{ post: CalendarPost }>(endpoint, {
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
      show(post.plannedDate ? "Data salva no calendário." : "Post movido para Sem data.");
    } catch (error) {
      show(error);
    } finally {
      setPending(false);
    }
  }

  const selectedDate = anchor ?? (data && data !== "error" ? data.today : null);
  useEffect(() => {
    if (!selectedDate) return;
    const url = new URL(window.location.href);
    url.searchParams.set("data", selectedDate);
    url.searchParams.set("visao", view === "week" ? "semana" : "mes");
    window.history.replaceState(window.history.state, "", url);
  }, [selectedDate, view]);

  const days = selectedDate ? (view === "month" ? calendarMonth(selectedDate) : calendarWeek(selectedDate)) : [];
  const mobileWeekDays = selectedDate ? calendarWeek(selectedDay ?? selectedDate) : [];
  const mobileMonthDays = selectedDate ? calendarMonth(selectedDay ?? selectedDate) : [];
  const posts = data && data !== "error" ? data.posts : [];
  const unscheduled = posts.filter(post => post.plannedDate === null);
  const visiblePosts = posts.filter(post => post.plannedDate && (view === "month"
    ? post.plannedDate.slice(0, 7) === selectedDate?.slice(0, 7)
    : days.includes(post.plannedDate)));
  const agendaDays = days.filter(day => posts.some(post => post.plannedDate === day) || day === (data && data !== "error" ? data.today : "") || day === selectedDay);
  const period = selectedDate && days.length
    ? view === "month" ? monthLabel.format(new Date(`${selectedDate.slice(0, 7)}-01`))
      : weekLabel.formatRange(new Date(days[0]), new Date(days[6]))
    : "";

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
    <AdminShell crumbs={[{ label: "Calendário" }]}>
      <div className={styles.sheet}>
        <div className={styles.page} data-wide>
          <h1 className={styles.title}>Calendário editorial</h1>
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
                <Link href="/admin/integracoes/google" className={`${styles.button} ${styles.small}`}>Google Calendar</Link>
              </header>
              <div className={calendar.layout}>
                <div className={calendar.calendarArea}>
                  <div className={`${calendar.grid} ${view === "week" ? calendar.weekGrid : ""}`}>
                    {calendarWeek("2026-11-23").map(day => <span className={calendar.weekday} key={day}>
                      {weekdayLabel.format(new Date(day))}
                    </span>)}
                    {days.map(day => {
                      const items = posts.filter(post => post.plannedDate === day);
                      return <section key={day} className={calendar.day}
                        data-outside={view === "month" && day.slice(0, 7) !== selectedDate?.slice(0, 7) || undefined}
                        data-today={day === data.today || undefined}>
                        <button type="button" className={calendar.dayButton} aria-label={`Planejar post para ${dayLabel.format(new Date(day))}`}
                          aria-current={day === data.today ? "date" : undefined} onClick={() => openDay(day)}>
                          <time dateTime={day}>{Number(day.slice(8))}</time><span aria-hidden="true">＋</span>
                        </button>
                        {items.length ? <ul className={calendar.chips}>
                          {items.map(post => <CalendarChip key={post.id} post={post} pending={pending} onSave={saveDate} />)}
                        </ul> : null}
                      </section>;
                    })}
                  </div>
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
                          const hasItems = posts.some(post => post.plannedDate === day);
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
                          const hasItems = posts.some(post => post.plannedDate === day);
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
                    {agendaDays.length ? agendaDays.map(day => <section key={day} className={calendar.agendaDay}>
                      <button type="button" onClick={() => openDay(day)}>{dayLabel.format(new Date(day))} <span>＋</span></button>
                      {posts.some(post => post.plannedDate === day) && <ul className={calendar.chips}>
                        {posts.filter(post => post.plannedDate === day).map(post => <CalendarChip key={post.id} post={post} pending={pending} onSave={saveDate} />)}
                      </ul>}
                    </section>) : <p className={calendar.empty}>Nenhum post neste período. Toque em um dia acima para planejar.</p>}
                  </div>
                  {!visiblePosts.length && <p className={calendar.periodEmpty}>Nenhum post planejado neste período. Escolha um dia para começar.</p>}
                </div>
                <aside className={calendar.sidebar}>
                  {selectedDay && <section className={calendar.planPanel} aria-label={`Planejar ${dayLabel.format(new Date(selectedDay))}`}>
                    <div className={calendar.panelHead}>
                      <h3>Planejar {dayLabel.format(new Date(selectedDay))}</h3>
                      <button type="button" onClick={() => setSelectedDay(null)} aria-label="Fechar planejamento">×</button>
                    </div>
                    <label>Escolher post existente
                      <select value={candidate} onChange={event => setCandidate(event.target.value)} disabled={pending}>
                        <option value="">Selecione um post</option>
                        {posts.map(post => <option key={post.id} value={post.id}>
                          {post.title || "Post sem título"}{post.plannedDate ? ` · ${post.plannedDate}` : " · sem data"}
                        </option>)}
                      </select>
                    </label>
                    <button type="button" className={`${styles.button} ${styles.primary}`} disabled={!candidate || pending}
                      onClick={() => void saveDate(candidate, selectedDay)}>Associar à data</button>
                    {!posts.length && <p className={calendar.empty}>Crie um post no <Link href="/admin/estudio">Estúdio</Link> para planejar.</p>}
                  </section>}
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
