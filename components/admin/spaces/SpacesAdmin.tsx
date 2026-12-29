"use client";

import { useState, type FormEvent } from "react";
import { SOCIAL_FIELDS, SPACE_HOST, toSlug } from "@/lib/landing/spaceRequest";
import type { WorkspaceOverview } from "@/lib/workspaces/overview";
import type { PendingRequest } from "@/lib/workspaces/requests";
import type { Workspace } from "@/lib/workspaces/workspaces";
import styles from "../admin.module.css";
import { api, relativeTime } from "../client";
import { lastEditText, PlanTag, Section, spaceAddress, type Run, type Show } from "./shared";
import s from "./spaces.module.css";

export type AdminData = { requests: PendingRequest[]; missingSql: boolean; spaces: WorkspaceOverview[] };

const post = <T,>(body: Record<string, unknown>) => api<T>("/api/workspaces", { method: "POST", body });
const mailNote = (notified: boolean, email: string) =>
  notified ? `Avisamos ${email}.` : `O e-mail para ${email} não saiu, então avise por fora.`;

/** The approval queue, every space of the platform, and direct creation. Only the approver sees it. */
export default function SpacesAdmin({ data, busy, run, show, reload }: {
  data: AdminData;
  busy: boolean;
  run: Run;
  show: Show;
  reload: () => Promise<void>;
}) {
  return (
    <>
      <Section
        title="Pedidos para aprovar"
        lead="O primeiro espaço de cada pessoa é gratuito. Do segundo em diante é pago: combine o valor antes de aprovar."
      >
        {data.missingSql ? (
          <p className={styles.notice}>
            <strong>Os pedidos ainda chegam só por e-mail</strong>
            <span>Para vê-los aqui, rode supabase/comas_workspace_requests.sql no SQL Editor do Supabase.</span>
          </p>
        ) : data.requests.length ? (
          <ul className={s.requests}>
            {data.requests.map(r => <RequestCard key={r.id} request={r} busy={busy} run={run} show={show} reload={reload} />)}
          </ul>
        ) : (
          <p className={s.lead}>Nenhum pedido esperando.</p>
        )}
      </Section>

      <AllSpaces spaces={data.spaces} busy={busy} run={run} show={show} reload={reload} />
      <CreateSpace busy={busy} run={run} show={show} reload={reload} />
    </>
  );
}

function RequestCard({ request: r, busy, run, show, reload }: {
  request: PendingRequest;
  busy: boolean;
  run: Run;
  show: Show;
  reload: () => Promise<void>;
}) {
  const [name, setName] = useState(r.spaceName);
  const [slug, setSlug] = useState(r.slug);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const contact = [
    r.contact.phone,
    ...SOCIAL_FIELDS.filter(f => r.contact[f.key]).map(f => `${f.label}: ${f.kind === "handle" ? "@" : ""}${r.contact[f.key]}`),
  ].filter(Boolean);

  async function approve(event: FormEvent) {
    event.preventDefault();
    // The list reloads inside the same run, so an answered request cannot be clicked again meanwhile.
    await run(async () => {
      const done = await post<{ workspace: Workspace; email: string; notified: boolean }>({ action: "approve_request", requestId: r.id, name, slug });
      show(`${done.workspace.name} está no ar. ${mailNote(done.notified, done.email)}`);
      await reload();
    });
  }

  async function reject(event: FormEvent) {
    event.preventDefault();
    await run(async () => {
      const done = await post<{ email: string; notified: boolean }>({ action: "reject_request", requestId: r.id, reason });
      show(`Pedido recusado. ${mailNote(done.notified, done.email)}`);
      await reload();
    });
  }

  return (
    <li className={s.request}>
      <div className={s.requestHead}>
        <div>
          <strong>{r.personName ? `${r.personName} · ` : ""}<a href={`mailto:${r.email}`}>{r.email}</a></strong>
          <span>Pediu {relativeTime(Date.parse(r.createdAt))}, {r.origin === "site" ? "pelo site" : "pelo painel"}</span>
          {contact.length ? <span>{contact.join(" · ")}</span> : null}
        </div>
        <PlanTag plan={r.plan} />
      </div>
      {rejecting ? (
        <form className={s.form} onSubmit={reject}>
          <label className={styles.field}>
            <span className={styles.label}>Motivo (opcional, vai no e-mail para a pessoa)</span>
            <textarea autoFocus rows={2} maxLength={500} className={styles.textarea} value={reason} onChange={e => setReason(e.target.value)} />
          </label>
          <div className={s.formActions}>
            <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={busy}>Recusar e avisar</button>
            <button type="button" className={`${styles.button} ${styles.ghost}`} onClick={() => setRejecting(false)}>Voltar</button>
          </div>
        </form>
      ) : (
        <form className={s.form} onSubmit={approve}>
          <label className={styles.field}>
            <span className={styles.label}>Nome do espaço</span>
            <input required maxLength={80} className={styles.input} value={name} onChange={e => setName(e.target.value)} />
          </label>
          <label className={styles.field}>
            <span className={styles.label}>Endereço</span>
            <span className={s.address}>
              <span aria-hidden>{SPACE_HOST}/</span>
              <input required className={styles.input} autoCapitalize="none" spellCheck={false} value={slug} onChange={e => setSlug(toSlug(e.target.value))} />
            </span>
          </label>
          <div className={s.formActions}>
            <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={busy}>
              {r.plan === "paid" ? "Aprovar como pago" : "Aprovar"}
            </button>
            <button type="button" className={`${styles.button} ${styles.ghost}`} disabled={busy} onClick={() => setRejecting(true)}>Recusar</button>
          </div>
        </form>
      )}
    </li>
  );
}

