"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./admin.module.css";

/** JSON (or form) request to the admin API; throws the server's message. */
export async function api<T = Record<string, unknown>>(url: string, { method = "GET", body }: { method?: string; body?: unknown } = {}): Promise<T> {
  const form = body instanceof FormData;
  const response = await fetch(url, {
    method, cache: "no-store",
    ...(body === undefined ? {} : form ? { body } : { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const payload = data as { error?: string; code?: string; issues?: unknown };
    throw Object.assign(new Error(payload.error || "Não foi possível concluir."), {
      status: response.status,
      ...(payload.code ? { code: payload.code } : {}),
      ...(payload.issues !== undefined ? { issues: payload.issues } : {}),
    });
  }
  return data as T;
}

const relative = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
export function relativeTime(ms: number) {
  if (!ms) return "—";
  const minutes = Math.round((ms - Date.now()) / 60000);
  if (Math.abs(minutes) < 1) return "agora";
  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(hours, "hour");
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 7) return relative.format(days, "day");
  return new Date(ms).toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
}

export type ToastAction = { label: string; onClick: () => void };

export type ToastState = { text: string; tone: "good" | "bad"; action?: ToastAction } | null;

/** One message at a time; errors stay until the next action, confirmations fade. */
export function useToast() {
  const [toast, setToast] = useState<ToastState>(null);
  const timer = useRef(0);
  const show = useCallback(
    (
      value: unknown,
      tone?: "good" | "bad",
      options?: { action?: ToastAction; durationMs?: number },
    ) => {
      window.clearTimeout(timer.current);
      const error = value instanceof Error;
      const resolvedTone = tone ?? (error ? "bad" : "good");
      setToast({
        text: error ? value.message : String(value),
        tone: resolvedTone,
        ...(options?.action ? { action: options.action } : {}),
      });
      if (!error && resolvedTone !== "bad") {
        const timeout = options?.durationMs ?? (options?.action ? 6500 : 3200);
        timer.current = window.setTimeout(() => setToast(null), timeout);
      }
    },
    [],
  );
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return { toast, show, clear: () => setToast(null) };
}

export function Toast({ toast, onClose }: { toast: ToastState; onClose?: () => void }) {
  if (!toast) return null;
  return (
    <div className={styles.toast} data-tone={toast.tone} role={toast.tone === "bad" ? "alert" : "status"}>
      <span>{toast.text}</span>
      {toast.action ? (
        <button
          type="button"
          className="rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-white/30"
          onClick={toast.action.onClick}
        >
          {toast.action.label}
        </button>
      ) : null}
      {onClose ? <button type="button" className={`${styles.button} ${styles.ghost} ${styles.small}`} onClick={onClose}>Fechar</button> : null}
    </div>
  );
}
