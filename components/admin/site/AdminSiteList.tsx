"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { migrateV1PageToV2 } from "@/lib/site/migrate";
import { plainSiteText, publicPathForPage, type SitePage, type SitePageTemplate } from "@/lib/site/model";
import { isPorDentroPilotDocument, resolvePilotContact, buildSitePublishChecklist } from "@/lib/site/publishReadiness";
import { isContactOptedOut } from "@/lib/site/contactOptOut";
import type { SiteDocumentV2, SitePageRecord, SitePilotStartMode } from "@/lib/site/schema";
import { applySiteTemplateToDocument, groupSitePagesByTemplate } from "@/lib/site/switchTemplate";
import { findSiteTemplate, SITE_ARCHETYPE_TEMPLATES, SITE_TEMPLATES, type SiteTemplate } from "@/lib/site/templates";
import { auditSitePageWhatsApp } from "@/lib/site/whatsapp";
import type { SocialTheme } from "@/lib/social/types";
import { publicSiteUrl } from "@/lib/workspaces/sitePath";
import AdminShell from "../AdminShell";
import { api, Toast, useToast } from "../client";
import { CopyIcon, ExternalIcon, MoreIcon, PlusIcon, SearchIcon, TrashIcon } from "../icons";
import Skeleton from "../Skeleton";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import SiteTemplateGalleryModal, { type SiteTemplateGallerySwitchOptions } from "./SiteTemplateGalleryModal";
import SiteTemplateThumb from "./SiteTemplateThumb";

type SiteCreateDraft = { templateId: string; name: string; slug: string };

const SITE_CREATE_DRAFT_KEY = "izibizi:site-create-draft";
const SITE_RELOGIN_HREF = `/admin/login?next=${encodeURIComponent("/admin/site")}`;

