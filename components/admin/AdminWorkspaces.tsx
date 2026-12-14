"use client";

import { useState, type FormEvent } from "react";
import type { Workspace, WorkspaceRole } from "@/lib/workspaces/workspaces";
import AdminShell from "./AdminShell";
import { api, Toast, useToast } from "./client";
import { CheckIcon, PlusIcon, TrashIcon } from "./icons";
import styles from "./admin.module.css";
import { publicSiteUrl, workspaceSiteBase } from "@/lib/workspaces/sitePath";

export type WorkspaceMember = { email: string; role: WorkspaceRole; source: "env" | "database" };

const ROLE_LABEL: Record<WorkspaceRole, string> = { owner: "Dono", editor: "Editor" };

const box = {
  padding: "20px 22px",
  borderRadius: 16,
  border: "1px solid var(--line)",
  background: "var(--surface)",
  display: "grid",
  gap: 14,
} as const;

const row = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "10px 16px" } as const;

/** Lists the person's workspaces, lets them switch, and lets owners manage members and platform admins create workspaces. */
export default function AdminWorkspaces({
  active,
  role,
  workspaces,
  platformAdmin,
  initialMembers,
  initialDomains,
  currentUserEmail,
}: {
  active: Workspace;
  role: WorkspaceRole;
  workspaces: Workspace[];
  platformAdmin: boolean;
  initialMembers: WorkspaceMember[] | null;
  initialDomains: string[] | null;
  currentUserEmail: string;
}) {
  const [members, setMembers] = useState(initialMembers);
  const [domains, setDomains] = useState(initialDomains);
  const [newDomain, setNewDomain] = useState("");
  const [busy, setBusy] = useState(false);
  const [newMember, setNewMember] = useState({ email: "", role: "editor" as WorkspaceRole });
  const [newSpace, setNewSpace] = useState({ name: "", ownerEmail: "" });
  const { toast, show, clear } = useToast();

  async function run<T>(task: () => Promise<T>): Promise<T | undefined> {
    if (busy) return undefined;
    setBusy(true);
    clear();
    try {
      return await task();
    } catch (error) {
      show(error);
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  const switchTo = (workspaceId: string) =>
    run(async () => {
      await api("/api/workspaces", { method: "POST", body: { action: "switch", workspaceId } });
      // A full load so every page and cache starts over in the new workspace.
      window.location.assign("/admin/inicio");
    });

  async function addMember(event: FormEvent) {
    event.preventDefault();
    const data = await run(() =>
      api<{ members: WorkspaceMember[] }>("/api/workspaces", {
        method: "POST",
        body: { action: "add_member", email: newMember.email, role: newMember.role },
      }),
    );
    if (!data) return;
    setMembers(data.members);
    setNewMember({ email: "", role: "editor" });
    show("Pronto. A pessoa entra em /admin com o próprio e-mail e o código que chega na hora.");
  }

  async function removeMember(email: string) {
    const data = await run(() =>
      api<{ members: WorkspaceMember[] }>("/api/workspaces", { method: "POST", body: { action: "remove_member", email } }),
    );
    if (!data) return;
    setMembers(data.members);
    show(`${email} saiu do espaço.`);
  }

  async function addDomain(event: FormEvent) {
    event.preventDefault();
    const data = await run(() =>
      api<{ domains: string[] }>("/api/workspaces", { method: "POST", body: { action: "add_domain", host: newDomain } }),
    );
    if (!data) return;
    setDomains(data.domains);
    setNewDomain("");
    show("Domínio ligado. Falta adicioná-lo ao projeto na Vercel e apontar o DNS.");
  }

  async function removeDomain(host: string) {
    const data = await run(() =>
      api<{ domains: string[] }>("/api/workspaces", { method: "POST", body: { action: "remove_domain", host } }),
    );
    if (!data) return;
    setDomains(data.domains);
    show(`${host} voltou a mostrar o site principal.`);
  }

  async function createSpace(event: FormEvent) {
    event.preventDefault();
    const data = await run(() =>
      api<{ workspace: Workspace }>("/api/workspaces", {
        method: "POST",
        body: { action: "create", name: newSpace.name, ownerEmail: newSpace.ownerEmail || currentUserEmail },
      }),
    );
    if (!data) return;
    setNewSpace({ name: "", ownerEmail: "" });
    show(`Espaço "${data.workspace.name}" criado.`);
    // The new workspace shows up in the list after the session reloads its memberships.
    window.setTimeout(() => window.location.reload(), 1200);
  }

  const me = currentUserEmail.toLowerCase();

  return (
    <AdminShell crumbs={[{ label: "Espaços" }]}>
      <div className={styles.sheet}>
        <div className={styles.page} style={{ display: "grid", gap: 18 }}>
          <div>
            <h1 className={styles.title}>Espaços</h1>
            <p className={styles.subtitle}>
              Cada espaço tem os próprios posts, site, mídia, chaves e integrações. Você está em <strong>{active.name}</strong> como {ROLE_LABEL[role].toLowerCase()}.
            </p>
          </div>

          <section style={box} aria-label="Seus espaços">
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: "var(--ink)" }}>Seus espaços</h2>
            <div className={styles.rows}>
              {workspaces.map(ws => (
                <div key={ws.id} className={styles.row} style={row}>
                  <span style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <strong style={{ fontSize: 13.5, fontWeight: 600 }}>{ws.name}</strong>
                    <code className={styles.mono}>{ws.id}</code>
                    {ws.id === active.id ? <span className={styles.chip} data-tone="good">Ativo</span> : null}
                  </span>
                  {ws.id !== active.id ? (
                    <button
                      type="button"
                      className={`${styles.button} ${styles.small}`}
                      disabled={busy}
                      onClick={() => void switchTo(ws.id)}
                    >
                      <CheckIcon />Entrar
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          </section>

          {members ? (
            <section style={box} aria-label="Pessoas neste espaço">
              <div>
                <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: "var(--ink)" }}>Pessoas em {active.name}</h2>
                <p className={styles.subtitle} style={{ marginTop: 4 }}>
                  Donos mudam chaves, integrações e membros. Editores criam e publicam conteúdo.
                </p>
              </div>
              <form onSubmit={addMember} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <input
                  type="email"
                  required
                  className={styles.input}
                  style={{ flex: "1 1 240px", width: "auto" }}
                  placeholder="E-mail da pessoa"
                  value={newMember.email}
                  onChange={e => setNewMember(m => ({ ...m, email: e.target.value }))}
                />
                <select
                  className={styles.input}
                  style={{ flex: "0 0 140px", width: 140 }}
                  value={newMember.role}
                  onChange={e => setNewMember(m => ({ ...m, role: e.target.value as WorkspaceRole }))}
                  aria-label="Papel"
                >
                  <option value="editor">Editor</option>
                  <option value="owner">Dono</option>
                </select>
                <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={busy}>
                  <PlusIcon />Adicionar
                </button>
              </form>
              <div className={styles.rows}>
                {members.map(member => (
                  <div key={member.email} className={styles.row} style={row}>
                    <span style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <strong style={{ fontSize: 13.5, fontWeight: 600 }}>{member.email}</strong>
                      {member.email === me ? <span className={styles.chip} data-tone="good">Você</span> : null}
                      <span className={styles.chip}>{ROLE_LABEL[member.role]}</span>
                      {member.source === "env" ? <span className={styles.chip}>Definido no servidor</span> : null}
                    </span>
                    {member.source === "database" && member.email !== me ? (
                      <button
                        type="button"
                        className={`${styles.button} ${styles.ghost} ${styles.small}`}
                        disabled={busy}
                        onClick={() => void removeMember(member.email)}
                      >
                        <TrashIcon />Remover
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {domains ? (
            <section style={box} aria-label="Domínio do site">
              <div>
                <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: "var(--ink)" }}>Domínio do site</h2>
                <p className={styles.subtitle} style={{ marginTop: 4 }}>
                  Quem abrir estes endereços vê o site publicado de {active.name}. O domínio também precisa estar no projeto da Vercel, com o DNS apontado para ela.
                </p>
                <p className={styles.subtitle} style={{ marginTop: 4 }}>
                  Sem domínio, o site fica em{" "}
                  <a href={publicSiteUrl(workspaceSiteBase(active.id))} target="_blank" rel="noreferrer">
                    <code>{publicSiteUrl(workspaceSiteBase(active.id))}</code>
                  </a>.
                </p>
              </div>
              <form onSubmit={addDomain} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <input
                  required
                  className={styles.input}
                  style={{ flex: "1 1 240px", width: "auto" }}
                  placeholder="meusite.com.br"
                  value={newDomain}
                  onChange={e => setNewDomain(e.target.value)}
                />
                <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={busy}>
                  <PlusIcon />Ligar domínio
                </button>
              </form>
              {domains.length ? (
                <div className={styles.rows}>
                  {domains.map(host => (
                    <div key={host} className={styles.row} style={row}>
                      <a href={`https://${host}`} target="_blank" rel="noreferrer" style={{ fontSize: 13.5, fontWeight: 600 }}>{host}</a>
                      <button
                        type="button"
                        className={`${styles.button} ${styles.ghost} ${styles.small}`}
                        disabled={busy}
                        onClick={() => void removeDomain(host)}
                      >
                        <TrashIcon />Remover
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className={styles.hint} style={{ margin: 0 }}>
                  Nenhum domínio ligado. {active.id === "default" ? "O site principal continua na raiz do izibizi e em /texto-em-ciclo." : `O site deste espaço aparece em ${publicSiteUrl(workspaceSiteBase(active.id))}.`}
                </p>
              )}
            </section>
          ) : null}

          {platformAdmin ? (
            <section style={box} aria-label="Novo espaço">
              <div>
                <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: "var(--ink)" }}>Novo espaço</h2>
                <p className={styles.subtitle} style={{ marginTop: 4 }}>
                  O espaço começa vazio, sem as chaves de IA deste deploy. Quem for dono cadastra as próprias em Conexões.
                </p>
              </div>
              <form onSubmit={createSpace} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <input
                  required
                  className={styles.input}
                  style={{ flex: "1 1 200px", width: "auto" }}
                  placeholder="Nome (ex.: Estúdio da Ana)"
                  value={newSpace.name}
                  onChange={e => setNewSpace(s => ({ ...s, name: e.target.value }))}
                />
                <input
                  type="email"
                  className={styles.input}
                  style={{ flex: "1 1 220px", width: "auto" }}
                  placeholder={`Dono (padrão: ${currentUserEmail})`}
                  value={newSpace.ownerEmail}
                  onChange={e => setNewSpace(s => ({ ...s, ownerEmail: e.target.value }))}
                />
                <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={busy}>
                  <PlusIcon />Criar espaço
                </button>
              </form>
            </section>
          ) : null}
        </div>
      </div>
      <Toast toast={toast} onClose={clear} />
    </AdminShell>
  );
}
