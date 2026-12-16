"use client";
/* eslint-disable @next/next/no-img-element -- admin image thumbnails. */

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import SitePageView, { type SitePostPreview } from "@/components/site/SitePageView";
import {
  publicPathForPage,
  type SiteFaqItem,
  type SiteOfferItem,
  type SitePage,
  type SitePageTemplate,
  type SiteTestimonialItem,
} from "@/lib/site/model";
import { publicSiteUrl } from "@/lib/workspaces/sitePath";
import {
  applyWhatsAppToPage,
  auditSitePageWhatsApp,
  buildOfferWhatsAppMessage,
  buildWhatsAppUrl,
  extractWhatsAppMessageFromUrl,
  isDynamicWhatsAppCta,
  isWhatsAppCta,
  isWhatsAppUrl,
  linkCtaToWhatsApp,
  unlinkCtaFromWhatsApp,
  updateCtaHrefValue,
  updateCtaWhatsAppMessage,
  validateWhatsAppNumber,
} from "@/lib/site/whatsapp";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import type { SocialTheme } from "@/lib/social/types";
import AdminShell from "../AdminShell";
import { api, Toast, useToast } from "../client";
import {
  ArrowLeftIcon,
  CloseIcon,
  DownIcon,
  ExternalIcon,
  HomeIcon,
  ImageIcon,
  ImagesIcon,
  MailIcon,
  MessageIcon,
  MoreIcon,
  PlusIcon,
  SectionIcon,
  ServicesIcon,
  SparkIcon,
  TextIcon,
  TrashIcon,
  UpIcon,
} from "../icons";
import { MediaProvider, useMediaPicker } from "../MediaPicker";
import Skeleton from "../Skeleton";
import { useLeaveGuard } from "../useLeaveGuard";
import styles from "../admin.module.css";
import se from "./siteEditor.module.css";

type SectionId = "hero" | "manifesto" | "offers" | "testimonials" | "faq" | "posts" | "contact";

const SECTIONS: Array<{ id: SectionId; label: string; title: string; icon: ReactNode }> = [
  { id: "hero", label: "Capa", title: "Capa", icon: <HomeIcon /> },
  { id: "manifesto", label: "Método", title: "Método e selos", icon: <TextIcon /> },
  { id: "offers", label: "Cursos", title: "Cursos e links", icon: <ServicesIcon /> },
  { id: "testimonials", label: "Depoim.", title: "Depoimentos", icon: <MessageIcon /> },
  { id: "faq", label: "Dúvidas", title: "Perguntas frequentes", icon: <SectionIcon /> },
  { id: "posts", label: "Posts", title: "Posts do Estúdio", icon: <ImagesIcon /> },
  { id: "contact", label: "Contato", title: "Contato e Google", icon: <MailIcon /> },
];

const TEMPLATE_LABELS: Record<SitePageTemplate, string> = {
  landing: "Página principal",
  course: "Turma ou curso",
  links: "Links da bio",
};

function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const copy = [...list];
  const [moved] = copy.splice(from, 1);
  copy.splice(to, 0, moved!);
  return copy;
}

function sectionEnabled(page: SitePage, id: SectionId): boolean {
  if (id === "hero" || id === "contact") return true;
  if (id === "posts") return page.recentPosts.enabled;
  return page[id].enabled;
}

/* ---------- Small field primitives (same look as the Estúdio inspector) ---------- */

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className={styles.field}>
      <span className={se.label}>{label}</span>
      {children}
      {hint ? <span className={styles.hint}>{hint}</span> : null}
    </label>
  );
}

function Text({
  value,
  onChange,
  placeholder,
  type = "text",
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  ariaLabel?: string;
}) {
  return (
    <input
      className={styles.input}
      type={type}
      value={value}
      placeholder={placeholder}
      aria-label={ariaLabel}
      onChange={e => onChange(e.target.value)}
    />
  );
}

function Area({
  value,
  onChange,
  placeholder,
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
}) {
  return (
    <textarea
      className={`${styles.textarea} ${se.area}`}
      value={value}
      placeholder={placeholder}
      aria-label={ariaLabel}
      onChange={e => onChange(e.target.value)}
    />
  );
}

function ShowToggle({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className={se.toggleRow}>
      <span className={se.toggleText}>
        <strong>Mostrar na página</strong>
        <small>{checked ? "Esta seção aparece no site." : "Escondida. Os textos ficam guardados."}</small>
      </span>
      <input type="checkbox" role="switch" className={se.switch} checked={checked} onChange={e => onChange(e.target.checked)} />
    </label>
  );
}

function ItemCard({
  index,
  total,
  title,
  onMove,
  onRemove,
  children,
}: {
  index: number;
  total: number;
  title: string;
  onMove: (to: number) => void;
  onRemove: () => void;
  children: ReactNode;
}) {
  return (
    <div className={se.item}>
      <div className={se.itemHead}>
        <span className={se.itemNum}>{String(index + 1).padStart(2, "0")}</span>
        <strong className={se.itemTitle}>{title || "Sem título"}</strong>
        <span className={se.itemActions}>
          <button type="button" className={se.iconBtn} disabled={index === 0} aria-label="Subir" onClick={() => onMove(index - 1)}>
            <UpIcon />
          </button>
          <button type="button" className={se.iconBtn} disabled={index === total - 1} aria-label="Descer" onClick={() => onMove(index + 1)}>
            <DownIcon />
          </button>
          <button type="button" className={`${se.iconBtn} ${se.danger}`} aria-label="Remover" onClick={onRemove}>
            <TrashIcon />
          </button>
        </span>
      </div>
      {children}
    </div>
  );
}