function readSiteCreateDraft(): SiteCreateDraft | null {
  try {
    const raw = window.sessionStorage.getItem(SITE_CREATE_DRAFT_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<SiteCreateDraft>;
    if (typeof value.templateId !== "string" || !findSiteTemplate(value.templateId)) return null;
    return {
      templateId: value.templateId,
      name: typeof value.name === "string" ? value.name : "",
      slug: typeof value.slug === "string" ? value.slug : "",
    };
  } catch {
    return null;
  }
}

function saveSiteCreateDraft(draft: SiteCreateDraft) {
  try {
    window.sessionStorage.setItem(SITE_CREATE_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Sem sessionStorage (modo privado restrito): o modal aberto ainda guarda os valores.
  }
}

function clearSiteCreateDraft() {
  try {
    window.sessionStorage.removeItem(SITE_CREATE_DRAFT_KEY);
  } catch {
    // ignore
  }
}

const LEGACY_TEMPLATE_LABELS: Record<SitePageTemplate, string> = {
  landing: "Página institucional",
  course: "Turma / Curso",
  links: "Links da bio",
};

type SiteRecordListItem = Pick<
  SitePageRecord,
  "slug" | "templateId" | "draftDoc" | "publishedDoc" | "draftRevision" | "hasUnpublishedChanges"
>;

type ListPageItem = {
  page: SitePage;
  templateId: string;
  draftDoc: SiteDocumentV2;
  draftRevision?: string;
  isPublished: boolean;
  hasPendingChanges: boolean;
};

type GroupingMode = "grouped" | "flat";
type StatusFilter = "all" | "published" | "draft";

export const SITE_SWAP_UNDO_STORAGE_PREFIX = "izibizi:site:prev-template:";

function generateClientRevision(): string | undefined {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return undefined;
}

function SiteRow({
  item,
  theme,
  publicBase,
  showModelBadge,
  isMenuOpen,
  onToggleMenu,
  onCloseMenu,
  onOpenSwitch,
  onCopyUrl,
  onDelete,
}: {
  item: ListPageItem;
  theme: SocialTheme | null;
  publicBase?: string;
  showModelBadge: boolean;
  isMenuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onOpenSwitch: () => void;
  onCopyUrl: () => void;
  onDelete: () => void;
}) {
  const { page, draftDoc, isPublished, hasPendingChanges } = item;
  const path = publicPathForPage(page.slug, publicBase);
  const previewPath = `${path}?preview=1`;
  const livePath = publicBase ? path : previewPath;
  const openHref = isPublished && !hasPendingChanges ? livePath : previewPath;
  const openLabel = isPublished && !hasPendingChanges ? "Abrir" : "Prévia";
  const isPilot = isPorDentroPilotDocument(draftDoc);
  const pilotContact = isPilot ? resolvePilotContact(draftDoc, theme?.whatsappNumber) : null;
  const waAudit = auditSitePageWhatsApp(page, theme?.whatsappNumber);
  const hasContactBadgeIssue =
    !isContactOptedOut(draftDoc) && (isPilot ? pilotContact?.channel === "none" : waAudit.hasIssues);
  const template = findSiteTemplate(item.templateId);
  const templateLabel = template?.label ?? LEGACY_TEMPLATE_LABELS[page.template];
  const heroTitle = plainSiteText(page.hero.title);
  const hasSampleContent =
    buildSitePublishChecklist(draftDoc, { brandName: theme?.brandName, brandWhatsApp: theme?.whatsappNumber })
      .sampleCount > 0;

  const statusBadge = hasPendingChanges ? (
    <Badge tone="warn">Alterações pendentes</Badge>
  ) : isPublished ? (
    <Badge tone="good">Publicada</Badge>
  ) : (
    <Badge tone="neutral">Rascunho</Badge>
  );

  return (
    <div className="grid grid-cols-[88px_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5 border-b border-comas-border px-3.5 py-3 transition-colors first:rounded-t-2xl last:rounded-b-2xl last:border-b-0 hover:bg-comas-surface-hover md:grid-cols-[112px_minmax(0,1fr)_auto_auto] md:gap-4 md:px-4">
      <div className="w-[88px] overflow-hidden rounded-lg border border-comas-border bg-comas-surface-muted md:w-[112px]">
        <SiteTemplateThumb doc={draftDoc} theme={theme} aspectRatio="16 / 10" />
      </div>

      <div className="grid min-w-0 gap-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            href={`/admin/site/${encodeURIComponent(page.slug)}`}
            className="truncate text-sm font-bold text-comas-ink hover:underline"
          >
            {page.name}
          </Link>
          {page.slug === "home" ? <Badge tone="solid">Principal</Badge> : null}
          {isPilot ? <Badge tone="good">Piloto Por Dentro</Badge> : null}
          {showModelBadge ? <Badge tone="neutral">{templateLabel}</Badge> : null}
          {!template ? (
            <button
              type="button"
              onClick={onOpenSwitch}
              className="rounded-full border border-dashed border-comas-border-strong bg-comas-bg px-2 py-0.5 text-[11px] font-medium text-comas-ink-soft hover:border-comas-ink hover:text-comas-ink"
            >
              Sugestão: Trocar modelo
            </button>
          ) : null}
        </div>

        <div className="flex min-w-0 items-center gap-2 text-xs text-comas-ink-muted">
          <code className="shrink-0 rounded bg-comas-surface-muted px-1.5 py-0.5 font-mono text-[11px] text-comas-ink-soft">
            {path}
          </code>
          {heroTitle ? <span className="truncate">{heroTitle}</span> : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 md:hidden">
          {statusBadge}
          {hasContactBadgeIssue ? (
            <Badge tone="warn">{isPilot ? "Contato pendente" : "WhatsApp pendente"}</Badge>
          ) : null}
        </div>

        {hasSampleContent ? (
          <Link
            href={`/admin/site/${encodeURIComponent(page.slug)}?revisar=exemplos`}
            className="inline-flex min-h-11 w-fit items-center text-xs font-semibold text-comas-ink underline underline-offset-4"
          >
            Revisar exemplos
          </Link>
        ) : null}
      </div>

      <div className="hidden items-center justify-end gap-1.5 md:flex">
        {statusBadge}
        {hasContactBadgeIssue ? (
          <Badge tone="warn">{isPilot ? "Contato pendente" : "WhatsApp pendente"}</Badge>
        ) : null}
      </div>

      <div className="col-span-2 flex flex-wrap items-center gap-1.5 md:col-span-1 md:justify-end">
        <Link
          href={`/admin/site/${encodeURIComponent(page.slug)}`}
          className="inline-flex h-8 min-h-[32px] flex-1 items-center justify-center rounded-lg bg-comas-ink px-3 text-xs font-semibold text-comas-surface! hover:bg-comas-ink/90 md:flex-none"
        >
          Editar
        </Link>

        <Button
          variant="secondary"
          size="sm"
          onClick={onOpenSwitch}
          className="flex-1 md:flex-none"
        >
          Trocar modelo
        </Button>

        <a
          href={openHref}
          target="_blank"
          rel="noreferrer"
          className="hidden h-8 min-h-[32px] items-center gap-1 rounded-lg border border-comas-border bg-comas-surface px-2.5 text-xs font-medium text-comas-ink! hover:bg-comas-surface-hover md:inline-flex"
        >
          <ExternalIcon />
          <span>{openLabel}</span>
        </a>

        <Button
          variant="ghost"
          size="sm"
          onClick={onCopyUrl}
          className="hidden md:inline-flex"
          title="Copiar endereço da página"
        >
          <CopyIcon />
          <span className="hidden lg:inline">Copiar link</span>
        </Button>

        {page.slug !== "home" ? (
          <Button
            variant="danger"
            size="icon"
            aria-label={`Excluir ${page.name}`}
            title="Excluir página"
            onClick={onDelete}
            className="hidden h-8 w-8 min-h-[32px] min-w-[32px] md:inline-flex"
          >
            <TrashIcon />
          </Button>
        ) : null}

        <div className="relative md:hidden" data-site-row-menu="true">
          <Button
            variant="secondary"
            size="sm"
            aria-label={`Mais ações para ${page.name}`}
            aria-expanded={isMenuOpen}
            onClick={onToggleMenu}
          >
            <MoreIcon />
          </Button>
          {isMenuOpen ? (
            <div
              role="menu"
              className="absolute right-0 bottom-full z-30 mb-1.5 grid w-44 gap-1 rounded-xl border border-comas-border bg-comas-surface p-1.5 shadow-comas-float"
            >
              <a
                role="menuitem"
                href={openHref}
                target="_blank"
                rel="noreferrer"
                onClick={onCloseMenu}
                className="flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-comas-ink! hover:bg-comas-surface-hover"
              >
                <ExternalIcon />
                <span>{openLabel}</span>
              </a>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onCloseMenu();
                  onCopyUrl();
                }}
                className="flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-comas-ink! hover:bg-comas-surface-hover"
              >
                <CopyIcon />
                <span>Copiar link</span>
              </button>
              {page.slug !== "home" ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onCloseMenu();
                    onDelete();
                  }}
                  className="flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-comas-danger! hover:bg-comas-danger-soft"
                >
                  <TrashIcon />
                  <span>Excluir</span>
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function AdminSiteList({ publicBase }: { publicBase?: string }) {
  const router = useRouter();
  const [pages, setPages] = useState<SitePage[] | null>(null);
  const [recordsBySlug, setRecordsBySlug] = useState<Map<string, SiteRecordListItem>>(new Map());
  const [theme, setTheme] = useState<SocialTheme | null>(null);
  const [error, setError] = useState("");
  const [errorStatus, setErrorStatus] = useState<number | null>(null);

  const [grouping, setGrouping] = useState<GroupingMode>("grouped");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [openMenuSlug, setOpenMenuSlug] = useState<string | null>(null);

  const [createInitialTemplateId, setCreateInitialTemplateId] = useState<string | null>(null);
  const [createDraft, setCreateDraft] = useState<SiteCreateDraft | null>(null);
  const [createNotice, setCreateNotice] = useState<string | null>(null);
  const [switchTarget, setSwitchTarget] = useState<ListPageItem | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  const { toast, show, clear } = useToast();
  const listWrapRef = useRef<HTMLDivElement>(null);

  async function load() {
    setError("");
    setErrorStatus(null);
    setPages(null);
    try {
      const data = await api<{
        pages: SitePage[];
        records?: SiteRecordListItem[];
        theme?: SocialTheme | null;
      }>("/api/social/site");
      setPages(data.pages ?? []);
      const map = new Map<string, SiteRecordListItem>();
      for (const rec of data.records ?? []) {
        map.set(rec.slug, rec);
      }
      setRecordsBySlug(map);
      setTheme(data.theme ?? null);
    } catch (err) {
      const status = typeof (err as { status?: unknown })?.status === "number"
        ? (err as { status: number }).status
        : null;
      setErrorStatus(status);
      setError(
        status === 401
          ? "Sua sessão expirou. Entre novamente para ver suas páginas."
          : "Não conseguimos carregar suas páginas agora.",
      );
      // Keep pages null: a failed read must never render the empty state.
      setPages(null);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  // Voltou do login depois de a sessão expirar no meio da criação: reabre o
  // modal com o nome e o endereço que a pessoa já tinha digitado.
  useEffect(() => {
    const draft = readSiteCreateDraft();
    if (!draft) return;
    setCreateDraft(draft);
    setCreateInitialTemplateId(draft.templateId);
  }, []);

  function closeCreateModal() {
    if (busyAction) return;
    setCreateInitialTemplateId(null);
    setCreateDraft(null);
    setCreateNotice(null);
    clearSiteCreateDraft();
  }

  useEffect(() => {
    if (!openMenuSlug) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenuSlug(null);
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target?.closest("[data-site-row-menu]")) setOpenMenuSlug(null);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [openMenuSlug]);

  const items = useMemo<ListPageItem[]>(() => {
    if (!pages) return [];
    return pages.map(page => {
      const rec = recordsBySlug.get(page.slug);
      const isPublished = rec ? Boolean(rec.publishedDoc) : page.published;
      const hasPendingChanges = Boolean(isPublished && rec?.hasUnpublishedChanges);
      const draftDoc = rec?.draftDoc ?? migrateV1PageToV2(page);
      const templateId = rec?.templateId ?? draftDoc.templateId ?? page.template;
      return {
        page,
        templateId,
        draftDoc,
        draftRevision: rec?.draftRevision,
        isPublished,
        hasPendingChanges,
      };
    });
  }, [pages, recordsBySlug]);

  const statusCounts = useMemo(() => {
    let published = 0;
    let draft = 0;
    for (const item of items) {
      if (item.isPublished) published += 1;
      else draft += 1;
    }
    return { all: items.length, published, draft };
  }, [items]);

  const groups = useMemo(
    () =>
      groupSitePagesByTemplate(items, {
        status: statusFilter,
        query: searchQuery,
        publicBase,
      }),
    [items, statusFilter, searchQuery, publicBase],
  );

  const flatItems = useMemo(() => {
    if (!items.length) return [];
    const groupedOrder = groups.flatMap(group => group.items);
    if (grouping === "flat") {
      // Preserve API order while keeping search and status filtering consistent.
      const allowedSlugs = new Set(groupedOrder.map(item => item.page.slug));
      return items.filter(item => allowedSlugs.has(item.page.slug));
    }
    return groupedOrder;
  }, [items, groups, grouping]);

  async function handleConfirmCreate(input: {
    template: SiteTemplate;
    name: string;
    slug?: string;
    startMode?: SitePilotStartMode;
  }) {
    setBusyAction(true);
    try {
      const data = await api<{ page: SitePage }>("/api/social/site", {
        method: "POST",
        body: {
          action: "create",
          name: input.name,
          slug: input.slug,
          template: input.template.legacyTemplate,
          templateId: input.template.id,
          ...(input.startMode ? { startMode: input.startMode } : {}),
        },
      });
      clearSiteCreateDraft();
      setCreateNotice(null);
      setCreateInitialTemplateId(null);
      router.push(`/admin/site/${encodeURIComponent(data.page.slug)}`);
    } catch (err) {
      setBusyAction(false);
      if ((err as { status?: unknown })?.status === 401) {
        // Mantém o modal aberto com o que foi digitado e guarda uma cópia para
        // reabrir depois do login. O aviso fica dentro do modal, acima do toast.
        saveSiteCreateDraft({ templateId: input.template.id, name: input.name, slug: input.slug ?? "" });
        setCreateNotice("Sua sessão expirou. O nome e o endereço ficaram guardados: entre de novo e continue daqui.");
        return;
      }
      show(err);
    }
  }

  async function handleConfirmSwitch(
    template: SiteTemplate,
    options: SiteTemplateGallerySwitchOptions,
  ) {
    if (!switchTarget) return;
    setBusyAction(true);
    try {
      const { doc: nextDoc, hiddenExtraCount, hiddenExtraBlockIds, truncatedProjectsCount } = applySiteTemplateToDocument(
        switchTarget.draftDoc,
        template,
        options,
      );
      const nextRevision = generateClientRevision();
      await api("/api/social/site", {
        method: "POST",
        body: {
          action: "save_draft",
          slug: switchTarget.page.slug,
          doc: nextDoc,
          baseRevision: switchTarget.draftRevision,
          nextRevision,
        },
      });
      try {
        sessionStorage.setItem(
          `${SITE_SWAP_UNDO_STORAGE_PREFIX}${switchTarget.page.slug}`,
          JSON.stringify({
            prevDoc: switchTarget.draftDoc,
            templateLabel: template.label,
            hiddenExtraCount,
            hiddenExtraBlockIds,
            truncatedProjectsCount,
            createdAt: Date.now(),
          }),
        );
      } catch {
        /* ignore storage quota */
      }
      const slug = switchTarget.page.slug;
      setBusyAction(false);
      setSwitchTarget(null);
      router.push(`/admin/site/${encodeURIComponent(slug)}`);
    } catch (err) {
      show(err);
      setBusyAction(false);
    }
  }

  async function handleDelete(page: SitePage) {
    if (page.slug === "home") return;
    if (
      !window.confirm(
        `Excluir permanentemente a página "${page.name}" (${publicPathForPage(page.slug, publicBase)})?`,
      )
    ) {
      return;
    }
    try {
      await api(`/api/social/site?slug=${encodeURIComponent(page.slug)}`, { method: "DELETE" });
      setPages(prev => (prev ? prev.filter(p => p.slug !== page.slug) : prev));
      show("Página excluída.", "good");
    } catch (err) {
      show(err);
    }
  }

  function copyPublicUrl(page: SitePage) {
    const path = publicPathForPage(page.slug, publicBase);
    const full = publicSiteUrl(path, typeof window !== "undefined" ? window.location.origin : "");
    navigator.clipboard?.writeText(full).then(
      () => show(`Link copiado: ${full}`, "good"),
      () => show(`Endereço: ${path}`),
    );
  }

  const defaultCreateTemplateId =
    SITE_ARCHETYPE_TEMPLATES[0]?.id ?? SITE_TEMPLATES[0]!.id;

  return (
    <AdminShell
      crumbs={[{ label: "Site" }]}
      actions={
        <Button
          variant="primary"
          size="md"
          onClick={() => setCreateInitialTemplateId(defaultCreateTemplateId)}
        >
          <PlusIcon />
          Nova página
        </Button>
      }
    >
      <div ref={listWrapRef} className="mx-auto grid w-full max-w-5xl gap-5 pb-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="grid gap-1">
            <h1 className="m-0 text-2xl font-bold tracking-tight text-comas-ink">
              Site &amp; Páginas
            </h1>
            <p className="m-0 text-sm text-comas-ink-muted">
              Visualize suas páginas agrupadas por modelo com miniatura real, filtre por status ou troque de estilo sem perder textos.
            </p>
          </div>
        </div>

        {error ? (
          <Card
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 border-comas-danger/30 bg-comas-danger-soft p-6"
          >
            <div className="grid gap-1">
              <strong className="text-sm font-medium text-comas-danger">{error}</strong>
              {errorStatus !== 401 ? (
                <span className="text-xs text-comas-danger/80">
                  Verifique sua conexão e tente novamente.
                </span>
              ) : null}
            </div>
            {errorStatus === 401 ? (
              <Link
                href={`/admin/login?next=${encodeURIComponent("/admin/site")}`}
                className="inline-flex h-9 items-center rounded-[10px] border border-comas-border bg-comas-surface px-3.5 text-xs font-semibold text-comas-ink hover:bg-comas-surface-hover"
              >
                Entrar novamente
              </Link>
            ) : (
              <Button variant="secondary" size="sm" onClick={() => void load()}>
                Tentar novamente
              </Button>
            )}
          </Card>
        ) : null}

        {pages &&
        pages.some(p => {
          const rec = recordsBySlug.get(p.slug);
          const draft = rec?.draftDoc;
          if (draft && isContactOptedOut(draft)) return false;
          if (draft && isPorDentroPilotDocument(draft)) {
            return resolvePilotContact(draft, theme?.whatsappNumber).channel === "none";
          }
          return auditSitePageWhatsApp(p, theme?.whatsappNumber).hasIssues;
        }) ? (
          <Card className="flex flex-wrap items-center justify-between gap-3 border-amber-300 bg-amber-50 p-4 text-amber-950">
            <div className="grid gap-0.5">
              <strong className="text-sm">WhatsApp pendente em páginas do site</strong>
              <span className="text-xs text-amber-900">
                Botões de WhatsApp sem número ficam ocultos na página pública para evitar links quebrados. Configure o número padrão na Identidade da Marca ou dentro de cada página.
              </span>
            </div>
            <Link
              href="/admin/marca"
              className="inline-flex h-9 items-center rounded-[10px] bg-amber-950 px-3.5 text-xs font-semibold text-white hover:bg-amber-900"
            >
              Configurar WhatsApp na Identidade
            </Link>
          </Card>
        ) : null}

        {pages !== null && pages.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="radiogroup"
                aria-label="Organização da lista"
                className="inline-flex rounded-full border border-comas-border bg-comas-surface p-0.5"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={grouping === "grouped"}
                  onClick={() => setGrouping("grouped")}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    grouping === "grouped"
                      ? "bg-comas-ink text-comas-surface!"
                      : "text-comas-ink-muted hover:text-comas-ink"
                  }`}
                >
                  Por modelo
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={grouping === "flat"}
                  onClick={() => setGrouping("flat")}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    grouping === "flat"
                      ? "bg-comas-ink text-comas-surface!"
                      : "text-comas-ink-muted hover:text-comas-ink"
                  }`}
                >
                  Todas
                </button>
              </div>

              <div
                role="radiogroup"
                aria-label="Filtrar por situação"
                className="inline-flex flex-wrap rounded-full border border-comas-border bg-comas-surface p-0.5"
              >
                {(
                  [
                    ["all", `Todas (${statusCounts.all})`],
                    ["published", `Publicadas (${statusCounts.published})`],
                    ["draft", `Rascunhos (${statusCounts.draft})`],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={statusFilter === value}
                    onClick={() => setStatusFilter(value)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                      statusFilter === value
                        ? "bg-comas-surface-muted text-comas-ink"
                        : "text-comas-ink-muted hover:text-comas-ink"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label className="relative flex w-full items-center sm:w-64">
              <span className="pointer-events-none absolute left-3 text-comas-ink-muted">
                <SearchIcon />
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={event => setSearchQuery(event.target.value)}
                aria-label="Buscar página por nome, título ou caminho"
                placeholder="Buscar página ou /caminho..."
                className="h-9 w-full rounded-full border border-comas-border bg-comas-surface pr-3 pl-9 text-xs text-comas-ink outline-none focus:border-comas-ink"
              />
            </label>
          </div>
        ) : null}

        {error ? null : pages === null ? (
          <Skeleton kind="text" label="Carregando páginas do site" />
        ) : flatItems.length === 0 ? (
          <Card className="grid justify-items-start gap-3 p-6">
            <div className="grid gap-1">
              <strong className="text-sm text-comas-ink">
                {pages.length === 0
                  ? "Nenhuma página criada ainda"
                  : "Nenhuma página encontrada para este filtro"}
              </strong>
              <span className="text-xs text-comas-ink-muted">
                {pages.length === 0
                  ? "Escolha um modelo visual para criar sua primeira página."
                  : "Tente limpar a busca ou trocar o filtro de status."}
              </span>
            </div>
            {pages.length === 0 ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setCreateInitialTemplateId(defaultCreateTemplateId)}
              >
                <PlusIcon />
                Escolher modelo e criar
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setStatusFilter("all");
                  setSearchQuery("");
                }}
              >
                Limpar filtros
              </Button>
            )}
          </Card>
        ) : grouping === "grouped" ? (
          <div className="grid gap-6">
            {groups.map(group => (
              <section key={group.id} className="grid gap-2.5" aria-labelledby={`site-group-${group.id}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h2 id={`site-group-${group.id}`} className="m-0 text-sm font-bold text-comas-ink">
                      {group.label}
                    </h2>
                    <Badge tone="neutral">
                      {group.items.length} {group.items.length === 1 ? "página" : "páginas"}
                    </Badge>
                    <span className="text-xs text-comas-ink-muted">{group.description}</span>
                  </div>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setCreateInitialTemplateId(group.template?.id ?? defaultCreateTemplateId)
                    }
                  >
                    <PlusIcon />
                    {group.template ? "+ Nova com este modelo".replace("+ ", "") : "Nova página"}
                  </Button>
                </div>

                <Card className="overflow-visible">
                  {group.items.map(item => (
                    <SiteRow
                      key={item.page.slug}
                      item={item}
                      theme={theme}
                      publicBase={publicBase}
                      showModelBadge={group.isClassicLegacy}
                      isMenuOpen={openMenuSlug === item.page.slug}
                      onToggleMenu={() =>
                        setOpenMenuSlug(curr => (curr === item.page.slug ? null : item.page.slug))
                      }
                      onCloseMenu={() => setOpenMenuSlug(null)}
                      onOpenSwitch={() => setSwitchTarget(item)}
                      onCopyUrl={() => copyPublicUrl(item.page)}
                      onDelete={() => void handleDelete(item.page)}
                    />
                  ))}
                </Card>
              </section>
            ))}
          </div>
        ) : (
          <Card className="overflow-visible">
            {flatItems.map(item => (
              <SiteRow
                key={item.page.slug}
                item={item}
                theme={theme}
                publicBase={publicBase}
                showModelBadge
                isMenuOpen={openMenuSlug === item.page.slug}
                onToggleMenu={() =>
                  setOpenMenuSlug(curr => (curr === item.page.slug ? null : item.page.slug))
                }
                onCloseMenu={() => setOpenMenuSlug(null)}
                onOpenSwitch={() => setSwitchTarget(item)}
                onCopyUrl={() => copyPublicUrl(item.page)}
                onDelete={() => void handleDelete(item.page)}
              />
            ))}
          </Card>
        )}
      </div>

      <SiteTemplateGalleryModal
        open={createInitialTemplateId !== null}
        mode="create"
        theme={theme}
        initialTemplateId={createInitialTemplateId ?? undefined}
        initialBrandName={createDraft?.name}
        initialSlug={createDraft?.slug}
        notice={
          createNotice
            ? { message: createNotice, actionLabel: "Entrar de novo", actionHref: SITE_RELOGIN_HREF }
            : null
        }
        busy={busyAction}
        onClose={closeCreateModal}
        onConfirmCreate={handleConfirmCreate}
      />

      {switchTarget ? (
        <SiteTemplateGalleryModal
          open
          mode="switch"
          theme={theme}
          currentDoc={switchTarget.draftDoc}
          initialTemplateId={switchTarget.templateId}
          initialBrandName={switchTarget.page.name}
          busy={busyAction}
          onClose={() => !busyAction && setSwitchTarget(null)}
          onConfirmSwitch={handleConfirmSwitch}
        />
      ) : null}

      <Toast toast={toast} onClose={clear} />
    </AdminShell>
  );
}
