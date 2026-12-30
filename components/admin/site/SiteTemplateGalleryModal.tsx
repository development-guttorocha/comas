"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type { SiteDocumentV2, SitePilotStartMode } from "@/lib/site/schema";
import { withPreviewBrand } from "@/lib/site/switchTemplate";
import {
  buildSiteTemplateDocument,
  findSiteTemplate,
  SITE_ARCHETYPE_TEMPLATES,
  SITE_PILOT_TEMPLATES,
  SITE_TEMPLATES,
  type SiteTemplate,
} from "@/lib/site/templates";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import type { SocialTheme } from "@/lib/social/types";
import { CloseIcon } from "../icons";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import SiteTemplateThumb from "./SiteTemplateThumb";

export type SiteTemplateGallerySwitchOptions = {
  preserveContent: boolean;
  keepCurrentTheme: boolean;
};

type CommonProps = {
  open: boolean;
  theme?: SocialTheme | null;
  initialTemplateId?: string;
  initialBrandName?: string;
  /** Endereço já digitado (ex.: rascunho guardado depois de a sessão expirar). */
  initialSlug?: string;
  /** Aviso dentro do modal, acima do toast, com uma ação (ex.: entrar de novo). */
  notice?: { message: string; actionLabel: string; actionHref: string } | null;
  busy?: boolean;
  onClose: () => void;
};

export type SiteTemplateGalleryModalProps =
  | (CommonProps & {
      mode: "create";
      onConfirmCreate: (input: {
        template: SiteTemplate;
        name: string;
        slug?: string;
        startMode?: SitePilotStartMode;
      }) => void | Promise<void>;
    })
  | (CommonProps & {
      mode: "switch";
      currentDoc: SiteDocumentV2;
      onConfirmSwitch: (
        template: SiteTemplate,
        options: SiteTemplateGallerySwitchOptions,
      ) => void | Promise<void>;
    });

const CLASSIC_AND_BIO_TEMPLATES: ReadonlyArray<SiteTemplate> = [
  SITE_TEMPLATES[3]!,
  ...SITE_TEMPLATES.slice(0, 3),
];

const GALLERY_SECTIONS: ReadonlyArray<{
  id: string;
  title: string;
  subtitle: string;
  templates: ReadonlyArray<SiteTemplate>;
}> = [
  {
    id: "pilot",
    title: "Piloto · Caso único no celular",
    subtitle: "Um projeto completo com título, contexto, o que eu fiz, tela final inteira e contato.",
    templates: SITE_PILOT_TEMPLATES,
  },
  {
    id: "archetypes",
    title: "Arquétipos de estúdio",
    subtitle: "Estruturas completas para portfólio de design, estética, clínica ou academia.",
    templates: SITE_ARCHETYPE_TEMPLATES,
  },
  {
    id: "classics",
    title: "Clássicos & Links da Bio",
    subtitle: "Página curta para bio do Instagram e modelos clássicos por nicho.",
    templates: CLASSIC_AND_BIO_TEMPLATES,
  },
];

function defaultSelectedTemplateId(
  initialTemplateId?: string,
  currentTemplateId?: string,
): string {
  const fromInit = findSiteTemplate(initialTemplateId);
  if (fromInit) return fromInit.id;
  const fromCurrent = findSiteTemplate(currentTemplateId);
  if (fromCurrent) return fromCurrent.id;
  return SITE_PILOT_TEMPLATES[0]?.id ?? SITE_ARCHETYPE_TEMPLATES[0]?.id ?? SITE_TEMPLATES[0]!.id;
}