function WhatsAppCtaControls({
  href,
  whatsappMessage,
  defaultMessage,
  effectiveWhatsApp,
  messageAriaLabel,
  onUpdate,
  onLink,
}: {
  href?: string;
  whatsappMessage?: string;
  defaultMessage: string;
  effectiveWhatsApp: string;
  messageAriaLabel: string;
  onUpdate: (next: { href: string; whatsappMessage?: string }) => void;
  onLink?: () => void;
}) {
  if (isWhatsAppCta(href, whatsappMessage)) {
    const hasExplicitValidNumber = isWhatsAppUrl(href) && validateWhatsAppNumber(href).valid;
    return (
      <>
        <Text
          ariaLabel={messageAriaLabel}
          value={whatsappMessage ?? extractWhatsAppMessageFromUrl(href)}
          onChange={v => onUpdate(updateCtaWhatsAppMessage({ href, whatsappMessage }, v))}
          placeholder={defaultMessage}
        />
        {hasExplicitValidNumber ? (
          <p className={se.fieldGood}>Usando número próprio definido no link acima.</p>
        ) : effectiveWhatsApp ? (
          <p className={se.fieldGood}>WhatsApp automático pronto com esta mensagem.</p>
        ) : (
          <p className={se.fieldWarn}>
            WhatsApp não configurado: este botão fica oculto até informar um número em Contato ou <Link href="/admin/marca">Marca</Link>.
          </p>
        )}
        <button
          type="button"
          className={`${styles.button} ${styles.small} ${styles.ghost}`}
          onClick={() => onUpdate(unlinkCtaFromWhatsApp(href))}
        >
          Desvincular WhatsApp
        </button>
      </>
    );
  }

  if (!(href ?? "").trim()) {
    return (
      <button
        type="button"
        className={`${styles.button} ${styles.small}`}
        onClick={() => (onLink ? onLink() : onUpdate(linkCtaToWhatsApp(defaultMessage)))}
      >
        Vincular ao WhatsApp
      </button>
    );
  }

  return null;
}

type SiteRecordMeta = {
  draftRevision: string;
  hasPublished: boolean;
  hasUnpublishedChanges: boolean;
  publishedAt: string | null;
};

function generateClientRevision(): string | undefined {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return undefined;
}

