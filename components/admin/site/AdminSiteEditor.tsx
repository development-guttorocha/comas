"use client";
/* eslint-disable @next/next/no-img-element -- admin image thumbnails. */

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import SitePageView, { type SitePostPreview } from "@/components/site/SitePageView";
import {
  publicPathForPage,
  type SiteFaqItem,
  type SiteOfferItem,
  type SitePage,
  type SitePageTemplate,
  type SiteTestimonialItem,
} from "@/lib/site/model";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import type { SocialTheme } from "@/lib/social/types";
import AdminShell from "../AdminShell";
import { api, Toast, useToast } from "../client";
import {
  CloseIcon,
  DownIcon,
  ExternalIcon,
  ImageIcon,
  PlusIcon,
  SparkIcon,
  TrashIcon,
  UpIcon,
} from "../icons";
import { MediaProvider, useMediaPicker } from "../MediaPicker";
import Skeleton from "../Skeleton";
import { Button } from "../ui/Button";
import { StudioTopBar } from "../ui/StudioShell";
import { useLeaveGuard } from "../useLeaveGuard";

type SectionTab = "hero" | "manifesto" | "offers" | "testimonials" | "faq" | "posts" | "contact";

const TABS: Array<{ id: SectionTab; label: string }> = [
  { id: "hero", label: "Capa" },
  { id: "manifesto", label: "Método" },
  { id: "offers", label: "Cursos / Links" },
  { id: "testimonials", label: "Depoimentos" },
  { id: "faq", label: "FAQ" },
  { id: "posts", label: "Posts" },
  { id: "contact", label: "Contato & SEO" },
];

const inputCls =
  "h-10 w-full rounded-xl border border-comas-border bg-comas-bg px-3 text-sm text-comas-ink outline-none transition-colors focus:border-comas-ink focus:bg-comas-surface";
const textareaCls =
  "w-full rounded-xl border border-comas-border bg-comas-bg p-3 text-sm leading-relaxed text-comas-ink outline-none transition-colors focus:border-comas-ink focus:bg-comas-surface";
const labelCls = "text-xs font-semibold text-comas-ink-soft";

function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const copy = [...list];
  const [moved] = copy.splice(from, 1);
  copy.splice(to, 0, moved!);
  return copy;
}

