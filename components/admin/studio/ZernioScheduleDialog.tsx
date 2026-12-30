"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CloseIcon, SparkIcon } from "../icons";
import { ASPECT_DIMENSIONS, canScheduleAspect, type StudioAspect } from "@/lib/social/studioTypes";
import type { GoogleCalendarSyncResult } from "@/lib/social/googleCalendar/sync";
import { captionLength, MAX_CAPTION_LENGTH, MAX_FORM_BYTES, truncateCaption } from "@/lib/social/zernio/contracts";
import { formatPayloadTooLargeError, totalBlobBytes } from "@/lib/social/zernio/payload";
import styles from "../admin.module.css";

type ZernioAccountsResponse = {
  state?: "unconfigured" | "disconnected" | "connected";
  canSchedule?: boolean;
  accountId?: string | null;
  error?: string;
  accounts?: Array<{ id: string; username?: string }>;
};

type PublishMode = "now" | "schedule";

export type ZernioPublishResult = {
  mode: PublishMode;
  plannedDate: string;
  contentType?: "feed" | "story";
  status?: string;
  platformPostUrl?: string;
  googleSync?: GoogleCalendarSyncResult;
};

type ScheduleApiResponse = {
  id?: string;
  status?: string;
  platformPostUrl?: string;
  message?: string;
  error?: string;
};

const TERMINAL_ATTEMPT_ERRORS = new Set([
  "provider_publish_failed",
  "provider_conflict",
  "schedule_payload_changed",
  "schedule_conflict",
  "invalid_schedule",
  "caption_too_long",
  "insufficient_schedule_lead",
  "invalid_images",
  "images_too_large",
  "payload_too_large",
  "invalid_upload",
]);

const ERROR_MESSAGES: Record<string, string> = {
  invalid_origin: "Não foi possível confirmar o endereço desta página. Recarregue e tente novamente.",
  provider_publish_failed: "O Instagram não concluiu a publicação. Confira a conta em Conexões e tente novamente.",
  provider_write_pending: "O envio anterior ainda está sendo confirmado. Aguarde alguns segundos e verifique antes de tentar de novo.",
  provider_conflict: "Este mesmo conteúdo já foi enviado para esta conta nas últimas 24 horas.",
  provider_billing_required: "O serviço de envio está indisponível no momento. Seu post continua salvo — você pode baixar as imagens.",
  provider_rate_limited: "Muitos envios seguidos nesta conta. Aguarde um minuto e tente novamente.",
  provider_unavailable: "A conexão com o serviço de publicação oscilou. Confirme novamente para verificar sem duplicar o post.",
  provider_upload_failed: "Não foi possível enviar as imagens. Nada foi agendado — tente novamente.",
  account_not_connected: "A conta do Instagram precisa ser conectada ou reautorizada em Conexões.",
  account_not_enabled: "Esta conta do Instagram não está habilitada para publicação neste espaço.",
  scheduling_disabled: "A publicação direta no Instagram está desativada neste espaço.",
  caption_too_long: "A legenda ultrapassou o limite de 2.200 caracteres do Instagram. Reduza o texto e tente novamente.",
  invalid_schedule: "Não foi possível validar os dados do agendamento. Confira conta, horário e legenda e tente novamente.",
  insufficient_schedule_lead: "Escolha um horário com pelo menos 10 minutos de antecedência.",
  invalid_images: "As imagens exportadas não atenderam ao formato ou proporção aceitos pelo Instagram.",
  images_too_large: "As imagens exportadas ultrapassaram o limite de tamanho do envio.",
  payload_too_large: "O envio ultrapassou o limite de tamanho aceito pelo servidor.",
  invalid_upload: "Não foi possível ler os arquivos enviados. Recarregue a página e tente novamente.",
};

