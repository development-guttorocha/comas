"use client";

import { useState, type FormEvent } from "react";
import { publicSiteUrl, workspaceSiteBase } from "@/lib/workspaces/sitePath";
import type { Workspace, WorkspaceRole } from "@/lib/workspaces/workspaces";
import styles from "../admin.module.css";
import { api } from "../client";
import { TrashIcon } from "../icons";
import { ROLE_LABEL, Section, spaceAddress, type Run, type Show } from "./shared";
import s from "./spaces.module.css";

export type WorkspaceMember = { email: string; role: WorkspaceRole; source: "env" | "database" };

const post = <T,>(body: Record<string, unknown>) => api<T>("/api/workspaces", { method: "POST", body });

/** Name, people and domain of the space the owner is in. */
export default function SpaceSettings({
  active,
  initialMembers,
  initialDomains,
  currentUserEmail,
  busy,
  run,
  show,
}: {
  active: Workspace;
  initialMembers: WorkspaceMember[];
  initialDomains: string[];
  currentUserEmail: string;
  busy: boolean;
  run: Run;
  show: Show;
}) {
  const [name, setName] = useState(active.name);
  const [members, setMembers] = useState(initialMembers);
  const [domains, setDomains] = useState(initialDomains);
  const [newDomain, setNewDomain] = useState("");
  const [newMember, setNewMember] = useState({ email: "", role: "editor" as WorkspaceRole });
  const me = currentUserEmail.toLowerCase();
  const siteUrl = publicSiteUrl(workspaceSiteBase(active.id));

  async function rename(event: FormEvent) {
    event.preventDefault();
    // The name is on the menu and on every page, so load them again.
    if (await run(() => post({ action: "rename", name }))) window.location.reload();
  }

  async function addMember(event: FormEvent) {
    event.preventDefault();
    const data = await run(() => post<{ members: WorkspaceMember[] }>({ action: "add_member", ...newMember }));
    if (!data) return;
    setMembers(data.members);
    setNewMember({ email: "", role: "editor" });
    show("Pronto. Avise a pessoa: ela entra com o próprio e-mail e o código que chega na hora.");
  }

  async function removeMember(email: string) {
    const data = await run(() => post<{ members: WorkspaceMember[] }>({ action: "remove_member", email }));
    if (!data) return;
    setMembers(data.members);
    show(`${email} saiu do espaço.`);
  }

  async function addDomain(event: FormEvent) {
    event.preventDefault();
    const data = await run(() => post<{ domains: string[] }>({ action: "add_domain", host: newDomain }));
    if (!data) return;
    setDomains(data.domains);
    setNewDomain("");
    show("Domínio ligado. Falta adicioná-lo ao projeto na Vercel e apontar o DNS.");
  }

  async function removeDomain(host: string) {
    const data = await run(() => post<{ domains: string[] }>({ action: "remove_domain", host }));
    if (!data) return;
    setDomains(data.domains);
    show(`${host} não mostra mais este site.`);
  }

  return (
    <>
      {active.id !== "default" ? (
        <Section title="Nome" lead="Aparece no menu para todo mundo do espaço. O endereço do espaço não muda.">
          <form className={s.inline} onSubmit={rename}>
            <input required maxLength={80} className={styles.input} aria-label="Nome do espaço" value={name} onChange={e => setName(e.target.value)} />
            <button type="submit" className={styles.button} disabled={busy || !name.trim() || name.trim() === active.name}>Salvar nome</button>
          </form>
        </Section>
      ) : null}

      <Section title={`Pessoas em ${active.name}`} lead="Donos mudam chaves, integrações, pessoas e domínio. Editores criam e publicam conteúdo.">
        <ul className={s.list}>
          {members.map(member => (
            <li key={member.email}>
              <div>
                <strong>{member.email}{member.email === me ? " (você)" : ""}</strong>
                <span>{ROLE_LABEL[member.role]}{member.source === "env" ? " · acesso definido no servidor" : ""}</span>
              </div>
              {member.source === "database" && member.email !== me ? (
                <button
                  type="button"
                  className={`${styles.button} ${styles.ghost} ${styles.small} ${styles.danger}`}
                  aria-label={`Remover ${member.email}`}
                  disabled={busy}
                  onClick={() => void removeMember(member.email)}
                >
                  <TrashIcon />Remover
                </button>
              ) : null}
            </li>
          ))}
        </ul>
        <form className={s.inline} onSubmit={addMember}>
          <input
            type="email"
            required
            className={styles.input}
            aria-label="E-mail da pessoa"
            placeholder="E-mail da pessoa"
            value={newMember.email}
            onChange={e => setNewMember(m => ({ ...m, email: e.target.value }))}
          />
          <select
            className={styles.input}
            data-narrow
            aria-label="Papel"
            value={newMember.role}
            onChange={e => setNewMember(m => ({ ...m, role: e.target.value as WorkspaceRole }))}
          >
            <option value="editor">Editor</option>
            <option value="owner">Dono</option>
          </select>
          <button type="submit" className={styles.button} disabled={busy}>Adicionar pessoa</button>
        </form>
      </Section>

      <Section
        title="Domínio do site"
        lead={<>O site fica em <a href={siteUrl} target="_blank" rel="noreferrer">{spaceAddress(active.id)}</a>. Para usar um domínio seu, ligue aqui, adicione ao projeto na Vercel e aponte o DNS.</>}
      >
        {domains.length ? (
          <ul className={s.list}>
            {domains.map(host => (
              <li key={host}>
                <div><strong><a href={`https://${host}`} target="_blank" rel="noreferrer">{host}</a></strong></div>
                <button
                  type="button"
                  className={`${styles.button} ${styles.ghost} ${styles.small} ${styles.danger}`}
                  aria-label={`Remover ${host}`}
                  disabled={busy}
                  onClick={() => void removeDomain(host)}
                >
                  <TrashIcon />Remover
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <form className={s.inline} onSubmit={addDomain}>
          <input required className={styles.input} aria-label="Domínio" placeholder="meusite.com.br" value={newDomain} onChange={e => setNewDomain(e.target.value)} />
          <button type="submit" className={styles.button} disabled={busy}>Ligar domínio</button>
        </form>
      </Section>
    </>
  );
}