function SiteEditorInner({
  initialPage,
  initialRecord,
  theme,
  recentPosts,
  publicBase,
  onReload,
}: {
  initialPage: SitePage;
  initialRecord: SiteRecordMeta;
  theme: SocialTheme;
  recentPosts: SitePostPreview[];
  publicBase?: string;
  onReload: () => void;
}) {
  const pickMedia = useMediaPicker();
  const editVersionRef = useRef(0);
  const draftRevisionRef = useRef(initialRecord.draftRevision);
  const saveChainRef = useRef<Promise<boolean>>(Promise.resolve(true));
  const previewRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState<SitePage>(initialPage);
  const [savedSnapshot, setSavedSnapshot] = useState<SitePage>(initialPage);
  const [savedRevision, setSavedRevision] = useState(initialRecord.draftRevision || initialPage.updatedAt);
  const [hasPublished, setHasPublished] = useState(initialRecord.hasPublished);
  const [hasUnpublishedChanges, setHasUnpublishedChanges] = useState(initialRecord.hasUnpublishedChanges);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [conflictError, setConflictError] = useState("");
  const [section, setSection] = useState<SectionId>("hero");
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [menuOpen, setMenuOpen] = useState(false);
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

  /** Shallow patch of one block of the page, e.g. `patch("hero", { title })`. */
  const patch = useCallback(
    <K extends Exclude<keyof SitePage, "slug" | "name" | "template" | "published" | "updatedAt">>(
      key: K,
      value: Partial<SitePage[K]>,
    ) => updatePage(p => ({ ...p, [key]: { ...(p[key] as object), ...value } })),
    [updatePage],
  );

  type SiteMutationResponse = {
    page: SitePage;
    record?: {
      draftRevision?: string;
      publishedDoc?: unknown | null;
      hasUnpublishedChanges?: boolean;
      publishedAt?: string | null;
    };
  };

  const applyServerState = useCallback(
    (data: SiteMutationResponse, versionAtStart?: number, forceSyncPage = false) => {
      const nextRev = data.record?.draftRevision || data.page.updatedAt;
      if (data.record?.draftRevision) {
        draftRevisionRef.current = data.record.draftRevision;
      }
      const nextHasPublished = data.record ? Boolean(data.record.publishedDoc) : Boolean(data.page.published);
      const nextHasPending = data.record?.hasUnpublishedChanges ?? !nextHasPublished;
      setHasPublished(nextHasPublished);
      setHasUnpublishedChanges(nextHasPending);
      setSavedSnapshot(data.page);
      setSavedRevision(nextRev);
      setConflictError("");
      if (forceSyncPage) {
        editVersionRef.current += 1;
        setPage(data.page);
        setDirty(false);
        return;
      }
      if (versionAtStart === undefined || editVersionRef.current === versionAtStart) {
        setPage(data.page);
        setDirty(false);
        return;
      }
      // Preserve in-flight local edits while keeping the publication badge accurate.
      setPage(prev => (prev.published === nextHasPublished ? prev : { ...prev, published: nextHasPublished }));
    },
    [],
  );

  const runMutation = useCallback(
    (
      action: "save_draft" | "publish" | "unpublish" | "discard_draft",
      override?: SitePage,
      options?: { silent?: boolean; forceSyncPage?: boolean; successMessage?: string },
    ): Promise<boolean> => {
      const target = override ?? page;
      const versionAtStart = editVersionRef.current;
      const run = saveChainRef.current.then(async () => {
        setSaving(true);
        setSaveError("");
        try {
          const data = await api<SiteMutationResponse>("/api/social/site", {
            method: "POST",
            body: {
              action,
              slug: target.slug,
              ...(action === "save_draft" || action === "publish" ? { page: target } : {}),
              baseRevision: draftRevisionRef.current,
              nextRevision: generateClientRevision(),
            },
          });
          applyServerState(data, versionAtStart, options?.forceSyncPage);
          if (!options?.silent) {
            show(options?.successMessage ?? "Rascunho salvo.", "good");
          }
          return true;
        } catch (err) {
          const status = (err as { status?: number })?.status;
          const message = err instanceof Error ? err.message : "Erro ao salvar página.";
          if (status === 409) {
            setConflictError(message);
            show(message, "bad");
          } else {
            setSaveError(message);
            if (!options?.silent) show(err);
          }
          return false;
        } finally {
          setSaving(false);
        }
      });
      saveChainRef.current = run.catch(() => false);
      return run;
    },
    [applyServerState, page, show],
  );

  const save = useCallback(
    (override?: SitePage, silent = false): Promise<boolean> =>
      runMutation("save_draft", override, { silent, successMessage: "Rascunho salvo." }),
    [runMutation],
  );

  // Quiet autosave after 1.6s without typing, strictly into `draft_doc`.
  useEffect(() => {
    if (!dirty || saving || saveError || conflictError || aiBusy) return;
    const timer = window.setTimeout(() => void save(undefined, true), 1600);
    return () => window.clearTimeout(timer);
  }, [aiBusy, conflictError, dirty, save, saveError, saving]);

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

  // The preview renders the page at its real width (1280px or 390px) and scales it to fit the stage,
  // so "Computador" shows the true desktop layout, like the art on the Estúdio stage.
  const frameRef = useRef<HTMLDivElement>(null);
  const [frameWidth, setFrameWidth] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const pageWidth = device === "desktop" ? 1280 : 390;
  const scale = frameWidth > 0 ? Math.min(1, frameWidth / pageWidth) : 1;

  useEffect(() => {
    const frame = frameRef.current;
    const content = previewRef.current;
    if (!frame || !content) return;
    const observer = new ResizeObserver(() => {
      setFrameWidth(frame.clientWidth);
      setContentHeight(content.offsetHeight);
    });
    observer.observe(frame);
    observer.observe(content);
    return () => observer.disconnect();
  }, [mobileView]);

  // Selecting a section scrolls the preview to it.
  const firstScrollRef = useRef(true);
  useEffect(() => {
    const root = previewRef.current;
    const scroller = frameRef.current;
    const target = root?.querySelector<HTMLElement>(`[data-site-section="${section}"]`);
    if (!root || !scroller || !target) return;
    const behavior = firstScrollRef.current ? "auto" : "smooth";
    firstScrollRef.current = false;
    if (section === "hero") {
      scroller.scrollTo({ top: 0, behavior });
      return;
    }
    const top = target.getBoundingClientRect().top - root.getBoundingClientRect().top;
    scroller.scrollTo({ top: Math.max(0, top - 16), behavior });
  }, [section, device, mobileView]);

  // The "…" menu closes on Esc or a click outside, like the Estúdio's.
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    const onDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [menuOpen]);

  async function publishNow() {
    setMenuOpen(false);
    if (whatsappAudit.hasIssues) {
      setSection("contact");
      setMobileView("edit");
      show(
        whatsappAudit.invalidPageNumber ??
          "Configure um número de WhatsApp válido (em Contato ou Identidade da Marca) antes de publicar esta página.",
        "bad",
      );
      return;
    }
    const next = { ...page, published: true };
    await runMutation("publish", next, {
      successMessage: `Página publicada em ${publicSiteUrl(publicPathForPage(next.slug, publicBase))}.`,
    });
  }

  async function unpublishNow() {
    setMenuOpen(false);
    await runMutation("unpublish", page, {
      successMessage: "A página foi tirada do ar e voltou para rascunho.",
    });
  }

  async function discardDraft() {
    setMenuOpen(false);
    const question = hasPublished
      ? "Descartar todas as alterações não publicadas e voltar exatamente à versão que está no ar?"
      : "Descartar as alterações e restaurar o conteúdo inicial deste modelo?";
    if (!window.confirm(question)) return;
    await runMutation("discard_draft", page, {
      forceSyncPage: true,
      successMessage: "Rascunho descartado.",
    });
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
      show("Textos novos na página. Revise e ajuste o que quiser.", "good");
    } catch (err) {
      show(err);
    } finally {
      setAiBusy(false);
    }
  }

  async function chooseHeroImage() {
    const picked = await pickMedia(page.hero.imageUrl);
    if (picked) patch("hero", { imageUrl: picked });
  }

  function onPreviewClick(event: React.MouseEvent<HTMLDivElement>) {
    const el = (event.target as HTMLElement).closest<HTMLElement>("[data-site-section]");
    if ((event.target as HTMLElement).closest("a, summary")) event.preventDefault();
    const id = el?.dataset.siteSection as SectionId | undefined;
    if (id && SECTIONS.some(s => s.id === id)) {
      setSection(id);
      setMobileView("edit");
    }
  }

  const publicPath = publicPathForPage(page.slug, publicBase);
  // Always through preview when publicBase is absent so the signed-in workspace renders on any domain.
  const previewPath = `${publicPath}?preview=1`;
  const livePublicPath = publicBase ? publicPath : previewPath;
  const hasDraftDiff = hasUnpublishedChanges || dirty;
  const needsPreview = !hasPublished || hasDraftDiff;
  const liveHref = needsPreview ? previewPath : livePublicPath;
  const liveLabel = needsPreview ? "Ver prévia" : "Ver no site";
  const current = SECTIONS.find(s => s.id === section)!;
  const isLinks = page.template === "links";
  const statusText = conflictError || saveError
    ? ""
    : saving
      ? "Salvando rascunho…"
      : dirty
        ? "Alterações por salvar"
        : hasPublished && hasUnpublishedChanges
          ? "Rascunho salvo · alterações pendentes"
          : hasPublished
            ? "✓ Publicada e atualizada"
            : "✓ Rascunho salvo";
  const publishLabel = hasPublished
    ? hasDraftDiff
      ? "Publicar alterações"
      : "Publicada ✓"
    : "Publicar";
  const whatsappAudit = auditSitePageWhatsApp(page, theme.whatsappNumber);
  const effectiveWhatsApp = whatsappAudit.effectiveNumber;
  const pageWaCheck = validateWhatsAppNumber(page.contact.whatsappNumber);
  const brandWaCheck = validateWhatsAppNumber(theme.whatsappNumber);

  /* ---------------- Inspector content per section ---------------- */

  function renderSection(): ReactNode {
    switch (section) {
      case "hero":
        return (
          <>
            <Field label="Tipo de página">
              <select
                className={styles.select}
                value={page.template}
                onChange={e => updatePage(p => ({ ...p, template: e.target.value as SitePageTemplate }))}
              >
                {(Object.keys(TEMPLATE_LABELS) as SitePageTemplate[]).map(t => (
                  <option key={t} value={t}>{TEMPLATE_LABELS[t]}</option>
                ))}
              </select>
            </Field>
            <Field label="Selo acima do título">
              <Text value={page.hero.eyebrow} onChange={v => patch("hero", { eyebrow: v })} />
            </Field>
            <Field label="Título" hint="Use _palavra_ para deixar uma palavra em itálico.">
              <Area value={page.hero.title} onChange={v => patch("hero", { title: v })} />
            </Field>
            <Field label="Texto de apoio">
              <Area value={page.hero.subtitle} onChange={v => patch("hero", { subtitle: v })} />
            </Field>
            <div className={se.group}>
              <span className={se.label}>{isLinks ? "Foto de perfil" : "Foto da capa"}</span>
              <div className={se.photoRow}>
                {page.hero.imageUrl ? (
                  <img src={page.hero.imageUrl} alt="" className={se.photoThumb} />
                ) : (
                  <span className={se.photoEmpty}><ImageIcon /></span>
                )}
                <div className={se.photoActions}>
                  <button type="button" className={`${styles.button} ${styles.small}`} onClick={() => void chooseHeroImage()}>
                    {page.hero.imageUrl ? "Trocar foto" : "Escolher foto"}
                  </button>
                  {page.hero.imageUrl ? (
                    <button type="button" className={`${styles.button} ${styles.small} ${styles.ghost}`} onClick={() => patch("hero", { imageUrl: "" })}>
                      Remover
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
            <div className={se.group}>
              <span className={se.label}>Botão principal</span>
              <Text ariaLabel="Texto do botão principal" value={page.hero.ctaLabel} onChange={v => patch("hero", { ctaLabel: v })} placeholder="Texto do botão" />
              <Text
                ariaLabel="Link do botão principal"
                value={page.hero.ctaHref}
                onChange={v => {
                  const next = updateCtaHrefValue(
                    { href: page.hero.ctaHref, whatsappMessage: page.hero.ctaWhatsappMessage },
                    v,
                  );
                  patch("hero", { ctaHref: next.href, ctaWhatsappMessage: next.whatsappMessage });
                }}
                placeholder={
                  isDynamicWhatsAppCta(page.hero.ctaHref, page.hero.ctaWhatsappMessage)
                    ? "Automático (WhatsApp da página/marca) ou cole um link"
                    : "#ofertas ou link externo"
                }
              />
              <WhatsAppCtaControls
                href={page.hero.ctaHref}
                whatsappMessage={page.hero.ctaWhatsappMessage}
                defaultMessage="Olá! Vim pelo site e gostaria de mais informações."
                effectiveWhatsApp={effectiveWhatsApp}
                messageAriaLabel="Mensagem do WhatsApp do botão principal"
                onUpdate={next => patch("hero", { ctaHref: next.href, ctaWhatsappMessage: next.whatsappMessage })}
              />
            </div>
            <div className={se.group}>
              <span className={se.label}>Botão secundário (opcional)</span>
              <Text ariaLabel="Texto do botão secundário" value={page.hero.secondaryLabel ?? ""} onChange={v => patch("hero", { secondaryLabel: v })} placeholder="Texto do botão" />
              <Text
                ariaLabel="Link do botão secundário"
                value={page.hero.secondaryHref ?? ""}
                onChange={v => {
                  const next = updateCtaHrefValue(
                    { href: page.hero.secondaryHref, whatsappMessage: page.hero.secondaryWhatsappMessage },
                    v,
                  );
                  patch("hero", { secondaryHref: next.href, secondaryWhatsappMessage: next.whatsappMessage });
                }}
                placeholder={
                  isDynamicWhatsAppCta(page.hero.secondaryHref, page.hero.secondaryWhatsappMessage)
                    ? "Automático (WhatsApp da página/marca) ou cole um link"
                    : "Link externo ou #secao"
                }
              />
              <WhatsAppCtaControls
                href={page.hero.secondaryHref}
                whatsappMessage={page.hero.secondaryWhatsappMessage}
                defaultMessage="Olá! Gostaria de falar no WhatsApp."
                effectiveWhatsApp={effectiveWhatsApp}
                messageAriaLabel="Mensagem do WhatsApp do botão secundário"
                onUpdate={next => patch("hero", { secondaryHref: next.href, secondaryWhatsappMessage: next.whatsappMessage })}
                onLink={() => {
                  const next = linkCtaToWhatsApp("Olá! Gostaria de falar no WhatsApp.");
                  patch("hero", {
                    secondaryHref: next.href,
                    secondaryWhatsappMessage: next.whatsappMessage,
                    ...(!page.hero.secondaryLabel?.trim() ? { secondaryLabel: "Falar no WhatsApp" } : {}),
                  });
                }}
              />
            </div>
          </>
        );

      case "manifesto":
        return (
          <>
            <ShowToggle checked={page.manifesto.enabled} onChange={v => patch("manifesto", { enabled: v })} />
            <Field label="Selo da seção">
              <Text value={page.manifesto.eyebrow} onChange={v => patch("manifesto", { eyebrow: v })} />
            </Field>
            <Field label="Título" hint="Use _palavra_ para itálico.">
              <Area value={page.manifesto.title} onChange={v => patch("manifesto", { title: v })} />
            </Field>
            <Field label="Texto">
              <Area value={page.manifesto.body} onChange={v => patch("manifesto", { body: v })} />
            </Field>
            <Field label="Provas e selos" hint="Separados por vírgula. Aparecem na faixa colorida abaixo da capa.">
              <Text
                value={page.manifesto.badges.join(", ")}
                onChange={v => patch("manifesto", { badges: v.split(",").map(s => s.trim()).filter(Boolean) })}
              />
            </Field>
          </>
        );

      case "offers": {
        const items = page.offers.items;
        const setItem = (idx: number, value: Partial<SiteOfferItem>) =>
          patch("offers", { items: items.map((o, j) => (j === idx ? { ...o, ...value } : o)) });
        return (
          <>
            <ShowToggle checked={page.offers.enabled} onChange={v => patch("offers", { enabled: v })} />
            {!isLinks ? (
              <>
                <Field label="Selo da seção">
                  <Text value={page.offers.eyebrow} onChange={v => patch("offers", { eyebrow: v })} />
                </Field>
                <Field label="Título da seção">
                  <Text value={page.offers.title} onChange={v => patch("offers", { title: v })} />
                </Field>
              </>
            ) : null}
            {items.map((item, idx) => (
              <ItemCard
                key={item.id}
                index={idx}
                total={items.length}
                title={item.title}
                onMove={to => patch("offers", { items: moveItem(items, idx, to) })}
                onRemove={() => patch("offers", { items: items.filter((_, j) => j !== idx) })}
              >
                <Text ariaLabel="Título" value={item.title} onChange={v => setItem(idx, { title: v })} placeholder="Título do curso ou link" />
                <Area ariaLabel="Descrição" value={item.description} onChange={v => setItem(idx, { description: v })} placeholder="Descrição curta" />
                <div className={se.pair}>
                  <Text ariaLabel="Selo" value={item.badge ?? ""} onChange={v => setItem(idx, { badge: v })} placeholder="Selo (Mais procurada)" />
                  <Text ariaLabel="Valor" value={item.price ?? ""} onChange={v => setItem(idx, { price: v })} placeholder="Valor (opcional)" />
                </div>
                <div className={se.pair}>
                  <Text ariaLabel="Texto do botão" value={item.ctaLabel} onChange={v => setItem(idx, { ctaLabel: v })} placeholder="Texto do botão" />
                  <Text
                    ariaLabel="Link do botão"
                    value={item.ctaHref}
                    onChange={v => {
                      const next = updateCtaHrefValue(
                        { href: item.ctaHref, whatsappMessage: item.whatsappMessage },
                        v,
                      );
                      setItem(idx, { ctaHref: next.href, whatsappMessage: next.whatsappMessage });
                    }}
                    placeholder={
                      isDynamicWhatsAppCta(item.ctaHref, item.whatsappMessage)
                        ? "Automático (WhatsApp da página/marca)"
                        : "Link externo ou /pagina"
                    }
                  />
                </div>
                <WhatsAppCtaControls
                  href={item.ctaHref}
                  whatsappMessage={item.whatsappMessage}
                  defaultMessage={buildOfferWhatsAppMessage(item.title, page.name)}
                  effectiveWhatsApp={effectiveWhatsApp}
                  messageAriaLabel="Mensagem do WhatsApp"
                  onUpdate={next => setItem(idx, { ctaHref: next.href, whatsappMessage: next.whatsappMessage })}
                />
                <label className={se.check}>
                  <input type="checkbox" checked={Boolean(item.featured)} onChange={e => setItem(idx, { featured: e.target.checked })} />
                  Destacar (cartão escuro)
                </label>
              </ItemCard>
            ))}
            <button
              type="button"
              className={se.addBtn}
              onClick={() => {
                const title = isLinks ? "Novo link" : "Novo curso";
                const msg = buildOfferWhatsAppMessage(title, page.name);
                const nextItem: SiteOfferItem = {
                  id: `offer-${Date.now().toString(36)}`,
                  title,
                  description: "",
                  ctaLabel: "Saber mais",
                  ctaHref: "",
                  whatsappMessage: msg,
                };
                patch("offers", { items: [...items, nextItem] });
              }}
            >
              <PlusIcon /> {isLinks ? "Adicionar link" : "Adicionar curso"}
            </button>
          </>
        );
      }

      case "testimonials": {
        const items = page.testimonials.items;
        const setItem = (idx: number, value: Partial<SiteTestimonialItem>) =>
          patch("testimonials", { items: items.map((o, j) => (j === idx ? { ...o, ...value } : o)) });
        return (
          <>
            <ShowToggle checked={page.testimonials.enabled} onChange={v => patch("testimonials", { enabled: v })} />
            <Field label="Selo da seção">
              <Text value={page.testimonials.eyebrow} onChange={v => patch("testimonials", { eyebrow: v })} />
            </Field>
            <Field label="Título da seção">
              <Text value={page.testimonials.title} onChange={v => patch("testimonials", { title: v })} />
            </Field>
            {items.map((item, idx) => (
              <ItemCard
                key={item.id}
                index={idx}
                total={items.length}
                title={item.author}
                onMove={to => patch("testimonials", { items: moveItem(items, idx, to) })}
                onRemove={() => patch("testimonials", { items: items.filter((_, j) => j !== idx) })}
              >
                <Area ariaLabel="Depoimento" value={item.quote} onChange={v => setItem(idx, { quote: v })} placeholder="O que a pessoa disse" />
                <div className={se.pair}>
                  <Text ariaLabel="Nome" value={item.author} onChange={v => setItem(idx, { author: v })} placeholder="Nome" />
                  <Text ariaLabel="Resultado" value={item.credential ?? ""} onChange={v => setItem(idx, { credential: v })} placeholder="Resultado (960 no ENEM)" />
                </div>
              </ItemCard>
            ))}
            <button
              type="button"
              className={se.addBtn}
              onClick={() => {
                const nextItem: SiteTestimonialItem = { id: `t-${Date.now().toString(36)}`, quote: "", author: "" };
                patch("testimonials", { items: [...items, nextItem] });
              }}
            >
              <PlusIcon /> Adicionar depoimento
            </button>
          </>
        );
      }

      case "faq": {
        const items = page.faq.items;
        const setItem = (idx: number, value: Partial<SiteFaqItem>) =>
          patch("faq", { items: items.map((o, j) => (j === idx ? { ...o, ...value } : o)) });
        return (
          <>
            <ShowToggle checked={page.faq.enabled} onChange={v => patch("faq", { enabled: v })} />
            <Field label="Selo da seção">
              <Text value={page.faq.eyebrow} onChange={v => patch("faq", { eyebrow: v })} />
            </Field>
            <Field label="Título da seção">
              <Text value={page.faq.title} onChange={v => patch("faq", { title: v })} />
            </Field>
            {items.map((item, idx) => (
              <ItemCard
                key={item.id}
                index={idx}
                total={items.length}
                title={item.question}
                onMove={to => patch("faq", { items: moveItem(items, idx, to) })}
                onRemove={() => patch("faq", { items: items.filter((_, j) => j !== idx) })}
              >
                <Text ariaLabel="Pergunta" value={item.question} onChange={v => setItem(idx, { question: v })} placeholder="Pergunta" />
                <Area ariaLabel="Resposta" value={item.answer} onChange={v => setItem(idx, { answer: v })} placeholder="Resposta" />
              </ItemCard>
            ))}
            <button
              type="button"
              className={se.addBtn}
              onClick={() => {
                const nextItem: SiteFaqItem = { id: `faq-${Date.now().toString(36)}`, question: "", answer: "" };
                patch("faq", { items: [...items, nextItem] });
              }}
            >
              <PlusIcon /> Adicionar pergunta
            </button>
          </>
        );
      }

      case "posts":
        return (
          <>
            <ShowToggle checked={page.recentPosts.enabled} onChange={v => patch("recentPosts", { enabled: v })} />
            <p className={se.hint}>
              Mostra as capas dos últimos posts baixados no Estúdio. {recentPosts.length === 0 ? "Ainda não há posts baixados, então a seção fica escondida no site." : ""}
            </p>
            <Field label="Selo da seção">
              <Text value={page.recentPosts.eyebrow} onChange={v => patch("recentPosts", { eyebrow: v })} />
            </Field>
            <Field label="Título">
              <Text value={page.recentPosts.title} onChange={v => patch("recentPosts", { title: v })} />
            </Field>
            <Field label="Quantos posts mostrar">
              <select
                className={styles.select}
                value={page.recentPosts.limit}
                onChange={e => patch("recentPosts", { limit: Number(e.target.value) })}
              >
                {[2, 3, 4, 5, 6, 7, 8].map(n => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </Field>
          </>
        );

      case "contact":
        return (
          <>
            <Field label="Instagram">
              <Text value={page.contact.instagramHandle} onChange={v => patch("contact", { instagramHandle: v })} placeholder="@seuperfil" />
            </Field>
            <Field
              label="Número do WhatsApp (com DDD)"
              hint="Ex.: (11) 99999-8888 ou 5511999998888. Se ficar vazio, usa o número padrão de Identidade da Marca."
            >
              <Text
                value={page.contact.whatsappNumber ?? ""}
                onChange={v => {
                  const check = validateWhatsAppNumber(v);
                  patch("contact", {
                    whatsappNumber: v,
                    whatsappUrl: check.valid ? buildWhatsAppUrl(check.digits) : "",
                  });
                }}
                placeholder={brandWaCheck.valid ? `Padrão da marca: ${brandWaCheck.digits}` : "(11) 99999-8888"}
              />
            </Field>
            {!pageWaCheck.empty ? (
              pageWaCheck.valid ? (
                <p className={se.fieldGood} role="status">
                  Link gerado: <code>{buildWhatsAppUrl(pageWaCheck.digits)}</code>
                </p>
              ) : (
                <p className={se.fieldBad} role="alert">{pageWaCheck.error}</p>
              )
            ) : brandWaCheck.valid ? (
              <p className={se.fieldGood} role="status">
                Usando o WhatsApp da marca: <code>{buildWhatsAppUrl(brandWaCheck.digits)}</code> ·{" "}
                <Link href="/admin/marca">Alterar em Identidade</Link>
              </p>
            ) : (
              <p className={se.fieldWarn} role="status">
                Nenhum WhatsApp configurado. Botões de WhatsApp ficam ocultos até configurar um número aqui ou em{" "}
                <Link href="/admin/marca">Identidade da Marca</Link>.
              </p>
            )}
            {effectiveWhatsApp ? (
              <button
                type="button"
                className={`${styles.button} ${styles.small}`}
                onClick={() => {
                  updatePage(p => applyWhatsAppToPage(p, theme.whatsappNumber, { overwriteExistingWhatsApp: true }));
                  show("Botões de WhatsApp atualizados para usar o número padrão da página/marca.", "good");
                }}
              >
                Usar WhatsApp padrão em todos os botões
              </button>
            ) : null}
            <Field label="E-mail (opcional)">
              <Text type="email" value={page.contact.email} onChange={v => patch("contact", { email: v })} />
            </Field>
            <Field label="Assinatura do rodapé">
              <Text value={page.contact.footerNote} onChange={v => patch("contact", { footerNote: v })} />
            </Field>
            <div className={se.divider} />
            <span className={se.groupTitle}>No Google e ao compartilhar</span>
            <Field label="Título" hint="Se ficar vazio, usamos o título da capa.">
              <Text value={page.seo.title} onChange={v => patch("seo", { title: v })} />
            </Field>
            <Field label="Descrição" hint="Uma ou duas frases. Aparece abaixo do título no Google.">
              <Area value={page.seo.description} onChange={v => patch("seo", { description: v })} />
            </Field>
          </>
        );
    }
  }

  const deviceSwitch = (
    <div className={se.segmented} role="radiogroup" aria-label="Ver a prévia como">
      <button type="button" role="radio" aria-checked={device === "desktop"} onClick={() => setDevice("desktop")}>Computador</button>
      <button type="button" role="radio" aria-checked={device === "mobile"} onClick={() => setDevice("mobile")}>Celular</button>
    </div>
  );

  return (
    <div className={se.shell}>
      {/* Barra do topo: as ações da página ficam só aqui, como no Estúdio. */}
      <header className={se.top}>
        <div className={se.topLeft}>
          <Link href="/admin/site" className={se.backBtn}>
            <ArrowLeftIcon />
            <span className={se.hideSm}>Site</span>
          </Link>
          <input
            className={se.title}
            value={page.name}
            onChange={e => updatePage(p => ({ ...p, name: e.target.value }))}
            placeholder="Nome da página"
            aria-label="Nome da página"
          />
          {conflictError ? (
            <button type="button" className={se.saveError} title={conflictError} onClick={onReload}>
              Conflito entre abas · Recarregar
            </button>
          ) : saveError ? (
            <button type="button" className={se.saveError} title={saveError} onClick={() => void save()}>
              Falha ao salvar · Tentar de novo
            </button>
          ) : (
            <span className={se.status} role="status">{statusText}</span>
          )}
        </div>
        <div className={se.topRight}>
          <span className={se.hideMd}>{deviceSwitch}</span>
          <button type="button" className={`${styles.button} ${se.hideMd}`} onClick={() => setAiOpen(true)}>
            <SparkIcon /> Escrever com IA
          </button>
          <a href={liveHref} target="_blank" rel="noreferrer" className={`${styles.button} ${se.hideMd}`}>
            <ExternalIcon /> {liveLabel}
          </a>
          <button
            type="button"
            className={hasPublished && !hasDraftDiff ? styles.button : `${styles.button} ${styles.primary}`}
            disabled={saving || Boolean(conflictError)}
            onClick={() => void publishNow()}
          >
            {publishLabel}
          </button>
          <div className={se.menuWrap} ref={menuRef}>
            <button
              type="button"
              className={se.moreBtn}
              aria-label="Mais ações"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(o => !o)}
            >
              <MoreIcon />
            </button>
            {menuOpen ? (
              <div className={se.menu} role="menu">
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setAiOpen(true); }}>
                  <SparkIcon /> Escrever com IA
                </button>
                <a role="menuitem" href={liveHref} target="_blank" rel="noreferrer" onClick={() => setMenuOpen(false)}>
                  <ExternalIcon /> {liveLabel}
                </a>
                {hasPublished && hasDraftDiff ? (
                  <a role="menuitem" href={livePublicPath} target="_blank" rel="noreferrer" onClick={() => setMenuOpen(false)}>
                    <ExternalIcon /> Ver versão no ar
                  </a>
                ) : null}
                <button type="button" role="menuitem" disabled={saving || !dirty || Boolean(conflictError)} onClick={() => { setMenuOpen(false); void save(); }}>
                  Salvar rascunho agora
                </button>
                {hasPublished && hasDraftDiff ? (
                  <button type="button" role="menuitem" disabled={saving || Boolean(conflictError)} onClick={() => void discardDraft()}>
                    Descartar alterações do rascunho
                  </button>
                ) : null}
                {hasPublished ? (
                  <button type="button" role="menuitem" disabled={saving || Boolean(conflictError)} onClick={() => void unpublishNow()}>
                    Tirar do ar (voltar para rascunho)
                  </button>
                ) : null}
                <span className={se.menuNote}>Endereço: {publicSiteUrl(publicPath)}</span>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      {(leaveGuard.note || conflictError || whatsappAudit.hasIssues) ? (
        <div className={se.notice}>
          {leaveGuard.note}
          {conflictError ? (
            <div className={se.warnBanner} role="alert">
              <span>{conflictError}</span>
              <span className={se.warnActions}>
                <button type="button" className={`${styles.button} ${styles.small} ${styles.primary}`} onClick={onReload}>
                  Recarregar versão salva
                </button>
              </span>
            </div>
          ) : null}
          {whatsappAudit.hasIssues ? (
            <div className={se.warnBanner} role="alert">
              <span>
                {whatsappAudit.invalidPageNumber
                  ? whatsappAudit.invalidPageNumber
                  : `WhatsApp não configurado (${whatsappAudit.unconfiguredLocations.length} ${whatsappAudit.unconfiguredLocations.length === 1 ? "botão oculto" : "botões ocultos"} na página pública para evitar links quebrados).`}
              </span>
              <span className={se.warnActions}>
                <button
                  type="button"
                  className={`${styles.button} ${styles.small}`}
                  onClick={() => {
                    setSection("contact");
                    setMobileView("edit");
                  }}
                >
                  Configurar WhatsApp
                </button>
                <Link href="/admin/marca" className={`${styles.button} ${styles.small} ${styles.ghost}`}>
                  Configurar na Marca
                </Link>
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Celular: alterna entre editar e ver a prévia. */}
      <div className={se.mobileBar}>
        <div className={se.segmented} role="radiogroup" aria-label="Modo">
          <button type="button" role="radio" aria-checked={mobileView === "edit"} onClick={() => setMobileView("edit")}>Editar</button>
          <button type="button" role="radio" aria-checked={mobileView === "preview"} onClick={() => setMobileView("preview")}>Prévia</button>
        </div>
      </div>

      <div className={se.body} data-view={mobileView}>
        {/* Coluna de seções (como a coluna de ferramentas do Estúdio) */}
        <nav className={se.dock} aria-label="Seções da página">
          {SECTIONS.map(item => {
            const hidden = !sectionEnabled(page, item.id);
            return (
              <button
                key={item.id}
                type="button"
                className={se.dockTile}
                aria-pressed={section === item.id}
                onClick={() => setSection(item.id)}
                title={hidden ? `${item.title} (escondida)` : item.title}
              >
                {item.icon}
                <span>{item.label}</span>
                {hidden ? <i className={se.dockHidden} aria-label="escondida" /> : null}
              </button>
            );
          })}
        </nav>

        {/* Palco: a página de verdade, clicável para escolher a seção */}
        <section className={se.stage} aria-label="Prévia da página">
          <div className={se.stageHint}>
            <span>Clique numa parte da página para editar ali ao lado.</span>
            <span className={se.showMd}>{deviceSwitch}</span>
          </div>
          <div ref={frameRef} className={se.frame} data-device={device} style={{ maxWidth: device === "mobile" ? 392 : undefined }}>
            <div className={se.scaleBox} style={{ height: contentHeight ? contentHeight * scale : undefined }}>
              <div
                ref={previewRef}
                className={se.preview}
                data-active={section}
                onClickCapture={onPreviewClick}
                style={{ width: pageWidth, transform: scale < 1 ? `scale(${scale})` : undefined }}
              >
                <SitePageView page={page} theme={theme} recentPosts={recentPosts} isEditorPreview />
              </div>
            </div>
          </div>
        </section>

        {/* Coluna fixa de ajustes à direita */}
        <aside className={se.rail} aria-labelledby="site-section-title">
          <div className={se.railHead}>
            <span>Esta seção</span>
            <strong id="site-section-title">{current.title}</strong>
          </div>
          <div className={se.railBody}>{renderSection()}</div>
        </aside>
      </div>

      {aiOpen ? (
        <div className={se.overlay} role="dialog" aria-modal="true" aria-labelledby="site-ai-title" onClick={() => !aiBusy && setAiOpen(false)}>
          <form className={se.dialog} onClick={e => e.stopPropagation()} onSubmit={handleGenerateAi}>
            <div className={se.dialogHead}>
              <h2 id="site-ai-title">Escrever a página com IA</h2>
              <button type="button" className={se.iconBtn} aria-label="Fechar" onClick={() => !aiBusy && setAiOpen(false)}>
                <CloseIcon />
              </button>
            </div>
            <p className={se.hint}>
              A IA escreve capa, método, cursos, depoimentos, dúvidas e o texto do Google na voz da marca, como definida em Identidade. Fotos e links que você já colocou ficam como estão.
            </p>
            <Field label="O que esta página precisa destacar?">
              <Area
                value={aiBrief}
                onChange={setAiBrief}
                placeholder="Ex.: turma extensiva ENEM e Fuvest com correções semanais, início em março."
              />
            </Field>
            <div className={se.dialogActions}>
              <button type="button" className={`${styles.button} ${styles.ghost}`} disabled={aiBusy} onClick={() => setAiOpen(false)}>
                Cancelar
              </button>
              <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={aiBusy} aria-busy={aiBusy || undefined}>
                {aiBusy ? "Escrevendo…" : "Escrever textos"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {leaveGuard.dialog}
      <Toast toast={toast} onClose={clear} />
    </div>
  );
}

export default function AdminSiteEditor({ slug, publicBase }: { slug: string; publicBase?: string }) {
  const [page, setPage] = useState<SitePage | null | undefined>(undefined);
  const [recordMeta, setRecordMeta] = useState<SiteRecordMeta | null>(null);
  const [theme, setTheme] = useState<SocialTheme>(DEFAULT_SOCIAL_THEME);
  const [recentPosts, setRecentPosts] = useState<SitePostPreview[]>([]);
  const [loadError, setLoadError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [fetchVersion, setFetchVersion] = useState(0);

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
          draftRevision?: string;
          hasPublished?: boolean;
          hasUnpublishedChanges?: boolean;
          publishedAt?: string | null;
          record?: {
            draftRevision?: string;
            publishedDoc?: unknown | null;
            hasUnpublishedChanges?: boolean;
            publishedAt?: string | null;
          };
          theme?: SocialTheme | null;
          recentPosts?: SitePostPreview[];
          error?: string;
        } | null;
        if (!r.ok || !data?.page) throw new Error(data?.error || "Não foi possível abrir a página.");
        return data;
      })
      .then(data => {
        if (cancelled || !data?.page) return;
        const hasPublished = data.hasPublished ?? Boolean(data.record?.publishedDoc ?? data.page.published);
        const draftRevision = data.draftRevision || data.record?.draftRevision || data.page.updatedAt;
        const hasUnpublishedChanges =
          data.hasUnpublishedChanges ?? data.record?.hasUnpublishedChanges ?? !hasPublished;
        const publishedAt = data.publishedAt ?? data.record?.publishedAt ?? null;
        setPage(data.page);
        setRecordMeta({
          draftRevision,
          hasPublished,
          hasUnpublishedChanges,
          publishedAt,
        });
        if (data.theme) setTheme(data.theme);
        if (Array.isArray(data.recentPosts)) setRecentPosts(data.recentPosts);
        setFetchVersion(v => v + 1);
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
        <div className={se.center}>
          <div className={se.centerCard}>
            <strong>Não foi possível abrir esta página</strong>
            <p className={se.hint}>{loadError}</p>
            <div className={se.dialogActions}>
              <Link href="/admin/site" className={styles.button}>Voltar</Link>
              <button type="button" className={`${styles.button} ${styles.primary}`} onClick={() => setReloadTick(t => t + 1)}>
                Tentar de novo
              </button>
            </div>
          </div>
        </div>
      ) : page === undefined ? (
        <div className={se.center}>
          <Skeleton kind="text" label="Abrindo a página…" />
        </div>
      ) : page === null ? (
        <div className={se.center}>
          <div className={se.centerCard}>
            <strong>Página não encontrada</strong>
            <Link href="/admin/site" className={`${styles.button} ${styles.primary}`}>Voltar para Site</Link>
          </div>
        </div>
      ) : (
        <MediaProvider folder="site" slug={page.slug} source="social">
          <SiteEditorInner
            key={`${page.slug}-${fetchVersion}`}
            initialPage={page}
            initialRecord={
              recordMeta ?? {
                draftRevision: page.updatedAt,
                hasPublished: Boolean(page.published),
                hasUnpublishedChanges: !page.published,
                publishedAt: null,
              }
            }
            theme={theme}
            recentPosts={recentPosts}
            publicBase={publicBase}
            onReload={() => setReloadTick(t => t + 1)}
          />
        </MediaProvider>
      )}
    </AdminShell>
  );
}