function formatLocalDate(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function defaultScheduleDateTime() {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  d.setHours(18, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${formatLocalDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function ZernioScheduleDialog({
  open,
  postId,
  initialCaption,
  slideCount,
  currentSlideIndex = 0,
  aspect,
  onExportBlobs,
  onScheduled,
  onClose,
}: {
  open: boolean;
  postId: string;
  initialCaption: string;
  slideCount: number;
  currentSlideIndex?: number;
  aspect: StudioAspect;
  onExportBlobs: () => Promise<Blob[]>;
  onScheduled: (plannedDate: string, result?: ZernioPublishResult) => void;
  onClose: () => void;
}) {
  const isStory = aspect === "story";
  const contentType = isStory ? "story" : "feed";
  const [status, setStatus] = useState<ZernioAccountsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<PublishMode>("schedule");
  const localTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "horário do dispositivo";
  const [accountId, setAccountId] = useState("");
  const [scheduledLocal, setScheduledLocal] = useState(defaultScheduleDateTime);
  const [caption, setCaption] = useState(initialCaption);
  const [storySlideIndex, setStorySlideIndex] = useState(currentSlideIndex);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const attemptRef = useRef<{ key: string; id: string; startedAt: string } | null>(null);

  useEffect(() => {
    if (!open) {
      attemptRef.current = null;
      return;
    }
    attemptRef.current = null;
    setPublishedUrl(null);
    setStorySlideIndex(Math.max(0, Math.min(currentSlideIndex, Math.max(0, slideCount - 1))));
    if (!canScheduleAspect(aspect)) return;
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
  }, [open, initialCaption, aspect, currentSlideIndex, slideCount]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const accounts = status?.accounts ?? [];
  const canSchedule = status?.state === "connected" && status?.canSchedule !== false && accounts.length > 0;
  const chosenAccount = accounts.find(acc => acc.id === accountId) ?? accounts[0];
  const chosenLabel = chosenAccount?.username ? `@${chosenAccount.username}` : "sua conta conectada";
  const captionChars = captionLength(caption);
  const captionExcess = Math.max(0, captionChars - MAX_CAPTION_LENGTH);
  const captionTooLong = captionExcess > 0;

  function requestClose() {
    if (!submitting) onClose();
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSchedule || submitting) return;
    if (!isStory && captionTooLong) {
      setError(`A legenda tem ${captionChars.toLocaleString("pt-BR")} caracteres (máximo do Instagram: ${MAX_CAPTION_LENGTH.toLocaleString("pt-BR")}). Remova ${captionExcess.toLocaleString("pt-BR")} ${captionExcess === 1 ? "caractere" : "caracteres"} para publicar.`);
      return;
    }
    const immediate = mode === "now";
    const targetMs = immediate ? Date.now() : Date.parse(scheduledLocal);
    if (!immediate && (!Number.isFinite(targetMs) || targetMs < Date.now() + 10 * 60_000)) {
      setError("Escolha um horário com pelo menos 10 minutos de antecedência.");
      return;
    }
    setSubmitting(true);
    setError("");
    let errorCode: string | undefined;
    try {
      const targetAccountId = accountId || accounts[0]!.id;
      const attemptKey = JSON.stringify([
        mode, contentType, postId, targetAccountId, immediate ? "now" : scheduledLocal,
        isStory ? storySlideIndex : caption, slideCount,
      ]);
      if (attemptRef.current?.key !== attemptKey) {
        attemptRef.current = {
          key: attemptKey,
          id: crypto.randomUUID(),
          startedAt: new Date().toISOString(),
        };
      }
      const attempt = attemptRef.current;

      const exportedBlobs = await onExportBlobs();
      if (!exportedBlobs.length) throw new Error("Nenhuma página encontrada para enviar.");
      const safeStoryIdx = Math.max(0, Math.min(storySlideIndex, exportedBlobs.length - 1));
      const blobs = isStory ? [exportedBlobs[safeStoryIdx]!] : exportedBlobs;
      const totalBytes = totalBlobBytes(blobs);
      if (totalBytes > MAX_FORM_BYTES) {
        attemptRef.current = null;
        throw new Error(formatPayloadTooLargeError(blobs.length, totalBytes));
      }
      if (!immediate && targetMs < Date.now() + 10 * 60_000) {
        attemptRef.current = null;
        throw new Error("A exportação das imagens levou alguns segundos e o horário ficou a menos de 10 minutos de agora. Escolha um horário um pouco mais à frente.");
      }
      const isoUtc = immediate ? attempt.startedAt : new Date(targetMs).toISOString();
      const form = new FormData();
      form.set("id", attempt.id);
      form.set("studioPostId", postId);
      form.set("accountId", targetAccountId);
      form.set("scheduledFor", isoUtc);
      form.set("contentType", contentType);
      form.set("caption", isStory ? "" : caption);
      form.set("confirm", immediate ? "publish_now" : "schedule");
      blobs.forEach((blob, idx) => {
        const ext = blob.type === "image/jpeg" ? "jpg" : "png";
        const pageNum = isStory ? safeStoryIdx + 1 : idx + 1;
        form.append("images", blob, `pagina-${String(pageNum).padStart(2, "0")}.${ext}`);
      });

      const res = await fetch("/api/social/zernio/schedules", {
        method: "POST",
        body: form,
      });
      const data = (await res.json().catch(() => null)) as ScheduleApiResponse | null;
      if (!res.ok) {
        errorCode = data?.error;
        if (res.status === 413 || errorCode === "payload_too_large" || errorCode === "images_too_large") {
          attemptRef.current = null;
          throw new Error(formatPayloadTooLargeError(blobs.length, totalBytes));
        }
        if (errorCode && TERMINAL_ATTEMPT_ERRORS.has(errorCode)) {
          attemptRef.current = null;
        }
        const msg = (errorCode ? ERROR_MESSAGES[errorCode] : undefined)
          || data?.message
          || errorCode
          || (immediate ? "Não foi possível publicar no Instagram agora." : "Não foi possível agendar no Instagram agora.");
        throw new Error(msg);
      }

      attemptRef.current = null;
      const plannedDate = immediate ? formatLocalDate(new Date()) : scheduledLocal.slice(0, 10);
      const calendarPayload = await fetch("/api/social/calendar", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: postId, plannedDate }),
      })
        .then(r => (r.ok ? r.json().catch(() => null) : null))
        .catch(() => null) as { googleSync?: GoogleCalendarSyncResult } | null;

      const publishResult: ZernioPublishResult = {
        mode,
        plannedDate,
        contentType,
        status: data?.status,
        platformPostUrl: typeof data?.platformPostUrl === "string" ? data.platformPostUrl : undefined,
        googleSync: calendarPayload?.googleSync,
      };
      onScheduled(plannedDate, publishResult);
      if (immediate && publishResult.platformPostUrl) {
        setPublishedUrl(publishResult.platformPostUrl);
      } else {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : (mode === "now" ? "Erro ao publicar agora." : "Erro ao agendar publicação."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="zernio-schedule-title"
      onClick={requestClose}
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
            {isStory ? "Agendar Story no Instagram" : "Publicar no Instagram"}
          </h2>
          <button type="button" className={`${styles.button} ${styles.ghost} ${styles.iconButton}`} aria-label="Fechar" disabled={submitting} onClick={requestClose}>
            <CloseIcon />
          </button>
        </div>

        <div style={{ padding: "16px 18px 20px", display: "grid", gap: 14 }}>
          {publishedUrl ? (
            <div style={{ display: "grid", gap: 12 }} role="status">
              <p style={{ margin: 0, fontSize: 14 }}>
                <strong style={{ color: "var(--good)" }}>Publicado no Instagram!</strong> Seu post já está no ar em <strong>{chosenLabel}</strong>.
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                <button type="button" className={styles.button} onClick={onClose}>
                  Fechar
                </button>
                <a
                  href={publishedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${styles.button} ${styles.primary}`}
                  onClick={onClose}
                >
                  Ver no Instagram ↗
                </a>
              </div>
            </div>
          ) : !canScheduleAspect(aspect) ? (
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
                    ? "Conta conectada, mas a publicação direta ainda está desligada neste espaço."
                    : "Conecte uma conta Business ou Creator do Instagram para publicar direto do estúdio."}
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
              <div style={{ display: "grid", gap: 6 }}>
                <span className={styles.label}>Quando publicar</span>
                <div
                  className={styles.tabs}
                  role="tablist"
                  aria-label="Quando publicar"
                  onKeyDown={e => {
                    if (submitting) return;
                    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                      e.preventDefault();
                      setError("");
                      setMode(prev => (prev === "now" ? "schedule" : "now"));
                    }
                  }}
                >
                  <button
                    type="button"
                    role="tab"
                    className={styles.tab}
                    aria-selected={mode === "now"}
                    disabled={submitting}
                    onClick={() => { setError(""); setMode("now"); }}
                  >
                    Publicar agora
                  </button>
                  <button
                    type="button"
                    role="tab"
                    className={styles.tab}
                    aria-selected={mode === "schedule"}
                    disabled={submitting}
                    onClick={() => { setError(""); setMode("schedule"); }}
                  >
                    Agendar horário
                  </button>
                </div>
              </div>

              <p className={styles.hint} style={{ margin: 0 }}>
                {isStory
                  ? (mode === "now"
                    ? `A imagem 9:16 selecionada será publicada imediatamente como Story em ${chosenLabel}.`
                    : `A imagem 9:16 selecionada será publicada automaticamente como Story no horário escolhido em ${chosenLabel}.`)
                  : (mode === "now"
                    ? `Serão exportadas ${slideCount} ${slideCount === 1 ? "imagem" : "imagens"} em alta resolução e publicadas imediatamente em ${chosenLabel}.`
                    : `Serão exportadas ${slideCount} ${slideCount === 1 ? "imagem" : "imagens"} em alta resolução para publicação automática no horário escolhido.`)}
              </p>

              {isStory && slideCount > 1 ? (
                <label className={styles.field}>
                  <span className={styles.label}>Página do Story</span>
                  <select
                    className={styles.select}
                    value={storySlideIndex}
                    disabled={submitting}
                    onChange={e => setStorySlideIndex(Number(e.target.value))}
                  >
                    {Array.from({ length: slideCount }, (_, idx) => (
                      <option key={idx} value={idx}>
                        Página {idx + 1} de {slideCount}
                      </option>
                    ))}
                  </select>
                  <span className={styles.hint} style={{ fontSize: 12 }}>
                    Cada Story é publicado separadamente (1 página por agendamento). Escolha qual página enviar agora.
                  </span>
                </label>
              ) : null}

              <label className={styles.field}>
                <span className={styles.label}>Conta do Instagram</span>
                <select className={styles.select} value={accountId} disabled={submitting} onChange={e => setAccountId(e.target.value)} required>
                  {accounts.map(acc => (
                    <option key={acc.id} value={acc.id}>
                      {acc.username ? `@${acc.username}` : acc.id}
                    </option>
                  ))}
                </select>
              </label>

              {mode === "schedule" ? (
                <label className={styles.field}>
                  <span className={styles.label}>Data e horário da publicação</span>
                  <input
                    type="datetime-local"
                    className={styles.input}
                    value={scheduledLocal}
                    disabled={submitting}
                    onChange={e => setScheduledLocal(e.target.value)}
                    required
                  />
                  <span className={styles.hint} style={{ fontSize: 12 }}>
                    Fuso horário local: {localTimeZone}
                  </span>
                </label>
              ) : null}

              {isStory ? (
                <div
                  role="note"
                  style={{
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: "1px solid var(--line)",
                    background: "var(--panel-hover)",
                    fontSize: 12.5,
                    lineHeight: 1.45,
                    color: "var(--muted)",
                    display: "grid",
                    gap: 4,
                  }}
                >
                  <strong style={{ color: "var(--ink)", fontSize: 12.5 }}>Sobre Stories no Instagram</strong>
                  <span>Stories não têm legenda — escreva o texto na própria arte.</span>
                  <span>Figurinhas de link, enquete e localização só podem ser adicionadas pelo aplicativo do Instagram. Precisa delas? Planeje aqui e poste por lá.</span>
                </div>
              ) : (
                <label className={styles.field}>
                  <span className={styles.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <span>Legenda</span>
                    <span style={{ fontWeight: captionTooLong ? 700 : 500, color: captionTooLong ? "var(--bad)" : "var(--muted)" }}>
                      {captionChars.toLocaleString("pt-BR")}/{MAX_CAPTION_LENGTH.toLocaleString("pt-BR")}
                    </span>
                  </span>
                  <textarea
                    className={styles.textarea}
                    rows={5}
                    value={caption}
                    disabled={submitting}
                    aria-invalid={captionTooLong || undefined}
                    onChange={e => {
                      setCaption(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder="Escreva a legenda do post…"
                  />
                  {captionTooLong ? (
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                      <span className={styles.error} style={{ margin: 0, fontSize: 12.5 }}>
                        Passou {captionExcess.toLocaleString("pt-BR")} {captionExcess === 1 ? "caractere" : "caracteres"} do limite do Instagram.
                      </span>
                      <button
                        type="button"
                        className={`${styles.button} ${styles.small}`}
                        style={{ minHeight: 44 }}
                        disabled={submitting}
                        onClick={() => {
                          setCaption(prev => truncateCaption(prev));
                          setError("");
                        }}
                      >
                        Cortar para 2.200
                      </button>
                    </div>
                  ) : null}
                </label>
              )}

              {error ? <p className={styles.error} role="alert" style={{ margin: 0 }}>{error}</p> : null}

              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 4 }}>
                <button type="button" className={styles.button} disabled={submitting} onClick={requestClose}>
                  Cancelar
                </button>
                <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={submitting}>
                  <SparkIcon />
                  {submitting
                    ? (mode === "now" ? "Exportando e publicando…" : "Exportando e agendando…")
                    : isStory
                      ? (mode === "now" ? "Publicar Story agora" : "Agendar Story")
                      : (mode === "now" ? "Publicar agora" : "Confirmar agendamento")}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