function SiteEditorInner({
  initialPage,
  theme,
  recentPosts,
}: {
  initialPage: SitePage;
  theme: SocialTheme;
  recentPosts: SitePostPreview[];
}) {
  const pickMedia = useMediaPicker();
  const editVersionRef = useRef(0);
  const saveChainRef = useRef<Promise<boolean>>(Promise.resolve(true));
  const [page, setPage] = useState<SitePage>(initialPage);
  const [savedSnapshot, setSavedSnapshot] = useState<SitePage>(initialPage);
  const [savedRevision, setSavedRevision] = useState(initialPage.updatedAt);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [tab, setTab] = useState<SectionTab>("hero");
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [aiOpen, setAiOpen] = useState(false);
  const [aiBrief, setAiBrief] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const { toast, show, clear } = useToast();

  const updatePage = useCallback((updater: (prev: SitePage) => SitePage) => {
    setPage(prev => updater(prev));
    editVersionRef.current += 1;
    setSaveError("");
    setDirty(true);
  }, []);

  const save = useCallback(
    (override?: SitePage, silent = false): Promise<boolean> => {
      const target = override ?? page;
      const versionAtStart = editVersionRef.current;
      const run = saveChainRef.current.then(async () => {
        setSaving(true);
        setSaveError("");
        try {
          const data = await api<{ page: SitePage }>("/api/social/site", {
            method: "POST",
            body: { action: "save", page: target },
          });
          setSavedSnapshot(data.page);
          setSavedRevision(data.page.updatedAt);
          if (editVersionRef.current === versionAtStart) {
            setPage(data.page);
            setDirty(false);
          }
          if (!silent) show("Página salva!", "good");
          return true;
        } catch (err) {
          const message = err instanceof Error ? err.message : "Erro ao salvar página.";
          setSaveError(message);
          if (!silent) show(err);
          return false;
        } finally {
          setSaving(false);
        }
      });
      saveChainRef.current = run.catch(() => false);
      return run;
    },
    [page, show],
  );

  // Quiet autosave after 1.6s of inactivity
  useEffect(() => {
    if (!dirty || saving || saveError || aiBusy) return;
    const timer = window.setTimeout(() => {
      void save(undefined, true);
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [aiBusy, dirty, save, saveError, saving]);

  const leaveGuard = useLeaveGuard<SitePage>({
    id: `site:${page.slug}`,
    dirty,
    value: page,
    base: savedRevision,
    restore: "offer",
    onRestore: restored => {
      setPage(restored);
      editVersionRef.current += 1;
      setSaveError("");
      setDirty(true);
    },
    onDiscard: () => {
      setPage(savedSnapshot);
      setSaveError("");
      setDirty(false);
    },
    onSave: () => save(),
  });

  async function togglePublish() {
    const next = { ...page, published: !page.published };
    updatePage(() => next);
    const ok = await save(next, true);
    if (ok) {
      show(
        next.published
          ? `Página publicada em ${publicPathForPage(next.slug)}!`
          : "Página voltou para rascunho.",
        "good",
      );
    }
  }

  async function handleGenerateAi(e: React.FormEvent) {
    e.preventDefault();
    setAiBusy(true);
    try {
      const data = await api<{ page: SitePage }>("/api/social/site", {
        method: "POST",
        body: { action: "generate", page, brief: aiBrief },
      });
      updatePage(() => data.page);
      setAiOpen(false);
      show("Rascunho da página gerado com IA! Revise os textos e salve.", "good");
    } catch (err) {
      show(err);
    } finally {
      setAiBusy(false);
    }
  }

  async function chooseImage(current: string | undefined, onSelected: (url: string) => void) {
    const picked = await pickMedia(current);
    if (picked) onSelected(picked);
  }

  const publicPath = publicPathForPage(page.slug);
  const liveHref = page.published ? publicPath : `${publicPath}?preview=1`;

  return (
    <div className="grid h-dvh w-full grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-comas-bg text-comas-ink">
      <StudioTopBar
        backHref="/admin/site"
        backLabel="Site"
        title={page.name}
        onTitleChange={val => updatePage(p => ({ ...p, name: val }))}
        titlePlaceholder="Nome da página"
        saving={saving}
        dirty={dirty}
        saveError={saveError}
        onRetrySave={() => void save()}
        actions={
          <div className="flex items-center gap-1.5">
            <Button variant="secondary" size="sm" onClick={() => setAiOpen(true)}>
              <SparkIcon />
              <span className="hidden sm:inline">Gerar com IA</span>
            </Button>
            <a
              href={liveHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-comas-border bg-comas-surface px-2.5 text-xs font-medium text-comas-ink hover:bg-comas-surface-hover"
            >
              <ExternalIcon />
              <span className="hidden sm:inline">{page.published ? "Abrir" : "Prévia"}</span>
            </a>
            <Button
              variant={page.published ? "secondary" : "primary"}
              size="sm"
              disabled={saving}
              onClick={() => void togglePublish()}
            >
              {page.published ? "Publicada ✓" : "Publicar"}
            </Button>
            <Button variant="pill" size="pill" disabled={saving} onClick={() => void save()}>
              {saving ? "Salvando…" : "Salvar"}
            </Button>
          </div>
        }
      />

      {/* Mobile Edit / Preview Switcher */}
      <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[460px_minmax(0,1fr)] lg:grid-rows-1">
        <div className="flex items-center justify-between gap-2 border-y border-comas-border bg-comas-surface px-3 py-2 lg:hidden">
          <div className="inline-flex rounded-xl border border-comas-border bg-comas-bg p-0.5">
            <button
              type="button"
              onClick={() => setMobileView("edit")}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold ${
                mobileView === "edit" ? "bg-comas-ink text-comas-surface" : "text-comas-ink-soft"
              }`}
            >
              Editar conteúdo
            </button>
            <button
              type="button"
              onClick={() => setMobileView("preview")}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold ${
                mobileView === "preview" ? "bg-comas-ink text-comas-surface" : "text-comas-ink-soft"
              }`}
            >
              Prévia ao vivo
            </button>
          </div>
          <code className="text-xs text-comas-ink-muted">{publicPath}</code>
        </div>

        {/* LEFT COLUMN: Structured Editor */}
        <section
          className={`${
            mobileView === "edit" ? "flex" : "hidden"
          } min-h-0 flex-col border-r border-comas-border bg-comas-surface lg:flex`}
        >
          {/* Section Tabs */}
          <div className="flex gap-1.5 overflow-x-auto border-b border-comas-border bg-comas-surface px-3 py-2.5 [scrollbar-width:none]">
            {TABS.map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`shrink-0 cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tab === item.id
                    ? "bg-comas-ink text-comas-surface"
                    : "bg-comas-surface-muted text-comas-ink-soft hover:bg-comas-surface-hover hover:text-comas-ink"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Active Section Form */}
          <div className="flex-1 overflow-y-auto p-4 pb-16">
            {tab === "hero" ? (
              <div className="grid gap-4">
                <label className="grid gap-1.5">
                  <span className={labelCls}>Tipo de layout</span>
                  <select
                    className={inputCls}
                    value={page.template}
                    onChange={e => updatePage(p => ({ ...p, template: e.target.value as SitePageTemplate }))}
                  >
                    <option value="landing">Página institucional (Texto em Ciclo)</option>
                    <option value="course">Página de turma / curso</option>
                    <option value="links">Links da Bio (@textoemciclo)</option>
                  </select>
                </label>

                <label className="grid gap-1.5">
                  <span className={labelCls}>Selo acima do título</span>
                  <input
                    className={inputCls}
                    value={page.hero.eyebrow}
                    onChange={e => updatePage(p => ({ ...p, hero: { ...p.hero, eyebrow: e.target.value } }))}
                  />
                </label>

                <label className="grid gap-1.5">
                  <span className={labelCls}>Título principal</span>
                  <textarea
                    rows={2}
                    className={textareaCls}
                    value={page.hero.title}
                    onChange={e => updatePage(p => ({ ...p, hero: { ...p.hero, title: e.target.value } }))}
                  />
                </label>

                <label className="grid gap-1.5">
                  <span className={labelCls}>Subtítulo</span>
                  <textarea
                    rows={3}
                    className={textareaCls}
                    value={page.hero.subtitle}
                    onChange={e => updatePage(p => ({ ...p, hero: { ...p.hero, subtitle: e.target.value } }))}
                  />
                </label>

                <div className="grid gap-2 rounded-2xl border border-comas-border bg-comas-bg p-3">
                  <span className={labelCls}>Foto da capa / perfil</span>
                  {page.hero.imageUrl ? (
                    <div className="flex items-center gap-3">
                      <img
                        src={page.hero.imageUrl}
                        alt=""
                        className="h-16 w-16 rounded-xl border border-comas-border object-cover"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            void chooseImage(page.hero.imageUrl, url =>
                              updatePage(p => ({ ...p, hero: { ...p.hero, imageUrl: url } })),
                            )
                          }
                        >
                          <ImageIcon />
                          Trocar foto
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => updatePage(p => ({ ...p, hero: { ...p.hero, imageUrl: "" } }))}
                        >
                          Remover
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          void chooseImage(undefined, url =>
                            updatePage(p => ({ ...p, hero: { ...p.hero, imageUrl: url } })),
                          )
                        }
                      >
                        <ImageIcon />
                        Escolher foto da biblioteca
                      </Button>
                    </div>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1.5">
                    <span className={labelCls}>Botão principal</span>
                    <input
                      className={inputCls}
                      value={page.hero.ctaLabel}
                      onChange={e => updatePage(p => ({ ...p, hero: { ...p.hero, ctaLabel: e.target.value } }))}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <span className={labelCls}>Link do botão principal</span>
                    <input
                      className={inputCls}
                      value={page.hero.ctaHref}
                      placeholder="#ofertas ou https://wa.me/..."
                      onChange={e => updatePage(p => ({ ...p, hero: { ...p.hero, ctaHref: e.target.value } }))}
                    />
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1.5">
                    <span className={labelCls}>Botão secundário (opcional)</span>
                    <input
                      className={inputCls}
                      value={page.hero.secondaryLabel ?? ""}
                      onChange={e => updatePage(p => ({ ...p, hero: { ...p.hero, secondaryLabel: e.target.value } }))}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <span className={labelCls}>Link secundário</span>
                    <input
                      className={inputCls}
                      value={page.hero.secondaryHref ?? ""}
                      onChange={e => updatePage(p => ({ ...p, hero: { ...p.hero, secondaryHref: e.target.value } }))}
                    />
                  </label>
                </div>
              </div>
            ) : null}

            {tab === "manifesto" ? (
              <div className="grid gap-4">
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-comas-border bg-comas-bg px-3.5 py-2.5">
                  <span className="text-sm font-semibold text-comas-ink">Mostrar seção Método / Manifesto</span>
                  <input
                    type="checkbox"
                    checked={page.manifesto.enabled}
                    onChange={e =>
                      updatePage(p => ({ ...p, manifesto: { ...p.manifesto, enabled: e.target.checked } }))
                    }
                    className="h-4 w-4 accent-comas-ink"
                  />
                </label>

                <label className="grid gap-1.5">
                  <span className={labelCls}>Selo da seção</span>
                  <input
                    className={inputCls}
                    value={page.manifesto.eyebrow}
                    onChange={e =>
                      updatePage(p => ({ ...p, manifesto: { ...p.manifesto, eyebrow: e.target.value } }))
                    }
                  />
                </label>

                <label className="grid gap-1.5">
                  <span className={labelCls}>Título</span>
                  <textarea
                    rows={2}
                    className={textareaCls}
                    value={page.manifesto.title}
                    onChange={e =>
                      updatePage(p => ({ ...p, manifesto: { ...p.manifesto, title: e.target.value } }))
                    }
                  />
                </label>

                <label className="grid gap-1.5">
                  <span className={labelCls}>Texto</span>
                  <textarea
                    rows={5}
                    className={textareaCls}
                    value={page.manifesto.body}
                    onChange={e =>
                      updatePage(p => ({ ...p, manifesto: { ...p.manifesto, body: e.target.value } }))
                    }
                  />
                </label>

                <label className="grid gap-1.5">
                  <span className={labelCls}>Bancas / Selos (separados por vírgula)</span>
                  <input
                    className={inputCls}
                    value={page.manifesto.badges.join(", ")}
                    onChange={e =>
                      updatePage(p => ({
                        ...p,
                        manifesto: {
                          ...p.manifesto,
                          badges: e.target.value
                            .split(",")
                            .map(s => s.trim())
                            .filter(Boolean),
                        },
                      }))
                    }
                  />
                </label>
              </div>
            ) : null}

            {tab === "offers" ? (
              <div className="grid gap-4">
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-comas-border bg-comas-bg px-3.5 py-2.5">
                  <span className="text-sm font-semibold text-comas-ink">Mostrar Cursos / Links</span>
                  <input
                    type="checkbox"
                    checked={page.offers.enabled}
                    onChange={e => updatePage(p => ({ ...p, offers: { ...p.offers, enabled: e.target.checked } }))}
                    className="h-4 w-4 accent-comas-ink"
                  />
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1.5">
                    <span className={labelCls}>Selo da seção</span>
                    <input
                      className={inputCls}
                      value={page.offers.eyebrow}
                      onChange={e => updatePage(p => ({ ...p, offers: { ...p.offers, eyebrow: e.target.value } }))}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <span className={labelCls}>Título da seção</span>
                    <input
                      className={inputCls}
                      value={page.offers.title}
                      onChange={e => updatePage(p => ({ ...p, offers: { ...p.offers, title: e.target.value } }))}
                    />
                  </label>
                </div>

                <div className="grid gap-3">
                  {page.offers.items.map((item, idx) => (
                    <div key={item.id} className="grid gap-2.5 rounded-2xl border border-comas-border bg-comas-bg p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-xs font-bold text-comas-ink">
                          Item {idx + 1}: {item.title || "Sem título"}
                        </strong>
                        <div className="flex items-center gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={idx === 0}
                            aria-label="Subir item"
                            onClick={() =>
                              updatePage(p => ({
                                ...p,
                                offers: { ...p.offers, items: moveItem(p.offers.items, idx, idx - 1) },
                              }))
                            }
                          >
                            <UpIcon />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={idx === page.offers.items.length - 1}
                            aria-label="Descer item"
                            onClick={() =>
                              updatePage(p => ({
                                ...p,
                                offers: { ...p.offers, items: moveItem(p.offers.items, idx, idx + 1) },
                              }))
                            }
                          >
                            <DownIcon />
                          </Button>
                          <Button
                            variant="danger"
                            size="icon"
                            aria-label="Remover item"
                            onClick={() =>
                              updatePage(p => ({
                                ...p,
                                offers: {
                                  ...p.offers,
                                  items: p.offers.items.filter((_, j) => j !== idx),
                                },
                              }))
                            }
                          >
                            <TrashIcon />
                          </Button>
                        </div>
                      </div>

                      <input
                        className={inputCls}
                        placeholder="Título do curso ou link"
                        value={item.title}
                        onChange={e =>
                          updatePage(p => ({
                            ...p,
                            offers: {
                              ...p.offers,
                              items: p.offers.items.map((o, j) => (j === idx ? { ...o, title: e.target.value } : o)),
                            },
                          }))
                        }
                      />
                      <textarea
                        rows={2}
                        className={textareaCls}
                        placeholder="Descrição curta"
                        value={item.description}
                        onChange={e =>
                          updatePage(p => ({
                            ...p,
                            offers: {
                              ...p.offers,
                              items: p.offers.items.map((o, j) =>
                                j === idx ? { ...o, description: e.target.value } : o,
                              ),
                            },
                          }))
                        }
                      />
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          className={inputCls}
                          placeholder="Selo (ex.: Mais procurada)"
                          value={item.badge ?? ""}
                          onChange={e =>
                            updatePage(p => ({
                              ...p,
                              offers: {
                                ...p.offers,
                                items: p.offers.items.map((o, j) => (j === idx ? { ...o, badge: e.target.value } : o)),
                              },
                            }))
                          }
                        />
                        <input
                          className={inputCls}
                          placeholder="Valor opcional (ex.: R$ 197/mês)"
                          value={item.price ?? ""}
                          onChange={e =>
                            updatePage(p => ({
                              ...p,
                              offers: {
                                ...p.offers,
                                items: p.offers.items.map((o, j) => (j === idx ? { ...o, price: e.target.value } : o)),
                              },
                            }))
                          }
                        />
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          className={inputCls}
                          placeholder="Texto do botão"
                          value={item.ctaLabel}
                          onChange={e =>
                            updatePage(p => ({
                              ...p,
                              offers: {
                                ...p.offers,
                                items: p.offers.items.map((o, j) =>
                                  j === idx ? { ...o, ctaLabel: e.target.value } : o,
                                ),
                              },
                            }))
                          }
                        />
                        <input
                          className={inputCls}
                          placeholder="Link (https://...)"
                          value={item.ctaHref}
                          onChange={e =>
                            updatePage(p => ({
                              ...p,
                              offers: {
                                ...p.offers,
                                items: p.offers.items.map((o, j) => (j === idx ? { ...o, ctaHref: e.target.value } : o)),
                              },
                            }))
                          }
                        />
                      </div>
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-comas-ink-soft">
                        <input
                          type="checkbox"
                          checked={Boolean(item.featured)}
                          onChange={e =>
                            updatePage(p => ({
                              ...p,
                              offers: {
                                ...p.offers,
                                items: p.offers.items.map((o, j) =>
                                  j === idx ? { ...o, featured: e.target.checked } : o,
                                ),
                              },
                            }))
                          }
                          className="accent-comas-ink"
                        />
                        Destacar este card
                      </label>
                    </div>
                  ))}
                </div>

                <Button
                  variant="secondary"
                  onClick={() => {
                    const nextItem: SiteOfferItem = {
                      id: `offer-${Date.now().toString(36)}`,
                      title: "Novo curso ou link",
                      description: "Descreva rapidamente o que o aluno encontra aqui.",
                      ctaLabel: "Saber mais",
                      ctaHref: page.contact.whatsappUrl || "https://wa.me/",
                    };
                    updatePage(p => ({ ...p, offers: { ...p.offers, items: [...p.offers.items, nextItem] } }));
                  }}
                >
                  <PlusIcon />
                  Adicionar curso / link
                </Button>
              </div>
            ) : null}

            {tab === "testimonials" ? (
              <div className="grid gap-4">
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-comas-border bg-comas-bg px-3.5 py-2.5">
                  <span className="text-sm font-semibold text-comas-ink">Mostrar Depoimentos</span>
                  <input
                    type="checkbox"
                    checked={page.testimonials.enabled}
                    onChange={e =>
                      updatePage(p => ({ ...p, testimonials: { ...p.testimonials, enabled: e.target.checked } }))
                    }
                    className="h-4 w-4 accent-comas-ink"
                  />
                </label>

                <label className="grid gap-1.5">
                  <span className={labelCls}>Título da seção</span>
                  <input
                    className={inputCls}
                    value={page.testimonials.title}
                    onChange={e =>
                      updatePage(p => ({ ...p, testimonials: { ...p.testimonials, title: e.target.value } }))
                    }
                  />
                </label>

                {page.testimonials.items.map((item, idx) => (
                  <div key={item.id} className="grid gap-2.5 rounded-2xl border border-comas-border bg-comas-bg p-3.5">
                    <div className="flex items-center justify-between">
                      <strong className="text-xs font-bold text-comas-ink">Depoimento {idx + 1}</strong>
                      <Button
                        variant="danger"
                        size="icon"
                        aria-label="Remover depoimento"
                        onClick={() =>
                          updatePage(p => ({
                            ...p,
                            testimonials: {
                              ...p.testimonials,
                              items: p.testimonials.items.filter((_, j) => j !== idx),
                            },
                          }))
                        }
                      >
                        <TrashIcon />
                      </Button>
                    </div>
                    <textarea
                      rows={3}
                      className={textareaCls}
                      placeholder="Relato do aluno"
                      value={item.quote}
                      onChange={e =>
                        updatePage(p => ({
                          ...p,
                          testimonials: {
                            ...p.testimonials,
                            items: p.testimonials.items.map((t, j) => (j === idx ? { ...t, quote: e.target.value } : t)),
                          },
                        }))
                      }
                    />
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        className={inputCls}
                        placeholder="Nome do aluno"
                        value={item.author}
                        onChange={e =>
                          updatePage(p => ({
                            ...p,
                            testimonials: {
                              ...p.testimonials,
                              items: p.testimonials.items.map((t, j) =>
                                j === idx ? { ...t, author: e.target.value } : t,
                              ),
                            },
                          }))
                        }
                      />
                      <input
                        className={inputCls}
                        placeholder="Nota / aprovação (ex.: 960 no ENEM)"
                        value={item.credential ?? ""}
                        onChange={e =>
                          updatePage(p => ({
                            ...p,
                            testimonials: {
                              ...p.testimonials,
                              items: p.testimonials.items.map((t, j) =>
                                j === idx ? { ...t, credential: e.target.value } : t,
                              ),
                            },
                          }))
                        }
                      />
                    </div>
                  </div>
                ))}

                <Button
                  variant="secondary"
                  onClick={() => {
                    const next: SiteTestimonialItem = {
                      id: `t-${Date.now().toString(36)}`,
                      quote: "",
                      author: "Estudante Texto em Ciclo",
                      credential: "ENEM",
                    };
                    updatePage(p => ({
                      ...p,
                      testimonials: { ...p.testimonials, items: [...p.testimonials.items, next] },
                    }));
                  }}
                >
                  <PlusIcon />
                  Adicionar depoimento
                </Button>
              </div>
            ) : null}

            {tab === "faq" ? (
              <div className="grid gap-4">
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-comas-border bg-comas-bg px-3.5 py-2.5">
                  <span className="text-sm font-semibold text-comas-ink">Mostrar Perguntas Frequentes</span>
                  <input
                    type="checkbox"
                    checked={page.faq.enabled}
                    onChange={e => updatePage(p => ({ ...p, faq: { ...p.faq, enabled: e.target.checked } }))}
                    className="h-4 w-4 accent-comas-ink"
                  />
                </label>

                <label className="grid gap-1.5">
                  <span className={labelCls}>Título da seção</span>
                  <input
                    className={inputCls}
                    value={page.faq.title}
                    onChange={e => updatePage(p => ({ ...p, faq: { ...p.faq, title: e.target.value } }))}
                  />
                </label>

                {page.faq.items.map((item, idx) => (
                  <div key={item.id} className="grid gap-2.5 rounded-2xl border border-comas-border bg-comas-bg p-3.5">
                    <div className="flex items-center justify-between">
                      <strong className="text-xs font-bold text-comas-ink">Pergunta {idx + 1}</strong>
                      <Button
                        variant="danger"
                        size="icon"
                        aria-label="Remover pergunta"
                        onClick={() =>
                          updatePage(p => ({
                            ...p,
                            faq: { ...p.faq, items: p.faq.items.filter((_, j) => j !== idx) },
                          }))
                        }
                      >
                        <TrashIcon />
                      </Button>
                    </div>
                    <input
                      className={inputCls}
                      placeholder="Pergunta"
                      value={item.question}
                      onChange={e =>
                        updatePage(p => ({
                          ...p,
                          faq: {
                            ...p.faq,
                            items: p.faq.items.map((f, j) => (j === idx ? { ...f, question: e.target.value } : f)),
                          },
                        }))
                      }
                    />
                    <textarea
                      rows={3}
                      className={textareaCls}
                      placeholder="Resposta"
                      value={item.answer}
                      onChange={e =>
                        updatePage(p => ({
                          ...p,
                          faq: {
                            ...p.faq,
                            items: p.faq.items.map((f, j) => (j === idx ? { ...f, answer: e.target.value } : f)),
                          },
                        }))
                      }
                    />
                  </div>
                ))}

                <Button
                  variant="secondary"
                  onClick={() => {
                    const next: SiteFaqItem = {
                      id: `f-${Date.now().toString(36)}`,
                      question: "",
                      answer: "",
                    };
                    updatePage(p => ({ ...p, faq: { ...p.faq, items: [...p.faq.items, next] } }));
                  }}
                >
                  <PlusIcon />
                  Adicionar pergunta
                </Button>
              </div>
            ) : null}

            {tab === "posts" ? (
              <div className="grid gap-4">
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-comas-border bg-comas-bg px-3.5 py-2.5">
                  <span className="text-sm font-semibold text-comas-ink">
                    Exibir posts recentes do Estúdio automaticamente
                  </span>
                  <input
                    type="checkbox"
                    checked={page.recentPosts.enabled}
                    onChange={e =>
                      updatePage(p => ({ ...p, recentPosts: { ...p.recentPosts, enabled: e.target.checked } }))
                    }
                    className="h-4 w-4 accent-comas-ink"
                  />
                </label>

                <label className="grid gap-1.5">
                  <span className={labelCls}>Selo da seção</span>
                  <input
                    className={inputCls}
                    value={page.recentPosts.eyebrow}
                    onChange={e =>
                      updatePage(p => ({ ...p, recentPosts: { ...p.recentPosts, eyebrow: e.target.value } }))
                    }
                  />
                </label>

                <label className="grid gap-1.5">
                  <span className={labelCls}>Título</span>
                  <input
                    className={inputCls}
                    value={page.recentPosts.title}
                    onChange={e =>
                      updatePage(p => ({ ...p, recentPosts: { ...p.recentPosts, title: e.target.value } }))
                    }
                  />
                </label>

                <label className="grid gap-1.5">
                  <span className={labelCls}>Quantidade de posts (1 a 8)</span>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    className={inputCls}
                    value={page.recentPosts.limit}
                    onChange={e =>
                      updatePage(p => ({
                        ...p,
                        recentPosts: {
                          ...p.recentPosts,
                          limit: Math.min(8, Math.max(1, Number(e.target.value) || 4)),
                        },
                      }))
                    }
                  />
                </label>
              </div>
            ) : null}

            {tab === "contact" ? (
              <div className="grid gap-4">
                <label className="grid gap-1.5">
                  <span className={labelCls}>Instagram (@handle)</span>
                  <input
                    className={inputCls}
                    value={page.contact.instagramHandle}
                    onChange={e =>
                      updatePage(p => ({ ...p, contact: { ...p.contact, instagramHandle: e.target.value } }))
                    }
                  />
                </label>
                <label className="grid gap-1.5">
                  <span className={labelCls}>Link do WhatsApp</span>
                  <input
                    className={inputCls}
                    placeholder="https://wa.me/5511..."
                    value={page.contact.whatsappUrl}
                    onChange={e =>
                      updatePage(p => ({ ...p, contact: { ...p.contact, whatsappUrl: e.target.value } }))
                    }
                  />
                </label>
                <label className="grid gap-1.5">
                  <span className={labelCls}>E-mail (opcional)</span>
                  <input
                    type="email"
                    className={inputCls}
                    value={page.contact.email}
                    onChange={e => updatePage(p => ({ ...p, contact: { ...p.contact, email: e.target.value } }))}
                  />
                </label>
                <label className="grid gap-1.5">
                  <span className={labelCls}>Assinatura do rodapé</span>
                  <input
                    className={inputCls}
                    value={page.contact.footerNote}
                    onChange={e => updatePage(p => ({ ...p, contact: { ...p.contact, footerNote: e.target.value } }))}
                  />
                </label>

                <div className="mt-2 grid gap-3 border-t border-comas-border pt-4">
                  <strong className="text-sm font-bold text-comas-ink">Google & Compartilhamento (WhatsApp/OG)</strong>
                  <label className="grid gap-1.5">
                    <span className={labelCls}>Título SEO</span>
                    <input
                      className={inputCls}
                      value={page.seo.title}
                      onChange={e => updatePage(p => ({ ...p, seo: { ...p.seo, title: e.target.value } }))}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <span className={labelCls}>Descrição SEO</span>
                    <textarea
                      rows={3}
                      className={textareaCls}
                      value={page.seo.description}
                      onChange={e => updatePage(p => ({ ...p, seo: { ...p.seo, description: e.target.value } }))}
                    />
                  </label>

                  {/* Live Google / WhatsApp share preview card */}
                  <div className="rounded-2xl border border-comas-border bg-comas-bg p-3.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-comas-ink-muted">
                      Prévia no Google / WhatsApp
                    </span>
                    <p className="mt-1.5 mb-0 text-sm font-bold text-comas-ink">
                      {page.seo.title || page.hero.title || page.name}
                    </p>
                    <p className="mt-0.5 mb-0 line-clamp-2 text-xs text-comas-ink-muted">
                      {page.seo.description || page.hero.subtitle}
                    </p>
                    <p className="mt-1 mb-0 text-[11px] text-comas-ink-faint">{publicPath}</p>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {/* RIGHT COLUMN: Live Preview */}
        <section
          className={`${
            mobileView === "preview" ? "flex" : "hidden"
          } min-h-0 flex-col bg-comas-stage lg:flex`}
        >
          <div className="hidden items-center justify-between border-b border-comas-border bg-comas-bg px-4 py-2 lg:flex">
            <span className="text-xs font-semibold text-comas-ink-muted">
              Prévia ao vivo · <code className="text-comas-ink">{publicPath}</code>
            </span>
            <div className="inline-flex rounded-xl border border-comas-border bg-comas-surface p-0.5">
              <button
                type="button"
                onClick={() => setPreviewDevice("desktop")}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  previewDevice === "desktop" ? "bg-comas-ink text-comas-surface" : "text-comas-ink-soft"
                }`}
              >
                Desktop
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice("mobile")}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  previewDevice === "mobile" ? "bg-comas-ink text-comas-surface" : "text-comas-ink-soft"
                }`}
              >
                Celular
              </button>
            </div>
          </div>

          <div className="flex flex-1 justify-center overflow-y-auto p-3 lg:p-6">
            <div
              className={`h-fit w-full overflow-hidden rounded-2xl border border-comas-border shadow-comas-card transition-all ${
                previewDevice === "mobile" ? "max-w-[390px]" : "max-w-[1020px]"
              }`}
            >
              <SitePageView page={page} theme={theme} recentPosts={recentPosts} />
            </div>
          </div>
        </section>
      </div>

      {/* AI Generator Dialog */}
      {aiOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="site-ai-title"
          onClick={() => !aiBusy && setAiOpen(false)}
          className="fixed inset-0 z-50 grid place-items-center bg-comas-ink/45 p-4 backdrop-blur-[5px]"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-[480px] overflow-hidden rounded-2xl border border-comas-border bg-comas-surface shadow-comas-float"
          >
            <div className="flex items-center justify-between border-b border-comas-border bg-comas-surface-muted px-4 py-3">
              <h2 id="site-ai-title" className="m-0 flex items-center gap-2 text-base font-bold text-comas-ink">
                <SparkIcon />
                Gerar página com IA
              </h2>
              <Button variant="ghost" size="icon" aria-label="Fechar" onClick={() => !aiBusy && setAiOpen(false)}>
                <CloseIcon />
              </Button>
            </div>
            <form onSubmit={handleGenerateAi} className="grid gap-4 p-4">
              <p className="m-0 text-xs leading-relaxed text-comas-ink-muted">
                A IA escreve capa, método, cursos, depoimentos, FAQ e SEO usando a voz da Prô Renata (@textoemciclo).
                Suas fotos e links já preenchidos são mantidos.
              </p>
              <label className="grid gap-1.5">
                <span className={labelCls}>O que você quer destacar nesta página?</span>
                <textarea
                  rows={4}
                  className={textareaCls}
                  value={aiBrief}
                  onChange={e => setAiBrief(e.target.value)}
                  placeholder="Ex.: Turma extensiva ENEM + Fuvest com correções semanais, início em março, foco em autonomia na escrita."
                />
              </label>
              <div className="flex justify-end gap-2 border-t border-comas-border pt-3">
                <Button variant="ghost" onClick={() => setAiOpen(false)} disabled={aiBusy}>
                  Cancelar
                </Button>
                <Button type="submit" variant="primary" disabled={aiBusy}>
                  <SparkIcon />
                  {aiBusy ? "Gerando página…" : "Gerar conteúdo"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {leaveGuard.dialog}
      <Toast toast={toast} onClose={clear} />
    </div>
  );
}

export default function AdminSiteEditor({ slug }: { slug: string }) {
  const [page, setPage] = useState<SitePage | null | undefined>(undefined);
  const [theme, setTheme] = useState<SocialTheme>(DEFAULT_SOCIAL_THEME);
  const [recentPosts, setRecentPosts] = useState<SitePostPreview[]>([]);
  const [loadError, setLoadError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoadError("");
    fetch(`/api/social/site?slug=${encodeURIComponent(slug)}`, { cache: "no-store" })
      .then(async r => {
        if (r.status === 401) {
          window.location.replace(`/admin/login?next=${encodeURIComponent(`/admin/site/${slug}`)}`);
          return null;
        }
        if (r.status === 404) {
          if (!cancelled) setPage(null);
          return null;
        }
        const data = (await r.json().catch(() => null)) as {
          page?: SitePage;
          theme?: SocialTheme | null;
          recentPosts?: SitePostPreview[];
          error?: string;
        } | null;
        if (!r.ok || !data?.page) throw new Error(data?.error || "Não foi possível abrir a página.");
        return data;
      })
      .then(data => {
        if (cancelled || !data?.page) return;
        setPage(data.page);
        if (data.theme) setTheme(data.theme);
        if (Array.isArray(data.recentPosts)) setRecentPosts(data.recentPosts);
      })
      .catch(err => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : "Erro ao carregar página.");
      });
    return () => {
      cancelled = true;
    };
  }, [slug, reloadTick]);

  return (
    <AdminShell crumbs={[]} immersive>
      {loadError ? (
        <div className="grid h-dvh place-items-center bg-comas-bg p-6">
          <div className="grid max-w-sm gap-3 rounded-2xl border border-comas-border bg-comas-surface p-6 text-center shadow-comas-sm">
            <strong className="text-base text-comas-ink">Não foi possível abrir esta página</strong>
            <p className="m-0 text-xs text-comas-ink-muted">{loadError}</p>
            <div className="flex justify-center gap-2">
              <Button variant="primary" onClick={() => setReloadTick(t => t + 1)}>
                Tentar novamente
              </Button>
              <Link
                href="/admin/site"
                className="inline-flex h-9 items-center rounded-[10px] border border-comas-border px-3 text-xs font-medium text-comas-ink"
              >
                Voltar
              </Link>
            </div>
          </div>
        </div>
      ) : page === undefined ? (
        <div className="grid h-dvh place-items-center bg-comas-bg">
          <Skeleton kind="text" label="Abrindo editor de página…" />
        </div>
      ) : page === null ? (
        <div className="grid h-dvh place-items-center bg-comas-bg p-6">
          <div className="grid max-w-sm gap-3 rounded-2xl border border-comas-border bg-comas-surface p-6 text-center shadow-comas-sm">
            <p className="m-0 text-sm text-comas-ink-soft">Página não encontrada.</p>
            <Link
              href="/admin/site"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-comas-ink px-4 text-sm font-medium text-comas-surface"
            >
              Voltar para Site & Páginas
            </Link>
          </div>
        </div>
      ) : (
        <MediaProvider folder="site" slug={page.slug} source="social">
          <SiteEditorInner initialPage={page} theme={theme} recentPosts={recentPosts} />
        </MediaProvider>
      )}
    </AdminShell>
  );
}
