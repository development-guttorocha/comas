"use client";

import { useCallback, useEffect, useState } from "react";
import type { WorkspaceRequest } from "@/lib/workspaces/requests";
import type { Workspace, WorkspacePlan } from "@/lib/workspaces/workspaces";
import AdminShell from "../AdminShell";
import styles from "../admin.module.css";
import { api, Toast, useToast } from "../client";
import MySpaces, { type MySpace } from "./MySpaces";
import SpacesAdmin, { type AdminData } from "./SpacesAdmin";
import SpaceSettings, { type WorkspaceMember } from "./SpaceSettings";
import type { Run } from "./shared";
import s from "./spaces.module.css";

export type SpacesTab = "espacos" | "configurar" | "pedidos";

/** Espaços: the person's spaces, the settings of the one they are in, and the approver's queue, one tab each. */
export default function AdminWorkspaces({
  active,
  spaces,
  owner,
  approver,
  nextPlan,
  initialTab,
  initialMembers,
  initialDomains,
  initialRequests,
  currentUserEmail,
}: {
  active: Workspace;
  spaces: MySpace[];
  owner: boolean;
  approver: boolean;
  nextPlan: WorkspacePlan;
  initialTab: SpacesTab;
  initialMembers: WorkspaceMember[];
  initialDomains: string[];
  initialRequests: WorkspaceRequest[];
  currentUserEmail: string;
}) {
  const [tab, setTab] = useState(initialTab);
  const [busy, setBusy] = useState(false);
  const [admin, setAdmin] = useState<AdminData | null>(null);
  const [adminError, setAdminError] = useState("");
  const { toast, show, clear } = useToast();

  const run: Run = async task => {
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
  };

  const loadAdmin = useCallback(async () => {
    try {
      setAdmin(await api<AdminData>("/api/workspaces?view=admin"));
      setAdminError("");
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : "Não foi possível carregar os pedidos.");
    }
  }, []);

  // Loaded even on the other tabs, so the count of waiting requests is always on screen.
  useEffect(() => {
    if (approver) void loadAdmin();
  }, [approver, loadAdmin]);

  function open(next: SpacesTab) {
    setTab(next);
    window.history.replaceState(null, "", next === "espacos" ? "/admin/espacos" : `/admin/espacos?aba=${next}`);
  }

  const tabs: Array<{ id: SpacesTab; label: string; count?: number }> = [
    { id: "espacos", label: "Meus espaços" },
    ...(owner ? [{ id: "configurar" as const, label: "Configurar" }] : []),
    ...(approver ? [{ id: "pedidos" as const, label: "Administração", count: admin?.requests.length }] : []),
  ];

  return (
    <AdminShell crumbs={[{ label: "Espaços" }]}>
      <div className={styles.sheet}>
        <div className={styles.page}>
          <div>
            <h1 className={styles.title}>Espaços</h1>
            <p className={styles.subtitle}>
              Cada espaço é uma marca, com posts, site, fotos e conexões só dela. Você está em <strong>{active.name}</strong>.
            </p>
          </div>

          {tabs.length > 1 ? (
            <nav className={s.tabs} aria-label="Partes de Espaços">
              {tabs.map(t => (
                <button key={t.id} type="button" aria-current={tab === t.id ? "page" : undefined} onClick={() => open(t.id)}>
                  {t.label}
                  {t.count ? <span className={styles.railCount} aria-label={`${t.count} esperando`}>{t.count}</span> : null}
                </button>
              ))}
            </nav>
          ) : null}

          <div className={s.panel}>
            {tab === "configurar" ? (
              <SpaceSettings
                active={active}
                initialMembers={initialMembers}
                initialDomains={initialDomains}
                currentUserEmail={currentUserEmail}
                busy={busy}
                run={run}
                show={show}
              />
            ) : tab === "pedidos" ? (
              admin ? (
                <SpacesAdmin data={admin} busy={busy} run={run} show={show} reload={loadAdmin} />
              ) : adminError ? (
                <div className={s.ask}>
                  <p role="alert">{adminError}</p>
                  <button type="button" className={styles.button} onClick={() => void loadAdmin()}>Tentar de novo</button>
                </div>
              ) : (
                <p className={s.lead} role="status">Carregando pedidos e espaços…</p>
              )
            ) : (
              <MySpaces
                spaces={spaces}
                activeId={active.id}
                nextPlan={nextPlan}
                canAsk={!approver}
                initialRequests={initialRequests}
                busy={busy}
                run={run}
                show={show}
                onConfigure={() => open("configurar")}
              />
            )}
          </div>
        </div>
      </div>
      <Toast toast={toast} onClose={clear} />
    </AdminShell>
  );
}
