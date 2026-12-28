"use client";

import Link from "next/link";
import { useState } from "react";
import { getCachedSpaces } from "../AdminAuthGate";
import { api } from "../client";
import { CheckIcon, DownIcon, GridIcon } from "../icons";
import s from "./spaces.module.css";

export async function switchWorkspace(workspaceId: string) {
  await api("/api/workspaces", { method: "POST", body: { action: "switch", workspaceId } });
  // A full load so every page and cache starts over in the new space.
  window.location.assign("/admin/inicio");
}

export function SpaceInitial({ name }: { name: string }) {
  return <span className={s.initial} aria-hidden>{(name.trim()[0] ?? "?").toUpperCase()}</span>;
}

/** The space everything on screen belongs to, always at the top of the menu, and the way to another one. */
export default function WorkspaceSwitcher({ onNavigate }: { onNavigate?: () => void }) {
  const { workspace, workspaces = [] } = getCachedSpaces();
  const [open, setOpen] = useState(false);
  const [going, setGoing] = useState("");
  const [error, setError] = useState("");
  if (!workspace) return null;

  async function go(id: string) {
    setGoing(id);
    setError("");
    try {
      await switchWorkspace(id);
    } catch (err) {
      setGoing("");
      setError(err instanceof Error ? err.message : "Não foi possível trocar de espaço.");
    }
  }

  return (
    <div className={s.switcher} data-open={open || undefined}>
      <button
        type="button"
        className={s.switcherButton}
        aria-expanded={open}
        aria-label={`Espaço atual: ${workspace.name}. Trocar de espaço`}
        onClick={() => setOpen(v => !v)}
      >
        <SpaceInitial name={workspace.name} />
        <span className={s.switcherName}>{workspace.name}</span>
        <DownIcon />
      </button>
      {open ? (
        <div className={s.switcherList}>
          {workspaces.map(ws => {
            const current = ws.id === workspace.id;
            return (
              <button
                key={ws.id}
                type="button"
                className={s.switcherItem}
                aria-current={current || undefined}
                disabled={current || Boolean(going)}
                onClick={() => void go(ws.id)}
              >
                <span className={s.switcherName}>{going === ws.id ? "Abrindo…" : ws.name}</span>
                {current ? <CheckIcon /> : null}
              </button>
            );
          })}
          <Link
            href="/admin/espacos"
            className={s.switcherItem}
            data-manage
            onNavigate={() => {
              setOpen(false);
              onNavigate?.();
            }}
          >
            <GridIcon />
            <span className={s.switcherName}>Gerenciar espaços</span>
          </Link>
          {error ? <p role="alert" className={s.switcherError}>{error}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
