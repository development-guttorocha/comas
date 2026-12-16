"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { plainSiteText, publicPathForPage, type SitePage, type SitePageTemplate } from "@/lib/site/model";
import { publicSiteUrl } from "@/lib/workspaces/sitePath";
import { auditSitePageWhatsApp } from "@/lib/site/whatsapp";
import { findSiteTemplate, SITE_ARCHETYPE_TEMPLATES, SITE_TEMPLATES, type SiteTemplate } from "@/lib/site/templates";
import type { SocialTheme } from "@/lib/social/types";
import AdminShell from "../AdminShell";
import { api, Toast, useToast } from "../client";
import { CloseIcon, ExternalIcon, PlusIcon, TrashIcon } from "../icons";
import Skeleton from "../Skeleton";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";

/** Pages made before the catalogue by niche keep the name of their old template. */
const LEGACY_TEMPLATE_LABELS: Record<SitePageTemplate, string> = {
  landing: "Página institucional",
  course: "Turma / Curso",
  links: "Links da bio",
};

/** A small drawing of each template in its own colours: the order of the blocks, not a screenshot. */
function TemplateThumb({ template }: { template: SiteTemplate }) {
  const { background, surface, primary, accent, accentSoft, muted } = template.theme.palette;
  const line = { backgroundColor: muted, opacity: 0.35 };
  const hero = template.blocks.find(block => block.type === "hero");
  const photos = template.blocks.some(block => block.type === "gallery");
  const isLinks = template.layoutMode === "links";
  const isCinema = hero?.type === "hero" && hero.variant === "cinema";
  const isArch = hero?.type === "hero" && hero.variant === "split_warm";
  const isSplitCard = hero?.type === "hero" && hero.variant === "split_card";
  return (
    <span
      aria-hidden="true"
      className="grid h-24 w-[72px] shrink-0 content-start gap-1.5 overflow-hidden rounded-lg border border-comas-border p-2"
      style={{ backgroundColor: background }}
    >
      {isLinks ? (
        <>
          <span className="mx-auto size-4 rounded-full" style={{ backgroundColor: accent }} />
          <span className="mx-auto h-1 w-9 rounded-full" style={{ backgroundColor: primary }} />
          {[accentSoft, surface, surface].map((color, index) => (
            <span key={index} className="h-3 rounded" style={{ backgroundColor: color }} />
          ))}
        </>
      ) : isCinema ? (
        <>
          <span className="grid h-10 content-end gap-1 rounded-sm p-1.5" style={{ backgroundColor: primary }}>
            <span className="h-1.5 w-8 rounded-full" style={{ backgroundColor: surface }} />
            <span className="h-1 w-10 rounded-full" style={{ backgroundColor: accentSoft }} />
          </span>
          <span className="grid grid-cols-3 gap-1">
            <span className="h-4 rounded-sm" style={{ backgroundColor: accentSoft }} />
            <span className="h-4 rounded-sm" style={{ backgroundColor: accentSoft }} />
            <span className="h-4 rounded-sm" style={{ backgroundColor: accentSoft }} />
          </span>
          <span className="h-3 rounded-sm" style={{ backgroundColor: accent }} />
        </>
      ) : (
        <>
          <span className="grid grid-cols-[1fr_22px] gap-1.5">
            <span className="grid content-center gap-1">
              <span className="h-1.5 rounded-full" style={{ backgroundColor: primary }} />
              <span className="h-1 w-4/5 rounded-full" style={line} />
              <span className="h-1.5 w-3 rounded-sm" style={{ backgroundColor: accent }} />
            </span>
            <span
              className={isArch ? "relative h-7 rounded-t-full rounded-b-sm" : "relative h-7 rounded"}
              style={{ backgroundColor: accentSoft }}
            >
              {isSplitCard ? (
                <span className="absolute right-0.5 bottom-0.5 left-0.5 h-2 rounded-xs" style={{ backgroundColor: surface }} />
              ) : null}
            </span>
          </span>
          {photos ? (
            <span className="grid grid-cols-[2fr_1fr] gap-1">
              <span className="h-5 rounded-sm" style={{ backgroundColor: accentSoft }} />
              <span className="h-5 rounded-sm" style={{ backgroundColor: accentSoft }} />
            </span>
          ) : (
            <span className="grid gap-1">
              <span className="h-1 rounded-full" style={line} />
              <span className="h-1 rounded-full" style={line} />
              <span className="h-1 w-3/4 rounded-full" style={line} />
            </span>
          )}
          <span className="h-4 rounded-sm" style={{ backgroundColor: template.niche === "health" ? accentSoft : accent }} />
        </>
      )}
    </span>
  );
}

