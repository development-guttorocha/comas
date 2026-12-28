"use client";

import type { ReactNode } from "react";
import type { WorkspaceOverview } from "@/lib/workspaces/overview";
import { workspacePath } from "@/lib/workspaces/sitePath";
import type { WorkspacePlan, WorkspaceRole } from "@/lib/workspaces/workspaces";
import { SPACE_HOST } from "@/lib/landing/spaceRequest";
import { relativeTime } from "../client";
import s from "./spaces.module.css";

export const ROLE_LABEL: Record<WorkspaceRole, string> = { owner: "Dono", editor: "Editor" };

/** Runs one request at a time; shows its error and returns undefined when it fails. */
export type Run = <T>(task: () => Promise<T>) => Promise<T | undefined>;
export type Show = (value: unknown, tone?: "good" | "bad") => void;

export const spaceAddress = (id: string) => `${SPACE_HOST}/${workspacePath(id)}`;

export function PlanTag({ plan }: { plan: WorkspacePlan }) {
  return <span className={s.tag} data-plan={plan}>{plan === "paid" ? "Pago" : "Gratuito"}</span>;
}

export function Section({ title, lead, children }: { title: string; lead?: ReactNode; children: ReactNode }) {
  return (
    <section className={s.section} aria-label={title}>
      <div>
        <h2 className={s.sectionTitle}>{title}</h2>
        {lead ? <p className={s.lead}>{lead}</p> : null}
      </div>
      {children}
    </section>
  );
}

const count = (n: number | null) => (n === null ? "—" : n.toLocaleString("pt-BR"));

export function Stats({ stats }: { stats: WorkspaceOverview["stats"] }) {
  const items = [
    ["Posts", stats.posts],
    ["Documentos", stats.documents],
    ["Páginas no ar", stats.publishedPages],
    ["Pessoas", stats.members],
  ] as const;
  return (
    <dl className={s.stats}>
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{count(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function lastEditText(lastEdit: string | null) {
  return lastEdit ? `Última edição ${relativeTime(Date.parse(lastEdit))}` : "Nada criado ainda";
}
