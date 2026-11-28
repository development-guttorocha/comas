"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { calendarWeek, shiftCalendarDate, type CalendarPost } from "@/lib/social/calendar";
import AdminShell from "../AdminShell";
import { api, Toast, useToast } from "../client";
import styles from "../admin.module.css";
import calendar from "./editorialCalendar.module.css";

const endpoint = "/api/social/calendar";
const dayLabel = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "UTC", weekday: "long", day: "numeric", month: "long",
});
const weekLabel = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", dateStyle: "medium" });

const postFormats = {
  studio_doc: { label: "Estúdio", path: "/admin/estudio" },
  reel: { label: "Vídeo", path: "/admin/reels" },
  carousel: { label: "Carrossel", path: "/admin/carrosseis" },
  single_card: { label: "Imagem", path: "/admin/carrosseis" },
} satisfies Record<CalendarPost["format"], { label: string; path: string }>;

type CalendarState = { posts: CalendarPost[]; today: string };
type CalendarLoad = CalendarState | "error" | null;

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

export default function AdminEditorialCalendar() {
  const [data, setData] = useState<CalendarLoad>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [anchor, setAnchor] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const weekHeading = useRef<HTMLHeadingElement>(null);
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
        weekHeading.current?.focus();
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
  const days = selectedDate ? calendarWeek(selectedDate) : [];
  const posts = data && data !== "error" ? data.posts : [];
  const unscheduled = posts.filter(post => post.plannedDate === null);

  return (
    <AdminShell crumbs={[{ label: "Calendário" }]}>
      <div className={styles.sheet}>
        <div className={styles.page}>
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
              <section className={calendar.week} aria-labelledby="calendar-week-title">
                <div className={calendar.weekTop}>
                  <h2 id="calendar-week-title" ref={weekHeading} tabIndex={-1}>
                    {weekLabel.formatRange(new Date(days[0]), new Date(days[6]))}
                  </h2>
                  <div className={calendar.weekControls}>
                    <button type="button" className={`${styles.button} ${styles.small}`}
                      onClick={() => setAnchor(shiftCalendarDate(days[0], -7))}>Semana anterior</button>
                    <button type="button" className={`${styles.button} ${styles.small}`}
                      onClick={() => setAnchor(data.today)}>Esta semana</button>
                    <button type="button" className={`${styles.button} ${styles.small}`}
                      onClick={() => setAnchor(shiftCalendarDate(days[0], 7))}>Próxima semana</button>
                  </div>
                </div>
                {days.map(day => {
                  const items = posts.filter(post => post.plannedDate === day);
                  return (
                    <section key={day} className={calendar.day}>
                      <h3>
                        <time dateTime={day} aria-current={day === data.today ? "date" : undefined}>
                          {dayLabel.format(new Date(day))}
                        </time>
                        {day === data.today ? <span>Hoje</span> : null}
                      </h3>
                      {items.length ? (
                        <ul className={calendar.list}>
                          {items.map(post => <CalendarPostRow key={post.id} post={post} pending={pending} onSave={saveDate} />)}
                        </ul>
                      ) : <p className={calendar.empty}>Sem posts</p>}
                    </section>
                  );
                })}
              </section>
              <section className={calendar.week} aria-labelledby="unscheduled-title">
                <h2 id="unscheduled-title" ref={unscheduledHeading} tabIndex={-1}>Sem data</h2>
                {unscheduled.length ? (
                  <ul className={calendar.list}>
                    {unscheduled.map(post => <CalendarPostRow key={post.id} post={post} pending={pending} onSave={saveDate} />)}
                  </ul>
                ) : (
                  <p className={calendar.empty}>
                    {posts.length ? "Todos os posts têm data." : "Você ainda não tem posts."}{" "}
                    <Link href="/admin/estudio">Ver meus posts</Link>
                  </p>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
      <Toast toast={toast} onClose={clear} />
    </AdminShell>
  );
}