type SiteRecordListItem = {
  slug: string;
  templateId?: string;
  publishedDoc?: unknown | null;
  hasUnpublishedChanges?: boolean;
};

export default function AdminSiteList({ publicBase }: { publicBase?: string }) {
  const router = useRouter();
  const [pages, setPages] = useState<SitePage[] | null>(null);
  const [recordsBySlug, setRecordsBySlug] = useState<Map<string, SiteRecordListItem>>(new Map());
  const [theme, setTheme] = useState<SocialTheme | null>(null);
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newTemplate, setNewTemplate] = useState(
    SITE_ARCHETYPE_TEMPLATES[0]?.id ?? SITE_TEMPLATES[0]!.id,
  );
  const [creating, setCreating] = useState(false);
  const { toast, show, clear } = useToast();

  async function load() {
    setError("");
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
      setError(err instanceof Error ? err.message : "Não foi possível carregar as páginas.");
      setPages([]);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) {
      show("Informe um nome para a página.");
      return;
    }
    const template = findSiteTemplate(newTemplate);
    if (!template) return;
    setCreating(true);
    try {
      const data = await api<{ page: SitePage }>("/api/social/site", {
        method: "POST",
        body: {
          action: "create",
          name: newName.trim(),
          slug: newSlug.trim() || undefined,
          template: template.legacyTemplate,
          templateId: template.id,
        },
      });
      setCreateOpen(false);
      router.push(`/admin/site/${encodeURIComponent(data.page.slug)}`);
    } catch (err) {
      show(err);
      setCreating(false);
    }
  }

  async function handleDelete(page: SitePage) {
    if (page.slug === "home") return;
    if (!window.confirm(`Excluir permanentemente a página "${page.name}" (${publicPathForPage(page.slug, publicBase)})?`)) return;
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

  return (
    <AdminShell
      crumbs={[{ label: "Site" }]}
      actions={
        <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
          <PlusIcon />
          Nova página
        </Button>
      }
    >
      <div className="mx-auto grid w-full max-w-5xl gap-5 pb-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="grid gap-1">
            <h1 className="m-0 text-2xl font-bold tracking-tight text-comas-ink">Site & Páginas</h1>
            <p className="m-0 text-sm text-comas-ink-muted">
              Edite a página principal (<code className="rounded bg-comas-surface-muted px-1.5 py-0.5 text-xs">/</code>) e crie páginas extras para um serviço, um curso ou os links da bio (<code className="rounded bg-comas-surface-muted px-1.5 py-0.5 text-xs">/p/slug</code>).
            </p>
          </div>
        </div>

        {error ? (
          <Card className="flex flex-wrap items-center justify-between gap-3 border-comas-danger/30 bg-comas-danger-soft p-4">
            <span className="text-sm font-medium text-comas-danger">{error}</span>
            <Button variant="secondary" size="sm" onClick={() => void load()}>
              Tentar novamente
            </Button>
          </Card>
        ) : null}

        {pages && pages.some(p => auditSitePageWhatsApp(p, theme?.whatsappNumber).hasIssues) ? (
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

        {pages === null ? (
          <Skeleton kind="text" label="Carregando páginas do site" />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {pages.map(page => {
              const path = publicPathForPage(page.slug, publicBase);
              const rec = recordsBySlug.get(page.slug);
              const isPublished = rec ? Boolean(rec.publishedDoc) : page.published;
              const hasPendingChanges = Boolean(isPublished && rec?.hasUnpublishedChanges);
              // Always through preview when publicBase is absent so the signed-in workspace renders on any domain.
              const previewPath = `${path}?preview=1`;
              const livePath = publicBase ? path : previewPath;
              const waAudit = auditSitePageWhatsApp(page, theme?.whatsappNumber);
              return (
                <Card key={page.slug} className="flex flex-col justify-between gap-4 p-4 transition-shadow hover:shadow-comas-card">
                  <div className="grid gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={isPublished ? "good" : "warn"}>
                          {isPublished ? "Publicada" : "Rascunho"}
                        </Badge>
                        {hasPendingChanges ? <Badge tone="warn">Alterações pendentes</Badge> : null}
                        <Badge tone="neutral">{findSiteTemplate(rec?.templateId)?.label ?? LEGACY_TEMPLATE_LABELS[page.template]}</Badge>
                        {waAudit.hasIssues ? <Badge tone="warn">WhatsApp pendente</Badge> : null}
                      </div>
                      <code className="rounded-md bg-comas-surface-muted px-2 py-0.5 text-xs font-medium text-comas-ink-soft">
                        {path}
                      </code>
                    </div>

                    <div className="grid gap-1">
                      <h2 className="m-0 text-base font-bold text-comas-ink">{page.name}</h2>
                      <p className="m-0 line-clamp-2 text-xs leading-relaxed text-comas-ink-muted">
                        {plainSiteText(page.hero.title)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-comas-border pt-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/admin/site/${encodeURIComponent(page.slug)}`}
                        className="inline-flex h-9 items-center justify-center rounded-[10px] bg-comas-ink px-3.5 text-[13px] font-medium text-comas-surface hover:bg-comas-ink/90"
                      >
                        Editar página
                      </Link>
                      {isPublished ? (
                        <a
                          href={livePath}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-comas-border bg-comas-surface px-3 text-[13px] font-medium text-comas-ink hover:bg-comas-surface-hover"
                        >
                          <ExternalIcon />
                          Abrir
                        </a>
                      ) : null}
                      {!isPublished || hasPendingChanges ? (
                        <a
                          href={previewPath}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-comas-border bg-comas-surface px-3 text-[13px] font-medium text-comas-ink hover:bg-comas-surface-hover"
                        >
                          <ExternalIcon />
                          Prévia
                        </a>
                      ) : null}
                      <Button variant="ghost" size="sm" onClick={() => copyPublicUrl(page)}>
                        Copiar link
                      </Button>
                    </div>

                    {page.slug !== "home" ? (
                      <Button
                        variant="danger"
                        size="icon"
                        aria-label={`Excluir ${page.name}`}
                        title="Excluir página"
                        onClick={() => void handleDelete(page)}
                      >
                        <TrashIcon />
                      </Button>
                    ) : null}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {createOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-site-page-title"
          onClick={() => !creating && setCreateOpen(false)}
          className="fixed inset-0 z-50 grid place-items-center bg-comas-ink/45 p-4 backdrop-blur-[5px]"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="max-h-full w-full max-w-[480px] overflow-y-auto rounded-2xl border border-comas-border bg-comas-surface shadow-comas-float"
          >
            <div className="flex items-center justify-between border-b border-comas-border bg-comas-surface-muted px-4 py-3">
              <h2 id="create-site-page-title" className="m-0 text-base font-bold text-comas-ink">
                Criar nova página
              </h2>
              <Button variant="ghost" size="icon" aria-label="Fechar" onClick={() => setCreateOpen(false)}>
                <CloseIcon />
              </Button>
            </div>
            <form onSubmit={handleCreate} className="grid gap-4 p-4">
              <label className="grid gap-1.5">
                <span className="text-xs font-semibold text-comas-ink-soft">Nome da página</span>
                <input
                  required
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  placeholder="Ex.: Meu ateliê"
                  className="h-10 rounded-xl border border-comas-border bg-comas-bg px-3 text-sm text-comas-ink outline-none focus:border-comas-ink focus:bg-comas-surface"
                />
              </label>

              <label className="grid gap-1.5">
                <span className="text-xs font-semibold text-comas-ink-soft">Endereço opcional (/p/...)</span>
                <input
                  value={newSlug}
                  onChange={e => setNewSlug(e.target.value)}
                  placeholder="Ex.: meu-atelie (gerado automaticamente se vazio)"
                  className="h-10 rounded-xl border border-comas-border bg-comas-bg px-3 text-sm text-comas-ink outline-none focus:border-comas-ink focus:bg-comas-surface"
                />
              </label>

              <fieldset className="m-0 grid gap-2 border-0 p-0">
                <legend className="mb-1 text-xs font-semibold text-comas-ink-soft">Arquétipo inicial</legend>
                {[...SITE_ARCHETYPE_TEMPLATES, SITE_TEMPLATES[3]!].map(template => (
                  <label
                    key={template.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-comas-ink ${
                      newTemplate === template.id
                        ? "border-comas-ink bg-comas-surface-muted"
                        : "border-comas-border bg-comas-surface hover:bg-comas-bg"
                    }`}
                  >
                    <TemplateThumb template={template} />
                    <span className="grid min-w-0 flex-1 gap-0.5">
                      <span className="text-xs text-comas-ink-muted">{template.nicheLabel}</span>
                      <strong className="text-sm text-comas-ink">{template.label}</strong>
                      <span className="text-xs leading-relaxed text-comas-ink-muted">{template.description}</span>
                      {template.goodFor?.length ? (
                        <span className="text-[11px] text-comas-ink-muted">
                          Ideal para: {template.goodFor.slice(0, 3).join(", ")}
                        </span>
                      ) : null}
                    </span>
                    <input
                      type="radio"
                      name="template"
                      checked={newTemplate === template.id}
                      onChange={() => setNewTemplate(template.id)}
                      className="accent-comas-ink"
                    />
                  </label>
                ))}
                <details className="rounded-xl border border-comas-border bg-comas-bg p-2.5">
                  <summary className="cursor-pointer text-xs font-semibold text-comas-ink-soft">
                    Modelos clássicos (Onda 1)
                  </summary>
                  <div className="mt-2 grid gap-2">
                    {SITE_TEMPLATES.slice(0, 3).map(template => (
                      <label
                        key={template.id}
                        className={`flex cursor-pointer items-center gap-3 rounded-xl border p-2.5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-comas-ink ${
                          newTemplate === template.id
                            ? "border-comas-ink bg-comas-surface-muted"
                            : "border-comas-border bg-comas-surface hover:bg-comas-bg"
                        }`}
                      >
                        <TemplateThumb template={template} />
                        <span className="grid min-w-0 flex-1 gap-0.5">
                          <span className="text-xs text-comas-ink-muted">{template.nicheLabel}</span>
                          <strong className="text-sm text-comas-ink">{template.label}</strong>
                          <span className="text-xs leading-relaxed text-comas-ink-muted">{template.description}</span>
                        </span>
                        <input
                          type="radio"
                          name="template"
                          checked={newTemplate === template.id}
                          onChange={() => setNewTemplate(template.id)}
                          className="accent-comas-ink"
                        />
                      </label>
                    ))}
                  </div>
                </details>
                <p className="m-0 text-xs text-comas-ink-muted">
                  Nomes, textos e imagens são exemplos. Você troca tudo antes de publicar.
                </p>
              </fieldset>

              <div className="flex justify-end gap-2 border-t border-comas-border pt-3">
                <Button variant="ghost" onClick={() => setCreateOpen(false)} disabled={creating}>
                  Cancelar
                </Button>
                <Button type="submit" variant="primary" disabled={creating}>
                  {creating ? "Criando…" : "Criar e editar"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <Toast toast={toast} onClose={clear} />
    </AdminShell>
  );
}
