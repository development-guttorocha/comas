"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CloseIcon, SparkIcon } from "../icons";
import { ASPECT_DIMENSIONS, canScheduleAspect, type StudioAspect } from "@/lib/social/studioTypes";
import styles from "../admin.module.css";

type ZernioAccountsResponse = {
  state?: "unconfigured" | "disconnected" | "connected";
  canSchedule?: boolean;
  accountId?: string | null;
  error?: string;
  accounts?: Array<{ id: string; username?: string }>;
};

function defaultScheduleDateTime() {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  d.setHours(18, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function ZernioScheduleDialog({
  open,
  postId,
  initialCaption,
  slideCount,
  aspect,
  onExportBlobs,
  onScheduled,
  onClose,
}: {
  open: boolean;
  postId: string;
  initialCaption: string;
  slideCount: number;
  aspect: StudioAspect;
  onExportBlobs: () => Promise<Blob[]>;
  onScheduled: (plannedDate: string) => void;
  onClose: () => void;
}) {
  const [status, setStatus] = useState<ZernioAccountsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [accountId, setAccountId] = useState("");
  const [scheduledLocal, setScheduledLocal] = useState(defaultScheduleDateTime);
  const [caption, setCaption] = useState(initialCaption);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !canScheduleAspect(aspect)) return;
    setCaption(initialCaption);
    setError("");
    setLoading(true);
    fetch("/api/social/zernio/accounts", { cache: "no-store" })
      .then(async r => {
        const data = (await r.json().catch(() => null)) as ZernioAccountsResponse | null;
        return r.ok ? data : { error: data?.error ?? "integration_error" };
      })
      .then(data => {
        setStatus(data);
        const preferred = data?.accountId ?? data?.accounts?.[0]?.id;
        if (preferred) setAccountId(preferred);
      })
      .catch(() => setStatus(null))
      .finally(() => setLoading(false));
  }, [open, initialCaption, aspect]);

  if (!open) return null;

  const accounts = status?.accounts ?? [];
  const canSchedule = status?.state === "connected" && status?.canSchedule !== false && accounts.length > 0;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSchedule || submitting) return;
    const targetMs = Date.parse(scheduledLocal);
    if (!Number.isFinite(targetMs) || targetMs < Date.now() + 10 * 60_000) {
      setError("Escolha um horário com pelo menos 10 minutos de antecedência.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const blobs = await onExportBlobs();
      if (!blobs.length) throw new Error("Nenhuma página encontrada para enviar.");
      const isoUtc = new Date(targetMs).toISOString();
      const form = new FormData();
      form.set("id", crypto.randomUUID());
      form.set("studioPostId", postId);
      form.set("accountId", accountId || accounts[0]!.id);
      form.set("scheduledFor", isoUtc);
      form.set("caption", caption);
      form.set("confirm", "schedule");
      blobs.forEach((blob, idx) => {
        form.append("images", blob, `pagina-${String(idx + 1).padStart(2, "0")}.png`);
      });

      const res = await fetch("/api/social/zernio/schedules", {
        method: "POST",
        body: form,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = (data as { message?: string; error?: string } | null)?.message
          || (data as { error?: string } | null)?.error
          || "Não foi possível agendar no Instagram agora.";
        throw new Error(msg);
      }

      const plannedDate = scheduledLocal.slice(0, 10);
      await fetch("/api/social/calendar", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: postId, plannedDate }),
      }).catch(() => {});

      onScheduled(plannedDate);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao agendar publicação.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="zernio-schedule-title"
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 85,
        display: "grid",
        placeItems: "center",
        padding: 16,
        background: "rgb(25 7 1 / 48%)",
        backdropFilter: "blur(5px)",
      }}
    >
      <div
        className={styles.panel}
        onClick={e => e.stopPropagation()}
        style={{
          width: "min(520px, 100%)",
          maxHeight: "90dvh",
          overflow: "auto",
          padding: 0,
          boxShadow: "0 20px 56px rgb(25 7 1 / 24%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 18px", borderBottom: "1px solid var(--line)", background: "var(--panel-hover)" }}>
          <h2 id="zernio-schedule-title" style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
            Publicar no Instagram
          </h2>
          <button type="button" className={`${styles.button} ${styles.ghost} ${styles.iconButton}`} aria-label="Fechar" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>

        <div style={{ padding: "16px 18px 20px", display: "grid", gap: 14 }}>
          {!canScheduleAspect(aspect) ? (
            <div style={{ display: "grid", gap: 10 }}>
              <p style={{ margin: 0, fontSize: 14 }}>
                {aspect === "story"
                  ? "Ainda não publicamos Stories direto daqui. Use Baixar e poste pelo aplicativo do Instagram."
                  : `O Instagram só aceita ${ASPECT_DIMENSIONS[aspect].label} pelo aplicativo. Use Baixar e poste por lá, ou crie uma versão 4:5 no menu de formato, em Criar em vários formatos.`}
              </p>
              <button type="button" className={styles.button} style={{ justifySelf: "start" }} onClick={onClose}>Entendi</button>
            </div>
          ) : loading ? (
            <p className={styles.hint} role="status" style={{ margin: 0 }}>Verificando contas conectadas…</p>
          ) : !canSchedule ? (
            <div style={{ display: "grid", gap: 10 }}>
              <p style={{ margin: 0, fontSize: 14 }}>
                {status?.error
                  ? `A Zernio recusou a consulta (${status.error}). Abra a página da integração para ver o motivo.`
                  : status?.state === "unconfigured"
                  ? "O Instagram ainda não está conectado neste espaço. Conecte uma vez para agendar os posts direto daqui."
                  : status?.state === "connected" && status?.canSchedule === false
                    ? "Conta conectada, mas o agendamento automático ainda está desligado neste espaço."
                    : "Conecte uma conta Business ou Creator do Instagram para agendar direto do estúdio."}
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Link href="/admin/integracoes/zernio" className={`${styles.button} ${styles.primary}`} onClick={onClose}>
                  Conectar o Instagram
                </Link>
                <button type="button" className={styles.button} onClick={onClose}>Fechar</button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: "grid", gap: 12 }}>
              <p className={styles.hint} style={{ margin: 0 }}>
                Serão exportadas {slideCount} {slideCount === 1 ? "imagem" : "imagens"} em alta resolução para publicação automática.
              </p>

              <label className={styles.field}>
                <span className={styles.label}>Conta do Instagram</span>
                <select className={styles.select} value={accountId} onChange={e => setAccountId(e.target.value)} required>
                  {accounts.map(acc => (
                    <option key={acc.id} value={acc.id}>
                      {acc.username ? `@${acc.username}` : acc.id}
                    </option>
                  ))}
                </select>
              </label>

              <label className={styles.field}>
                <span className={styles.label}>Data e horário da publicação</span>
                <input
                  type="datetime-local"
                  className={styles.input}
                  value={scheduledLocal}
                  onChange={e => setScheduledLocal(e.target.value)}
                  required
                />
              </label>

              <label className={styles.field}>
                <span className={styles.label}>Legenda ({caption.length}/2200)</span>
                <textarea
                  className={styles.textarea}
                  rows={5}
                  maxLength={2200}
                  value={caption}
                  onChange={e => setCaption(e.target.value)}
                  placeholder="Escreva a legenda do post…"
                />
              </label>

              {error ? <p className={styles.error} role="alert" style={{ margin: 0 }}>{error}</p> : null}

              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 4 }}>
                <button type="button" className={styles.button} disabled={submitting} onClick={onClose}>
                  Cancelar
                </button>
                <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={submitting}>
                  <SparkIcon />{submitting ? "Exportando e agendando…" : "Confirmar agendamento"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
