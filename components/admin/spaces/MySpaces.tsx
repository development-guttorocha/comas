"use client";

import { useState, type FormEvent } from "react";
import { APPROVAL_DAYS, SPACE_HOST, toSlug } from "@/lib/landing/spaceRequest";
import type { WorkspaceOverview } from "@/lib/workspaces/overview";
import type { WorkspaceRequest } from "@/lib/workspaces/requests";
import type { WorkspacePlan, WorkspaceRole } from "@/lib/workspaces/workspaces";
import styles from "../admin.module.css";
import { api, relativeTime } from "../client";
import { lastEditText, PlanTag, ROLE_LABEL, Section, spaceAddress, Stats, type Run, type Show } from "./shared";
import { SpaceInitial, switchWorkspace } from "./WorkspaceSwitcher";
import s from "./spaces.module.css";

export type MySpace = WorkspaceOverview & { role: WorkspaceRole };

export default function MySpaces({
  spaces,
  activeId,
  nextPlan,
  canAsk,
  initialRequests,
  busy,
  run,
  show,
  onConfigure,
}: {
  spaces: MySpace[];
  activeId: string;
  /** What the person's next space would be. */
  nextPlan: WorkspacePlan;
  /** The approver creates spaces directly, so there is nothing to ask. */
  canAsk: boolean;
  initialRequests: WorkspaceRequest[];
  busy: boolean;
  run: Run;
  show: Show;
  onConfigure: () => void;
}) {
  const [requests, setRequests] = useState(initialRequests);
  const [asking, setAsking] = useState(false);

  return (
    <>
      <ul className={s.cards} aria-label="Seus espaços">
        {spaces.map(space => {
          const active = space.id === activeId;
          return (
            <li key={space.id} className={s.card} data-active={active || undefined}>
              <div className={s.cardHead}>
                <SpaceInitial name={space.name} />
                <div className={s.cardName}>
                  <h2>{space.name}</h2>
                  <span>{spaceAddress(space.id)}</span>
                </div>
                <PlanTag plan={space.plan} />
              </div>
              <Stats stats={space.stats} />
              <div className={s.cardFoot}>
                <span>
                  Você é {ROLE_LABEL[space.role].toLowerCase()}
                  <br />
                  {lastEditText(space.stats.lastEdit)}
                </span>
                {active ? (
                  space.role === "owner" ? (
                    <button type="button" className={styles.button} onClick={onConfigure}>Configurar</button>
                  ) : (
                    <span className={styles.chip} data-tone="good">Você está aqui</span>
                  )
                ) : (
                  <button
                    type="button"
                    className={`${styles.button} ${styles.primary}`}
                    disabled={busy}
                    onClick={() => void run(() => switchWorkspace(space.id))}
                  >
                    Entrar
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {requests.length ? (
        <Section title="Seus pedidos">
          <ul className={s.list}>
            {requests.map(r => (
              <li key={r.id}>
                <div>
                  <strong>{r.spaceName}</strong>
                  <span>{SPACE_HOST}/{r.slug} · pedido {relativeTime(Date.parse(r.createdAt))}</span>
                  {r.reason ? <span>{r.reason}</span> : null}
                </div>
                <span className={styles.chip} data-tone={r.status === "pending" ? "warn" : "bad"}>
                  {r.status === "pending" ? "Aguardando aprovação" : "Não aprovado"}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {!canAsk ? null : asking ? (
        <AskForm
          plan={nextPlan}
          busy={busy}
          run={run}
          onCancel={() => setAsking(false)}
          onSent={next => {
            setRequests(next);
            setAsking(false);
            show(`Pedido enviado. A resposta chega no seu e-mail em até ${APPROVAL_DAYS} dias.`);
          }}
        />
      ) : (
        <div className={s.ask}>
          <p>
            {nextPlan === "free"
              ? "Seu primeiro espaço é gratuito e passa por aprovação."
              : "Você já usa o seu espaço gratuito. Os próximos são pagos e passam por aprovação."}
          </p>
          <button type="button" className={styles.button} onClick={() => setAsking(true)}>
            {nextPlan === "free" ? "Pedir meu espaço" : "Pedir outro espaço"}
          </button>
        </div>
      )}
    </>
  );
}

function AskForm({ plan, busy, run, onCancel, onSent }: {
  plan: WorkspacePlan;
  busy: boolean;
  run: Run;
  onCancel: () => void;
  onSent: (requests: WorkspaceRequest[]) => void;
}) {
  const [name, setName] = useState("");
  // The address follows the name until the person types one.
  const [typedSlug, setTypedSlug] = useState<string | null>(null);
  const slug = typedSlug ?? toSlug(name).replace(/-+$/, "");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const data = await run(() =>
      api<{ requests: WorkspaceRequest[] }>("/api/workspaces", { method: "POST", body: { action: "request_space", name, slug } }),
    );
    if (data) onSent(data.requests);
  }

  return (
    <Section
      title="Pedir um espaço"
      lead={plan === "free"
        ? `É o seu primeiro espaço, então é gratuito. A aprovação leva até ${APPROVAL_DAYS} dias.`
        : `Este espaço é pago, porque você já usa o gratuito. A gente combina o valor com você por e-mail antes de liberar, em até ${APPROVAL_DAYS} dias.`}
    >
      <form className={s.form} onSubmit={submit}>
        <label className={styles.field}>
          <span className={styles.label}>Nome do espaço</span>
          <input required autoFocus maxLength={80} className={styles.input} placeholder="Estúdio da Ana" value={name} onChange={e => setName(e.target.value)} />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Endereço</span>
          <span className={s.address}>
            <span aria-hidden>{SPACE_HOST}/</span>
            <input required className={styles.input} autoCapitalize="none" spellCheck={false} value={slug} onChange={e => setTypedSlug(toSlug(e.target.value))} />
          </span>
        </label>
        <div className={s.formActions}>
          <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={busy} aria-busy={busy || undefined}>Enviar pedido</button>
          <button type="button" className={`${styles.button} ${styles.ghost}`} onClick={onCancel}>Cancelar</button>
        </div>
      </form>
    </Section>
  );
}