export default function SiteTemplateGalleryModal(props: SiteTemplateGalleryModalProps) {
  const {
    open,
    mode,
    theme,
    initialTemplateId,
    initialBrandName,
    initialSlug,
    notice,
    busy = false,
    onClose,
  } = props;
  const currentTemplateId = mode === "switch" ? props.currentDoc.templateId : undefined;
  const currentPageName = mode === "switch" ? props.currentDoc.name : "";

  const [selectedId, setSelectedId] = useState(() =>
    defaultSelectedTemplateId(initialTemplateId, currentTemplateId),
  );
  const [brandInput, setBrandInput] = useState(
    () => initialBrandName ?? currentPageName,
  );
  const [slugInput, setSlugInput] = useState(() => initialSlug ?? "");
  const [nameError, setNameError] = useState("");
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [preserveContent, setPreserveContent] = useState(true);
  const [keepCurrentTheme, setKeepCurrentTheme] = useState(false);

  const deferredBrand = useDeferredValue(brandInput.trim());
  const brandInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedId(defaultSelectedTemplateId(initialTemplateId, currentTemplateId));
    setBrandInput(initialBrandName ?? currentPageName);
    setSlugInput(initialSlug ?? "");
    setNameError("");
    setPreserveContent(true);
    setKeepCurrentTheme(false);
  }, [open, initialTemplateId, initialBrandName, initialSlug, currentTemplateId, currentPageName]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onClose]);

  const baseDocsById = useMemo(() => {
    const map = new Map<string, SiteDocumentV2>();
    for (const section of GALLERY_SECTIONS) {
      for (const template of section.templates) {
        map.set(
          template.id,
          buildSiteTemplateDocument(template, {
            slug: `modelo-${template.id}`,
            name: template.label,
            updatedAt: "2026-12-16T00:00:00.000Z",
          }),
        );
      }
    }
    return map;
  }, []);

  const previewDocsById = useMemo(() => {
    const map = new Map<string, SiteDocumentV2>();
    for (const [id, baseDoc] of baseDocsById.entries()) {
      map.set(id, deferredBrand ? withPreviewBrand(baseDoc, deferredBrand) : baseDoc);
    }
    return map;
  }, [baseDocsById, deferredBrand]);

  const previewTheme = useMemo<SocialTheme>(() => {
    const base = theme ?? DEFAULT_SOCIAL_THEME;
    if (!deferredBrand) return base;
    return { ...base, brandName: deferredBrand };
  }, [theme, deferredBrand]);

  if (!open) return null;

  const selectedTemplate =
    findSiteTemplate(selectedId) ??
    SITE_PILOT_TEMPLATES[0] ??
    SITE_ARCHETYPE_TEMPLATES[0] ??
    SITE_TEMPLATES[0]!;

  async function submitCreate(startMode?: SitePilotStartMode) {
    if (busy || props.mode !== "create") return;
    const cleanName = brandInput.trim();
    if (!cleanName) {
      setNameError("Informe o nome da sua página ou marca.");
      brandInputRef.current?.focus();
      return;
    }
    await props.onConfirmCreate({
      template: selectedTemplate,
      name: cleanName,
      slug: slugInput.trim() || undefined,
      ...(selectedTemplate.pilotFlow ? { startMode: startMode ?? "blank" } : {}),
    });
  }

  async function handleConfirm(event?: React.FormEvent) {
    event?.preventDefault();
    if (busy) return;
    if (props.mode === "create") {
      await submitCreate(selectedTemplate.pilotFlow ? "blank" : undefined);
      return;
    }

    await props.onConfirmSwitch(selectedTemplate, {
      preserveContent,
      keepCurrentTheme,
    });
  }

  const gridClass =
    viewport === "mobile"
      ? "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
      : "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="site-template-gallery-title"
      onClick={() => !busy && onClose()}
      className="fixed inset-0 z-50 grid place-items-center bg-comas-ink/50 p-3 backdrop-blur-[5px] sm:p-5"
    >
      <form
        onSubmit={handleConfirm}
        onClick={event => event.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-[1040px] flex-col overflow-hidden rounded-2xl border border-comas-border bg-comas-surface shadow-comas-float"
      >
        <div className="flex items-start justify-between gap-3 border-b border-comas-border bg-comas-surface-muted px-4 py-3.5 sm:px-5">
          <div className="grid gap-0.5">
            <h2 id="site-template-gallery-title" className="m-0 text-base font-bold text-comas-ink sm:text-lg">
              {mode === "switch" ? "Trocar modelo da página" : "Escolher modelo para a nova página"}
            </h2>
            <p className="m-0 text-xs text-comas-ink-muted">
              {mode === "switch"
                ? "Compare a dobra real dos modelos com o nome da sua página antes de aplicar no rascunho."
                : "Prévia real da primeira dobra: digite o nome da sua página ou marca e veja como ela fica em cada estilo."}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Fechar galeria de modelos"
            disabled={busy}
            onClick={onClose}
          >
            <CloseIcon />
          </Button>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-comas-border bg-comas-surface px-4 py-3 sm:px-5">
          <div className="flex min-w-0 flex-1 flex-wrap items-end gap-3">
            <label className="grid min-w-[220px] flex-1 gap-1">
              <span className="text-[11px] font-bold tracking-wide text-comas-ink-muted uppercase">
                Nome da sua página ou marca
              </span>
              <input
                ref={brandInputRef}
                type="text"
                value={brandInput}
                onChange={event => {
                  setBrandInput(event.target.value);
                  if (nameError) setNameError("");
                }}
                placeholder="Ex.: Estúdio Amora"
                className="h-9 rounded-xl border border-comas-border bg-comas-bg px-3 text-sm text-comas-ink outline-none focus:border-comas-ink focus:bg-comas-surface"
              />
              {nameError ? (
                <span className="text-xs font-medium text-comas-danger" role="alert">
                  {nameError}
                </span>
              ) : null}
            </label>

            {mode === "create" ? (
              <label className="grid w-full gap-1 sm:w-56">
                <span className="text-[11px] font-bold tracking-wide text-comas-ink-muted uppercase">
                  Endereço opcional (/p/...)
                </span>
                <input
                  type="text"
                  value={slugInput}
                  onChange={event => setSlugInput(event.target.value)}
                  placeholder="Ex.: estudio-amora"
                  className="h-9 rounded-xl border border-comas-border bg-comas-bg px-3 text-sm text-comas-ink outline-none focus:border-comas-ink focus:bg-comas-surface"
                />
              </label>
            ) : null}
          </div>

          <div
            role="radiogroup"
            aria-label="Tamanho da prévia dos modelos"
            className="inline-flex shrink-0 rounded-full bg-comas-surface-muted p-1"
          >
            <button
              type="button"
              role="radio"
              aria-checked={viewport === "desktop"}
              onClick={() => setViewport("desktop")}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewport === "desktop"
                  ? "bg-comas-surface text-comas-ink shadow-xs"
                  : "text-comas-ink-muted hover:text-comas-ink"
              }`}
            >
              Computador
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={viewport === "mobile"}
              onClick={() => setViewport("mobile")}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewport === "mobile"
                  ? "bg-comas-surface text-comas-ink shadow-xs"
                  : "text-comas-ink-muted hover:text-comas-ink"
              }`}
            >
              Ver no celular
            </button>
          </div>
        </div>

        <div className="grid flex-1 gap-6 overflow-y-auto bg-comas-bg p-4 sm:p-5">
          {GALLERY_SECTIONS.map(section => (
            <section key={section.id} className="grid gap-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="m-0 text-sm font-bold text-comas-ink">{section.title}</h3>
                <span className="text-xs text-comas-ink-muted">{section.subtitle}</span>
              </div>

              <div className={gridClass}>
                {section.templates.map(template => {
                  const isSelected = selectedId === template.id;
                  const isCurrent = mode === "switch" && currentTemplateId === template.id;
                  const previewDoc = previewDocsById.get(template.id)!;
                  const swatchSource = template.theme.useBrandPalette
                    ? (theme?.palette ?? template.theme.palette)
                    : template.theme.palette;
                  const usageLine = template.goodFor?.length
                    ? template.goodFor.slice(0, 3).join(" · ")
                    : template.nicheLabel;

                  return (
                    <button
                      key={template.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedId(template.id)}
                      className={`group flex flex-col overflow-hidden rounded-2xl border-2 bg-comas-surface text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-comas-ink ${
                        isSelected
                          ? "border-comas-ink shadow-comas-card ring-2 ring-comas-ink/10"
                          : "border-comas-border hover:-translate-y-0.5 hover:border-comas-border-strong hover:shadow-comas-sm"
                      }`}
                    >
                      <div className="relative w-full overflow-hidden border-b border-comas-border bg-comas-surface-muted">
                        {viewport === "mobile" ? (
                          <div className="mx-auto w-[190px] py-3">
                            <div className="overflow-hidden rounded-xl border border-comas-border shadow-xs">
                              <SiteTemplateThumb
                                doc={previewDoc}
                                theme={previewTheme}
                                viewport="mobile"
                                aspectRatio="9 / 14"
                              />
                            </div>
                          </div>
                        ) : (
                          <SiteTemplateThumb
                            doc={previewDoc}
                            theme={previewTheme}
                            viewport="desktop"
                            aspectRatio="16 / 10"
                          />
                        )}
                        {isCurrent ? (
                          <span className="absolute top-2.5 left-2.5 z-10">
                            <Badge tone="solid">Modelo atual</Badge>
                          </span>
                        ) : null}
                        {isSelected ? (
                          <span className="absolute top-2.5 right-2.5 z-10 rounded-full bg-comas-ink px-2.5 py-0.5 text-[11px] font-semibold text-comas-surface shadow-xs">
                            Selecionado
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-start justify-between gap-3 p-3.5">
                        <div className="grid min-w-0 gap-0.5">
                          <strong className="truncate text-sm font-bold text-comas-ink">
                            {template.label}
                          </strong>
                          <span className="truncate text-xs text-comas-ink-muted">{usageLine}</span>
                        </div>
                        <span
                          className="flex shrink-0 items-center gap-1 pt-0.5"
                          aria-label="Paleta recomendada"
                          title="Cores recomendadas do modelo"
                        >
                          {[swatchSource.background, swatchSource.primary, swatchSource.accent].map(
                            (color, idx) => (
                              <i
                                key={idx}
                                className="size-3.5 rounded-full border border-black/15"
                                style={{ backgroundColor: color }}
                              />
                            ),
                          )}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-comas-border bg-comas-surface px-4 py-3.5 sm:px-5">
          {mode === "switch" ? (
            <div className="grid gap-2">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs sm:text-[13px]">
                <label className="flex cursor-pointer items-center gap-2 font-medium text-comas-ink">
                  <input
                    type="radio"
                    name="site-template-swap-mode"
                    checked={preserveContent}
                    onChange={() => setPreserveContent(true)}
                    className="accent-comas-ink"
                  />
                  <span>
                    <strong>Manter meus textos, fotos e links</strong> (recomendado)
                  </span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-comas-ink-muted">
                  <input
                    type="radio"
                    name="site-template-swap-mode"
                    checked={!preserveContent}
                    onChange={() => setPreserveContent(false)}
                    className="accent-comas-ink"
                  />
                  <span>Aplicar textos e fotos de exemplo do modelo</span>
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-comas-ink-muted">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={keepCurrentTheme}
                    onChange={event => setKeepCurrentTheme(event.target.checked)}
                    className="accent-comas-ink"
                  />
                  <span>Manter minhas cores e fonte atuais</span>
                </label>
                <span>· Aplica só no rascunho e permite desfazer em 1 clique.</span>
              </div>
            </div>
          ) : selectedTemplate.pilotFlow ? (
            <p className="m-0 text-xs text-comas-ink-muted">
              Escolha começar com os campos vazios (reaproveitando marca e contato) ou editar um exemplo fictício marcado por campo.
            </p>
          ) : (
            <p className="m-0 text-xs text-comas-ink-muted">
              Nomes, textos e imagens são exemplos. Você troca tudo no rascunho antes de publicar.
            </p>
          )}

          {notice ? (
            <div
              role="alert"
              className="flex w-full flex-wrap items-center gap-3 rounded-xl border border-comas-danger bg-comas-surface px-3 py-2"
            >
              <p className="m-0 flex-1 text-sm font-medium text-comas-danger">{notice.message}</p>
              <a
                href={notice.actionHref}
                className="inline-flex h-9 items-center rounded-full bg-comas-ink px-4 text-sm font-semibold text-comas-surface no-underline"
              >
                {notice.actionLabel}
              </a>
            </div>
          ) : null}

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Button variant="ghost" onClick={onClose} disabled={busy}>
              Cancelar
            </Button>
            {mode === "create" && selectedTemplate.pilotFlow ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void submitCreate("sample")}
                >
                  {busy ? "Criando…" : "Editar um exemplo"}
                </Button>
                <Button type="submit" variant="primary" disabled={busy}>
                  {busy ? "Criando…" : "Começar com meu projeto"}
                </Button>
              </>
            ) : (
              <Button type="submit" variant="primary" disabled={busy}>
                {busy
                  ? mode === "switch"
                    ? "Aplicando…"
                    : "Criando…"
                  : mode === "switch"
                    ? `Aplicar ${selectedTemplate.label}`
                    : `Criar com ${selectedTemplate.label}`}
              </Button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