function AllSpaces({ spaces, busy, run, show, reload }: {
  spaces: WorkspaceOverview[];
  busy: boolean;
  run: Run;
  show: Show;
  reload: () => Promise<void>;
}) {
  const [changingId, setChangingId] = useState("");
  const changing = spaces.find(w => w.id === changingId);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = q ? spaces.filter(w => `${w.name} ${w.id} ${w.ownerEmail ?? ""}`.toLowerCase().includes(q)) : spaces;
  const paid = spaces.filter(w => w.plan === "paid").length;
  const number = (n: number | null) => (n === null ? "—" : n.toLocaleString("pt-BR"));
  return (
    <Section
      title="Todos os espaços"
      lead={`${spaces.length} ${spaces.length === 1 ? "espaço" : "espaços"}, ${paid} ${paid === 1 ? "pago" : "pagos"}. Você vê os números, não o conteúdo de cada um.`}
    >
      {spaces.length > 6 ? (
        <input type="search" className={styles.input} aria-label="Buscar espaço" placeholder="Buscar por nome, endereço ou e-mail" value={query} onChange={e => setQuery(e.target.value)} />
      ) : null}
      <div className={s.tableWrap} tabIndex={0} role="region" aria-label="Tabela de espaços">
        <table className={s.table}>
          <thead>
            <tr>
              <th scope="col">Espaço</th>
              <th scope="col">Responsável</th>
              <th scope="col">Plano</th>
              <th scope="col" data-number>Posts</th>
              <th scope="col" data-number>Páginas no ar</th>
              <th scope="col" data-number>Pessoas</th>
              <th scope="col">Atividade</th>
            </tr>
          </thead>
          <tbody>
            {shown.map(w => (
              <tr key={w.id}>
                <th scope="row">{w.name}<span>{spaceAddress(w.id)}</span></th>
                <td>
                  <span className={s.owner}>
                    {w.ownerEmail ?? "—"}
                    <button
                      type="button"
                      className={`${styles.button} ${styles.ghost} ${styles.small}`}
                      aria-label={`${w.ownerEmail ? "Trocar" : "Definir"} o responsável por ${w.name}`}
                      disabled={busy}
                      onClick={() => setChangingId(w.id)}
                    >
                      {w.ownerEmail ? "Trocar" : "Definir"}
                    </button>
                  </span>
                </td>
                <td><PlanTag plan={w.plan} /></td>
                <td data-number>{number(w.stats.posts)}</td>
                <td data-number>{number(w.stats.publishedPages)}</td>
                <td data-number>{number(w.stats.members)}</td>
                <td>{lastEditText(w.stats.lastEdit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {q && !shown.length ? <p className={s.lead}>Nenhum espaço com “{query.trim()}”.</p> : null}
      {changing ? (
        <ChangeOwner key={changing.id} space={changing} busy={busy} run={run} show={show} reload={reload} onClose={() => setChangingId("")} />
      ) : null}
    </Section>
  );
}

function ChangeOwner({ space, busy, run, show, reload, onClose }: {
  space: WorkspaceOverview;
  busy: boolean;
  run: Run;
  show: Show;
  reload: () => Promise<void>;
  onClose: () => void;
}) {
  const [email, setEmail] = useState("");

  async function change(event: FormEvent) {
    event.preventDefault();
    await run(async () => {
      const done = await post<{ workspace: Workspace; email: string }>({ action: "change_owner", workspaceId: space.id, email });
      show(`${done.workspace.name} agora é de ${done.email}. Ninguém é avisado, então avise a pessoa.`);
      onClose();
      await reload();
    });
  }

  return (
    <form className={s.request} onSubmit={change}>
      <div>
        <strong>{space.ownerEmail ? "Trocar" : "Definir"} o responsável por {space.name}</strong>
        <p className={s.lead}>
          Use o e-mail com que a pessoa entra no painel. {space.ownerEmail ? `${space.ownerEmail} deixa de ver o espaço. ` : ""}
          {space.id === "default" ? "Você também sai dele, se já tiver outro espaço seu. " : ""}Posts, site e fotos continuam lá.
        </p>
      </div>
      <div className={s.inline}>
        <input type="email" required autoFocus className={styles.input} aria-label="E-mail do novo responsável" placeholder="E-mail do novo responsável" value={email} onChange={e => setEmail(e.target.value)} />
        <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={busy}>Salvar responsável</button>
        <button type="button" className={`${styles.button} ${styles.ghost}`} onClick={onClose}>Cancelar</button>
      </div>
    </form>
  );
}

function CreateSpace({ busy, run, show, reload }: { busy: boolean; run: Run; show: Show; reload: () => Promise<void> }) {
  const [name, setName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");

  async function create(event: FormEvent) {
    event.preventDefault();
    const data = await run(() => post<{ workspace: Workspace }>({ action: "create", name, ...(ownerEmail ? { ownerEmail } : {}) }));
    if (!data) return;
    setName("");
    setOwnerEmail("");
    show(`${data.workspace.name} criado em ${spaceAddress(data.workspace.id)}.`);
    await reload();
  }

  return (
    <Section title="Criar sem pedido" lead="Já nasce aprovado e vazio. Use o e-mail com que a pessoa entra no painel, ou deixe em branco para ser você o dono. Ninguém é avisado.">
      <form className={s.inline} onSubmit={create}>
        <input required maxLength={80} className={styles.input} aria-label="Nome do espaço" placeholder="Nome do espaço" value={name} onChange={e => setName(e.target.value)} />
        <input type="email" className={styles.input} aria-label="E-mail do dono" placeholder="E-mail do dono" value={ownerEmail} onChange={e => setOwnerEmail(e.target.value)} />
        <button type="submit" className={styles.button} disabled={busy}>Criar espaço</button>
      </form>
    </Section>
  );
}
