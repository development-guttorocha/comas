"use client";
/* eslint-disable @next/next/no-img-element -- admin image thumbnails. */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import SitePageView, { type SitePostPreview } from "@/components/site/SitePageView";
import { publicPathForPage, type SitePage } from "@/lib/site/model";
import { projectV2ToV1Page } from "@/lib/site/migrate";
import { reconcileServerMutationState, type SiteMutationAction } from "@/lib/site/editorState";
import { canRedo, canUndo, createHistory, pushHistory, redoHistory, undoHistory } from "@/lib/site/history";
import {
  auditSitePublishReadiness,
  buildSitePublishChecklist,
  isPlaceholderBrandName,
  isPorDentroPilotDocument,
  validateSiteEmail,
  type SitePublishChecklistItem,
  type SitePublishIssue,
} from "@/lib/site/publishReadiness";
import {
  BLOCK_REGISTRY,
  ctaFieldPatch,
  cycleBlockVariant,
  duplicateBlock,
  insertBlock,
  moveBlock,
  readCtaField,
  removeBlock,
  reorderBlockById,
  setBlockAnchorId,
  setBlockSurface,
  setBlockVariant,
  splitBlockFields,
  toggleBlockHidden,
  variantsForDocument,
  type BlockFieldDef,
  type BlockFieldValues,
} from "@/lib/site/registry";
import {
  normalizeSiteDocumentV2,
  SITE_MAX_PROJECTS,
  SITE_THEME_PRESETS,
  stableDocumentFingerprint,
  type SiteBlock,
  type SiteBlockType,
  type SiteDocumentV2,
  type SiteFloatingCard,
  type SiteMediaRef,
  type SiteMotionLevel,
  type SiteNiche,
  type SitePageRecord,
  type SitePilotContactChannel,
  type SiteProjectItem,
  type SiteProjectPresentation,
  type SiteSurface,
  type SiteTrustBadge,
} from "@/lib/site/schema";
import { applySiteTemplateToDocument } from "@/lib/site/switchTemplate";
import { findSiteTemplate, type SiteTemplate } from "@/lib/site/templates";
import { applyThemePresetToConfig, resolveSiteThemeTokens, SITE_SURFACE_OPTIONS } from "@/lib/site/theme";
import { SITE_SWAP_UNDO_STORAGE_PREFIX } from "./AdminSiteList";
import SiteBlocksPanel, { type LeftPanelTab } from "./SiteBlocksPanel";
import SiteBlockCatalogModal from "./SiteBlockCatalogModal";
import { SiteCanvasInsertTrigger, SiteCanvasQuickBar } from "./SiteCanvasQuickBar";
import SiteTemplateGalleryModal, { type SiteTemplateGallerySwitchOptions } from "./SiteTemplateGalleryModal";
import { isContactOptedOut } from "@/lib/site/contactOptOut";
import { planBrandSwap, removeSampleBlocks, type BrandSwapExample } from "@/lib/site/brandSwap";
import SiteBrandSwapSheet from "./SiteBrandSwapSheet";
import SitePublishSheet from "./SitePublishSheet";
import { publicSiteUrl } from "@/lib/workspaces/sitePath";
import {
  applyWhatsAppToDocument,
  auditSiteDocumentWhatsApp,
  buildWhatsAppUrl,
  extractWhatsAppMessageFromUrl,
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
  GearIcon,
  ImageIcon,
  MoreIcon,
  PlusIcon,
  SparkIcon,
  TrashIcon,
  UpIcon,
} from "../icons";
import { MediaProvider, useMediaPicker } from "../MediaPicker";
import Skeleton from "../Skeleton";
import { useLeaveGuard } from "../useLeaveGuard";
import styles from "../admin.module.css";
import se from "./siteEditor.module.css";

function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const copy = [...list];
  const [moved] = copy.splice(from, 1);
  copy.splice(to, 0, moved!);
  return copy;
}

function Field({
  label,
  hint,
  isSample = false,
  fieldPath,
  children,
}: {
  label: string;
  hint?: string;
  isSample?: boolean;
  fieldPath?: string;
  children: ReactNode;
}) {
  return (
    <label className={styles.field} data-field-path={fieldPath}>
      <span className={se.labelRow}>
        <span className={se.label}>{label}</span>
        {isSample ? <span className={se.sampleBadge}>Exemplo fictício</span> : null}
      </span>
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

function FocalPointPicker({
  media,
  onChange,
}: {
  media: SiteMediaRef;
  onChange: (next: SiteMediaRef) => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const fx = media.focalPoint?.x ?? 50;
  const fy = media.focalPoint?.y ?? 50;
  const pos = `${fx}% ${fy}%`;

  const applyClientPoint = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect?.width || !rect.height) return;
    const x = Math.round(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)));
    const y = Math.round(Math.min(100, Math.max(0, ((clientY - rect.top) / rect.height) * 100)));
    onChange({ ...media, focalPoint: { x, y } });
  };

  return (
    <div className={se.focusBox}>
      <div className={se.themeHeadRow}>
        <span className={se.label}>Ponto de foco (evita cortar rostos)</span>
        {media.focalPoint ? (
          <button
            type="button"
            className={`${styles.button} ${styles.small} ${styles.ghost}`}
            onClick={() => onChange({ ...media, focalPoint: undefined })}
          >
            Centralizar
          </button>
        ) : null}
      </div>
      <div className={se.focusRow}>
        <div
          ref={stageRef}
          role="button"
          tabIndex={0}
          data-focus-picker="true"
          aria-label="Clique ou arraste para marcar o ponto de foco da imagem"
          className={se.focusPicker}
          onPointerDown={e => {
            draggingRef.current = true;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              /* synthetic pointer events */
            }
            applyClientPoint(e.clientX, e.clientY);
          }}
          onPointerMove={e => {
            if (draggingRef.current) applyClientPoint(e.clientX, e.clientY);
          }}
          onPointerUp={() => { draggingRef.current = false; }}
          onPointerCancel={() => { draggingRef.current = false; }}
          onKeyDown={e => {
            const step = 5;
            if (e.key === "ArrowLeft") { e.preventDefault(); onChange({ ...media, focalPoint: { x: Math.max(0, fx - step), y: fy } }); }
            if (e.key === "ArrowRight") { e.preventDefault(); onChange({ ...media, focalPoint: { x: Math.min(100, fx + step), y: fy } }); }
            if (e.key === "ArrowUp") { e.preventDefault(); onChange({ ...media, focalPoint: { x: fx, y: Math.max(0, fy - step) } }); }
            if (e.key === "ArrowDown") { e.preventDefault(); onChange({ ...media, focalPoint: { x: fx, y: Math.min(100, fy + step) } }); }
          }}
        >
          <img src={media.url} alt="" />
          <span className={se.focusDot} style={{ left: `${fx}%`, top: `${fy}%` }} />
        </div>
        <div className={se.focusPreviews} aria-hidden="true">
          <span className={se.focusWide}>
            <img src={media.url} alt="" style={{ objectPosition: pos }} />
          </span>
          <span className={se.focusTall}>
            <img src={media.url} alt="" style={{ objectPosition: pos }} />
          </span>
        </div>
      </div>
    </div>
  );
}

function VariantThumbIcon({ blockType, variantId }: { blockType: SiteBlockType; variantId: string }) {
  const stroke = "currentColor";
  if (blockType === "hero") {
    if (variantId === "cinema") {
      return (
        <svg viewBox="0 0 30 18" className={se.variantThumb} aria-hidden>
          <rect x="1" y="1" width="28" height="16" rx="2" fill={stroke} fillOpacity="0.16" stroke={stroke} strokeOpacity="0.5" />
          <rect x="4" y="11" width="14" height="3" rx="1" fill={stroke} fillOpacity="0.85" />
        </svg>
      );
    }
    if (variantId === "editorial") {
      return (
        <svg viewBox="0 0 30 18" className={se.variantThumb} aria-hidden>
          <rect x="7" y="3" width="16" height="3" rx="1" fill={stroke} fillOpacity="0.8" />
          <rect x="10" y="8" width="10" height="2" rx="1" fill={stroke} fillOpacity="0.4" />
          <rect x="6" y="12" width="18" height="4" rx="1" fill={stroke} fillOpacity="0.22" />
        </svg>
      );
    }
    if (variantId === "split_warm") {
      return (
        <svg viewBox="0 0 30 18" className={se.variantThumb} aria-hidden>
          <rect x="2" y="4" width="12" height="3" rx="1" fill={stroke} fillOpacity="0.8" />
          <rect x="2" y="9" width="10" height="2" rx="1" fill={stroke} fillOpacity="0.4" />
          <path d="M18 15V8a5 5 0 0 1 10 0v7z" fill={stroke} fillOpacity="0.25" stroke={stroke} strokeOpacity="0.45" />
        </svg>
      );
    }
    if (variantId === "split_card") {
      return (
        <svg viewBox="0 0 30 18" className={se.variantThumb} aria-hidden>
          <rect x="2" y="4" width="12" height="3" rx="1" fill={stroke} fillOpacity="0.8" />
          <rect x="17" y="2" width="11" height="14" rx="2" fill={stroke} fillOpacity="0.2" />
          <rect x="15" y="10" width="9" height="4" rx="1" fill={stroke} fillOpacity="0.7" />
        </svg>
      );
    }
    if (variantId === "editorial_fan") {
      return (
        <svg viewBox="0 0 30 18" className={se.variantThumb} aria-hidden>
          <rect x="4" y="2" width="22" height="3.5" rx="1" fill={stroke} fillOpacity="0.85" />
          <rect x="5" y="7" width="7" height="9" rx="1" transform="rotate(-10 8 11)" fill={stroke} fillOpacity="0.28" />
          <rect x="18" y="7" width="7" height="9" rx="1" transform="rotate(10 21 11)" fill={stroke} fillOpacity="0.28" />
          <rect x="11.5" y="6.5" width="7" height="9.5" rx="1" fill={stroke} fillOpacity="0.65" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 30 18" className={se.variantThumb} aria-hidden>
        <rect x="2" y="4" width="12" height="3" rx="1" fill={stroke} fillOpacity="0.8" />
        <rect x="2" y="9" width="9" height="2" rx="1" fill={stroke} fillOpacity="0.4" />
        <rect x="17" y="2" width="11" height="14" rx="2" fill={stroke} fillOpacity="0.25" />
      </svg>
    );
  }
  if (blockType === "content") {
    if (variantId === "bento") {
      return (
        <svg viewBox="0 0 30 18" className={se.variantThumb} aria-hidden>
          <rect x="2" y="2" width="26" height="6" rx="1.5" fill={stroke} fillOpacity="0.7" />
          <rect x="2" y="10" width="12" height="6" rx="1.5" fill={stroke} fillOpacity="0.22" />
          <rect x="16" y="10" width="12" height="6" rx="1.5" fill={stroke} fillOpacity="0.22" />
        </svg>
      );
    }
    if (variantId === "collage") {
      return (
        <svg viewBox="0 0 30 18" className={se.variantThumb} aria-hidden>
          <rect x="2" y="2" width="5" height="5" rx="1" fill={stroke} fillOpacity="0.25" />
          <rect x="23" y="11" width="5" height="5" rx="1" fill={stroke} fillOpacity="0.25" />
          <rect x="9" y="6" width="12" height="6" rx="1" fill={stroke} fillOpacity="0.75" />
        </svg>
      );
    }
    if (variantId === "manifesto") {
      return (
        <svg viewBox="0 0 30 18" className={se.variantThumb} aria-hidden>
          <rect x="2" y="2" width="26" height="14" rx="2" fill={stroke} fillOpacity="0.85" />
          <rect x="5" y="5" width="11" height="2.5" rx="1" fill="#ffffff" fillOpacity="0.9" />
          <rect x="18" y="5" width="6" height="2.5" rx="1.25" fill="#ffffff" fillOpacity="0.55" />
          <rect x="5" y="10" width="19" height="2.5" rx="1" fill="#ffffff" fillOpacity="0.75" />
        </svg>
      );
    }
    if (variantId === "process_stack") {
      return (
        <svg viewBox="0 0 30 18" className={se.variantThumb} aria-hidden>
          <rect x="3" y="4" width="18" height="11" rx="1.5" transform="rotate(-6 12 9)" fill={stroke} fillOpacity="0.22" />
          <rect x="7" y="3" width="18" height="11" rx="1.5" fill={stroke} fillOpacity="0.5" />
          <rect x="9" y="6" width="7" height="5" rx="1" fill="#ffffff" fillOpacity="0.8" />
        </svg>
      );
    }
  }
  if (blockType === "gallery") {
    if (variantId === "compare") {
      return (
        <svg viewBox="0 0 30 18" className={se.variantThumb} aria-hidden>
          <rect x="2" y="2" width="26" height="14" rx="2" fill={stroke} fillOpacity="0.2" />
          <line x1="15" y1="2" x2="15" y2="16" stroke={stroke} strokeWidth="1.5" />
        </svg>
      );
    }
    if (variantId === "showcase_rail") {
      return (
        <svg viewBox="0 0 30 18" className={se.variantThumb} aria-hidden>
          <rect x="2" y="2" width="26" height="14" rx="2" fill={stroke} fillOpacity="0.85" />
          <circle cx="17" cy="9" r="4" fill="#ffffff" fillOpacity="0.4" />
          <rect x="9" y="5" width="7" height="8" rx="1" fill="#ffffff" fillOpacity="0.9" />
        </svg>
      );
    }
  }
  if (blockType === "offers") {
    if (variantId === "showcase") {
      return (
        <svg viewBox="0 0 30 18" className={se.variantThumb} aria-hidden>
          <rect x="2" y="2" width="7.5" height="10" rx="1" fill={stroke} fillOpacity="0.3" />
          <rect x="11.25" y="2" width="7.5" height="10" rx="1" fill={stroke} fillOpacity="0.3" />
          <rect x="20.5" y="2" width="7.5" height="10" rx="1" fill={stroke} fillOpacity="0.3" />
          <rect x="9" y="14" width="12" height="2" rx="1" fill={stroke} fillOpacity="0.8" />
        </svg>
      );
    }
    if (variantId === "accordion_list") {
      return (
        <svg viewBox="0 0 30 18" className={se.variantThumb} aria-hidden>
          <line x1="3" y1="4" x2="27" y2="4" stroke={stroke} strokeWidth="1.5" strokeOpacity="0.7" />
          <line x1="3" y1="9" x2="27" y2="9" stroke={stroke} strokeWidth="1.5" strokeOpacity="0.5" />
          <line x1="3" y1="14" x2="27" y2="14" stroke={stroke} strokeWidth="1.5" strokeOpacity="0.35" />
        </svg>
      );
    }
  }
  if (blockType === "contact" && variantId === "poster") {
    return (
      <svg viewBox="0 0 30 18" className={se.variantThumb} aria-hidden>
        <rect x="2" y="2" width="26" height="14" rx="2" fill={stroke} fillOpacity="0.32" />
        <rect x="6" y="6" width="18" height="4" rx="1" fill={stroke} fillOpacity="0.85" />
        <rect x="10" y="12" width="10" height="2.5" rx="1.25" fill={stroke} fillOpacity="0.65" />
      </svg>
    );
  }
  if (variantId === "list" || variantId === "single") {
    return (
      <svg viewBox="0 0 30 18" className={se.variantThumb} aria-hidden>
        <rect x="3" y="3" width="24" height="3" rx="1" fill={stroke} fillOpacity="0.7" />
        <rect x="3" y="8" width="24" height="3" rx="1" fill={stroke} fillOpacity="0.3" />
        <rect x="3" y="13" width="24" height="3" rx="1" fill={stroke} fillOpacity="0.3" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 30 18" className={se.variantThumb} aria-hidden>
      <rect x="2" y="3" width="12" height="12" rx="1.5" fill={stroke} fillOpacity="0.25" />
      <rect x="16" y="3" width="12" height="12" rx="1.5" fill={stroke} fillOpacity="0.25" />
    </svg>
  );
}

function BlockTogglesField({
  path,
  label,
  values,
  blockVariant,
  onChange,
  fieldKey,
}: {
  path: string;
  label: string;
  values: BlockFieldValues;
  blockVariant?: string;
  onChange: (patch: BlockFieldValues, field?: string) => void;
  fieldKey: string;
}) {
  const trustBadge = values.trustBadge as SiteTrustBadge | undefined;
  const floatingCard = values.floatingCard as SiteFloatingCard | undefined;

  if (path === "__heroToggles") {
    const showFloatingToggle =
      blockVariant === "cinema" || blockVariant === "split_card" || Boolean(floatingCard);
    const floatEnabled = Boolean(floatingCard && floatingCard.enabled !== false);
    const showStepsToggle = blockVariant === "cinema" || Array.isArray(values.steps);
    const stepsEnabled = Array.isArray(values.steps) && values.showStepBar !== false;
    const trustEnabled = Boolean(trustBadge && trustBadge.enabled !== false);

    return (
      <fieldset className={se.item}>
        <legend className={se.label}>{label}</legend>

        {showFloatingToggle ? (
          <>
            <label className={se.check}>
              <input
                type="checkbox"
                checked={floatEnabled}
                onChange={e =>
                  onChange(
                    {
                      floatingCard: {
                        eyebrow: floatingCard?.eyebrow ?? "Destaque",
                        title: floatingCard?.title ?? "Próxima turma ou protocolo",
                        ...(floatingCard?.image ? { image: floatingCard.image } : {}),
                        enabled: e.target.checked,
                      },
                    },
                    `${fieldKey}.floatingCard`,
                  )
                }
              />
              Cartão flutuante na capa
            </label>
            {floatEnabled && floatingCard ? (
              <div className={se.pair}>
                <Field label="Selo do cartão" fieldPath="floatingCard.eyebrow">
                  <Text
                    value={floatingCard.eyebrow}
                    onChange={eyebrow =>
                      onChange({ floatingCard: { ...floatingCard, eyebrow } }, `${fieldKey}.floatEyebrow`)
                    }
                  />
                </Field>
                <Field label="Título do cartão" fieldPath="floatingCard.title">
                  <Text
                    value={floatingCard.title}
                    onChange={title =>
                      onChange({ floatingCard: { ...floatingCard, title } }, `${fieldKey}.floatTitle`)
                    }
                  />
                </Field>
              </div>
            ) : null}
          </>
        ) : null}

        {showStepsToggle ? (
          <>
            <label className={se.check}>
              <input
                type="checkbox"
                checked={stepsEnabled}
                onChange={e =>
                  onChange(
                    {
                      showStepBar: e.target.checked,
                      ...(e.target.checked && (!Array.isArray(values.steps) || values.steps.length === 0)
                        ? { steps: ["Etapa 1", "Etapa 2", "Etapa 3", "Etapa 4"] }
                        : {}),
                    },
                    `${fieldKey}.stepBar`,
                  )
                }
              />
              Barra de passos na base
            </label>
            {stepsEnabled ? (
              <Field label="Passos (um por linha)" fieldPath="steps">
                <Area
                  value={Array.isArray(values.steps) ? values.steps.join("\n") : ""}
                  onChange={next =>
                    onChange(
                      { steps: next.split("\n").map(s => s.trim()).filter(Boolean).slice(0, 6) },
                      `${fieldKey}.steps`,
                    )
                  }
                />
              </Field>
            ) : null}
          </>
        ) : null}

        <label className={se.check}>
          <input
            type="checkbox"
            checked={trustEnabled}
            onChange={e =>
              onChange(
                {
                  trustBadge: {
                    metric: trustBadge?.metric || "+120 atendimentos (exemplo)",
                    label: trustBadge?.label || "acompanhamento personalizado",
                    ...(trustBadge?.avatars ? { avatars: trustBadge.avatars } : {}),
                    enabled: e.target.checked,
                  },
                },
                `${fieldKey}.trustBadge`,
              )
            }
          />
          Selo de confiança (avatares + número)
        </label>
        {trustEnabled && trustBadge ? (
          <div className={se.pair}>
            <Field label="Destaque numérico" fieldPath="trustBadge.metric">
              <Text
                value={trustBadge.metric}
                onChange={metric =>
                  onChange({ trustBadge: { ...trustBadge, metric } }, `${fieldKey}.trustMetric`)
                }
              />
            </Field>
            <Field label="Texto de apoio" fieldPath="trustBadge.label">
              <Text
                value={trustBadge.label}
                onChange={lbl =>
                  onChange({ trustBadge: { ...trustBadge, label: lbl } }, `${fieldKey}.trustLabel`)
                }
              />
            </Field>
          </div>
        ) : null}
      </fieldset>
    );
  }

  if (path === "__contentToggles") {
    const wmEnabled = values.showWatermark !== false && Boolean(values.watermark);
    const trustEnabled = Boolean(trustBadge && trustBadge.enabled !== false);
    return (
      <fieldset className={se.item}>
        <legend className={se.label}>{label}</legend>
        <label className={se.check}>
          <input
            type="checkbox"
            checked={wmEnabled}
            onChange={e =>
              onChange(
                {
                  showWatermark: e.target.checked,
                  ...(e.target.checked && !values.watermark ? { watermark: "MARCA" } : {}),
                },
                `${fieldKey}.watermarkToggle`,
              )
            }
          />
          Marca d&apos;água sutil no fundo
        </label>
        {wmEnabled ? (
          <Field label="Palavra da marca d'água">
            <Text
              value={typeof values.watermark === "string" ? values.watermark : ""}
              onChange={watermark => onChange({ watermark }, `${fieldKey}.watermark`)}
            />
          </Field>
        ) : null}

        <label className={se.check}>
          <input
            type="checkbox"
            checked={trustEnabled}
            onChange={e =>
              onChange(
                {
                  trustBadge: {
                    metric: trustBadge?.metric || "4,9 ★ (exemplo)",
                    label: trustBadge?.label || "clientes acompanhados",
                    ...(trustBadge?.avatars ? { avatars: trustBadge.avatars } : {}),
                    enabled: e.target.checked,
                  },
                },
                `${fieldKey}.trustBadge`,
              )
            }
          />
          Selo de confiança
        </label>
        {trustEnabled && trustBadge ? (
          <div className={se.pair}>
            <Field label="Destaque numérico" fieldPath="trustBadge.metric">
              <Text
                value={trustBadge.metric}
                onChange={metric =>
                  onChange({ trustBadge: { ...trustBadge, metric } }, `${fieldKey}.trustMetric`)
                }
              />
            </Field>
            <Field label="Texto de apoio" fieldPath="trustBadge.label">
              <Text
                value={trustBadge.label}
                onChange={lbl =>
                  onChange({ trustBadge: { ...trustBadge, label: lbl } }, `${fieldKey}.trustLabel`)
                }
              />
            </Field>
          </div>
        ) : null}
      </fieldset>
    );
  }

  return null;
}

function DocProjectsField({
  label,
  projects,
  onChangeProjects,
}: {
  label: string;
  projects: ReadonlyArray<SiteProjectItem>;
  onChangeProjects: (next: SiteProjectItem[]) => void;
}) {
  const pickMedia = useMediaPicker();
  const atLimit = projects.length >= SITE_MAX_PROJECTS;

  return (
    <fieldset className={se.group}>
      <legend className={se.label}>{label}</legend>
      <p className={se.hint}>
        Capa e exposição usam a mesma coleção ({projects.length} de {SITE_MAX_PROJECTS} projetos). O primeiro projeto abre a capa; reordenar atualiza as duas vistas.
      </p>
      {projects.map((proj, index) => (
        <div className={se.item} key={proj.id}>
          <div className={se.itemHead}>
            <strong className={se.itemTitle}>{proj.title || `Projeto ${index + 1}`}</strong>
            <ListActions
              label={proj.title || `Projeto ${index + 1}`}
              index={index}
              total={projects.length}
              onMove={to => onChangeProjects(moveItem([...projects], index, to))}
              onRemove={() => onChangeProjects(projects.filter(item => item.id !== proj.id))}
            />
          </div>
          <Field label="Nome do projeto">
            <Text
              value={proj.title}
              placeholder="Ex.: Identidade Sonora"
              onChange={title =>
                onChangeProjects(projects.map(p => (p.id === proj.id ? { ...p, title } : p)))
              }
            />
          </Field>
          <div className={se.pair}>
            <Field label="Categoria">
              <Text
                value={proj.category ?? ""}
                placeholder="Ex.: Identidade visual"
                onChange={category =>
                  onChangeProjects(projects.map(p => (p.id === proj.id ? { ...p, category } : p)))
                }
              />
            </Field>
            <Field label="Ano">
              <Text
                value={proj.year ?? ""}
                placeholder="Ex.: 2026"
                onChange={year =>
                  onChangeProjects(projects.map(p => (p.id === proj.id ? { ...p, year } : p)))
                }
              />
            </Field>
          </div>
          <Field label="Apresentação na exposição">
            <select
              className={styles.input}
              value={proj.presentation ?? "image"}
              onChange={e =>
                onChangeProjects(
                  projects.map(p =>
                    p.id === proj.id
                      ? { ...p, presentation: e.target.value as SiteProjectPresentation }
                      : p,
                  ),
                )
              }
            >
              <option value="image">Imagem padrão</option>
              <option value="disc">Disco e capa</option>
              <option value="book">Livro em perspectiva</option>
              <option value="posters">Tríptico de cartazes</option>
            </select>
          </Field>
          <fieldset className={se.item}>
            <legend className={se.label}>Imagem do projeto</legend>
            <div className={se.photoRow}>
              {proj.image?.url ? (
                <img className={se.photoThumb} src={proj.image.url} alt="" />
              ) : (
                <span className={se.photoEmpty}>
                  <ImageIcon />
                </span>
              )}
              <div className={se.photoActions}>
                <button
                  type="button"
                  className={styles.button}
                  onClick={async () => {
                    const url = await pickMedia(proj.image?.url);
                    if (url) {
                      onChangeProjects(
                        projects.map(p =>
                          p.id === proj.id
                            ? {
                                ...p,
                                image:
                                  url === p.image?.url
                                    ? p.image
                                    : { ...p.image, url, alt: p.image?.alt ?? "", focalPoint: undefined },
                              }
                            : p,
                        ),
                      );
                    }
                  }}
                >
                  {proj.image?.url ? "Trocar imagem" : "Escolher imagem"}
                </button>
                {proj.image?.url ? (
                  <button
                    type="button"
                    className={styles.button}
                    onClick={() =>
                      onChangeProjects(
                        projects.map(p => (p.id === proj.id ? { ...p, image: undefined } : p)),
                      )
                    }
                  >
                    Remover imagem
                  </button>
                ) : null}
              </div>
            </div>
            {proj.image?.url ? (
              <>
                <FocalPointPicker
                  media={proj.image}
                  onChange={nextMedia =>
                    onChangeProjects(
                      projects.map(p => (p.id === proj.id ? { ...p, image: nextMedia } : p)),
                    )
                  }
                />
                <Field label="Enquadramento">
                  <select
                    className={styles.input}
                    value={proj.imageFit ?? "contain"}
                    onChange={e =>
                      onChangeProjects(
                        projects.map(p =>
                          p.id === proj.id
                            ? { ...p, imageFit: e.target.value as "contain" | "cover" }
                            : p,
                        ),
                      )
                    }
                  >
                    <option value="contain">Imagem inteira (sem cortar)</option>
                    <option value="cover">Preencher o quadro</option>
                  </select>
                </Field>
                <Field label="Descrição alternativa da imagem">
                  <Text
                    value={proj.image.alt ?? ""}
                    onChange={alt =>
                      onChangeProjects(
                        projects.map(p =>
                          p.id === proj.id && p.image
                            ? { ...p, image: { ...p.image, alt } }
                            : p,
                        ),
                      )
                    }
                  />
                </Field>
              </>
            ) : null}
          </fieldset>
          <Field label="Texto do projeto">
            <Area
              value={proj.description ?? ""}
              placeholder="Conte em poucas linhas a ideia e o resultado do projeto."
              onChange={description =>
                onChangeProjects(projects.map(p => (p.id === proj.id ? { ...p, description } : p)))
              }
            />
          </Field>
        </div>
      ))}
      {atLimit ? (
        <p className={se.fieldWarn} role="status">
          Limite de {SITE_MAX_PROJECTS} projetos atingido. Remova um projeto para adicionar outro.
        </p>
      ) : null}
      <button
        type="button"
        className={se.addBtn}
        disabled={atLimit}
        onClick={() => {
          if (projects.length >= SITE_MAX_PROJECTS) return;
          const id = generateClientRevision() ?? `proj-${Date.now()}`;
          onChangeProjects([
            ...projects,
            {
              id,
              title: `Novo projeto ${projects.length + 1}`,
              category: "",
              year: String(new Date().getFullYear()),
              presentation: "image",
              imageFit: "contain",
              description: "",
            },
          ]);
        }}
      >
        <PlusIcon /> Adicionar projeto
      </button>
    </fieldset>
  );
}

function BlockFields({
  fields, values, posts, effectiveWhatsApp, onChange, prefix = "", blockVariant, docNiche, projects = [], motionLevel = "expressive", onChangeProjects, onChangeMotionLevel, sampleFieldPaths, relativePathPrefix = "",
}: {
  fields: readonly BlockFieldDef[];
  values: BlockFieldValues;
  posts: SitePostPreview[];
  effectiveWhatsApp: string;
  onChange: (patch: BlockFieldValues, field?: string) => void;
  prefix?: string;
  blockVariant?: string;
  docNiche?: SiteNiche;
  projects?: ReadonlyArray<SiteProjectItem>;
  motionLevel?: SiteMotionLevel;
  onChangeProjects?: (next: SiteProjectItem[]) => void;
  onChangeMotionLevel?: (next: SiteMotionLevel) => void;
  sampleFieldPaths?: ReadonlySet<string>;
  relativePathPrefix?: string;
}) {
  const pickMedia = useMediaPicker();
  const hasSamplePrefix = (pathKey: string) => {
    if (!sampleFieldPaths?.size) return false;
    const full = `${relativePathPrefix}${pathKey}`;
    if (sampleFieldPaths.has(full)) return true;
    for (const candidate of sampleFieldPaths) {
      if (candidate.startsWith(`${full}.`)) return true;
    }
    return false;
  };

  return fields.map(field => {
    const override = blockVariant ? field.variantOverrides?.[blockVariant] : undefined;
    const { path, kind } = field;
    const label = override?.label ?? field.label;
    const hint = override?.hint ?? field.hint;
    const placeholder = override?.placeholder ?? field.placeholder;
    if (field.visibleWhen && values[field.visibleWhen.path] !== field.visibleWhen.equals) return null;
    const value = values[path];
    const fieldKey = prefix + path;
    const fullFieldPath = `${relativePathPrefix}${path}`;
    const isFieldSample = hasSamplePrefix(path);
    const typeText = (next: string) => onChange({ [path]: next }, fieldKey);
    let input: ReactNode;

    switch (kind) {
      case "text":
      case "map_url":
        input = <Text value={typeof value === "string" ? value : ""} placeholder={placeholder} onChange={typeText} />;
        break;
      case "textarea":
        input = <Area value={typeof value === "string" ? value : ""} placeholder={placeholder} onChange={typeText} />;
        break;
      case "tags":
        input = <Area value={Array.isArray(value) ? value.join("\n") : ""} placeholder="Um por linha" onChange={next => onChange({ [path]: next.split("\n") }, fieldKey)} />;
        break;
      case "select":
        input = (
          <select className={styles.input} value={String(value ?? field.options?.[0]?.value ?? "")}
            onChange={e => onChange({ [path]: path === "limit" ? Number(e.target.value) : e.target.value })}>
            {field.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        );
        break;
      case "project_select":
        input = (
          <select
            className={styles.input}
            value={typeof value === "string" ? value : ""}
            onChange={e => onChange({ [path]: e.target.value || undefined }, fieldKey)}
          >
            <option value="">Sem vínculo específico</option>
            {projects.map(p => (
              <option key={p.id} value={p.id}>
                {p.title || p.id}
              </option>
            ))}
          </select>
        );
        break;
      case "doc_projects":
        if (!onChangeProjects) return null;
        return (
          <DocProjectsField
            key={path}
            label={label}
            projects={projects}
            onChangeProjects={onChangeProjects}
          />
        );
      case "motion_level":
        if (!onChangeMotionLevel) return null;
        return (
          <div key={path} className={se.group}>
            <span className={se.label}>{label}</span>
            <div className={se.segmentedFull} role="radiogroup" aria-label={label}>
              {(
                [
                  ["expressive", "Expressivo"],
                  ["subtle", "Sutil"],
                  ["off", "Desligado"],
                ] as ReadonlyArray<readonly [SiteMotionLevel, string]>
              ).map(([level, optLabel]) => (
                <button
                  key={level}
                  type="button"
                  role="radio"
                  aria-checked={motionLevel === level}
                  onClick={() => onChangeMotionLevel(level)}
                >
                  {optLabel}
                </button>
              ))}
            </div>
          </div>
        );
      case "checkbox": {
        const checked = path === "frameless" && blockVariant === "showcase" ? value !== false : Boolean(value);
        return (
          <label key={path} className={se.check}>
            <input type="checkbox" checked={checked} onChange={e => onChange({ [path]: e.target.checked })} />
            <span>{label}</span>
          </label>
        );
      }
      case "block_toggles":
        return (
          <BlockTogglesField
            key={path}
            path={path}
            label={label}
            values={values}
            blockVariant={blockVariant}
            onChange={onChange}
            fieldKey={fieldKey}
          />
        );
      case "cta": {
        const cta = readCtaField(field, values);
        return (
          <fieldset key={path} className={se.item} data-field-path={fullFieldPath}>
            <legend className={se.label}>{label}</legend>
            <Field label="Texto do botão" fieldPath={`${fullFieldPath}.label`}>
              <Text value={cta.label} onChange={label => onChange(ctaFieldPatch(field, { ...cta, label }), fieldKey + ".label")} />
            </Field>
            <Field label="Endereço do botão" fieldPath={`${fullFieldPath}.href`}>
              <Text value={cta.href} onChange={href => onChange(ctaFieldPatch(field, { ...cta, ...updateCtaHrefValue(cta, href) }), fieldKey + ".href")} />
            </Field>
            <WhatsAppCtaControls
              href={cta.href}
              whatsappMessage={cta.whatsappMessage}
              defaultMessage={field.defaultMessage ?? "Olá! Vim pelo site e gostaria de mais informações."}
              effectiveWhatsApp={effectiveWhatsApp}
              messageAriaLabel={`Mensagem de WhatsApp de ${label}`}
              onUpdate={next => onChange(ctaFieldPatch(field, { ...cta, ...next }), fieldKey + ".whatsapp")}
            />
          </fieldset>
        );
      }
      case "media": {
        const media = value as SiteMediaRef | undefined;
        return (
          <fieldset key={path} className={se.item} data-field-path={fullFieldPath}>
            <legend className={se.labelRow}>
              <span className={se.label}>{label}</span>
              {isFieldSample ? <span className={se.sampleBadge}>Exemplo fictício</span> : null}
            </legend>
            {hint ? <p className={se.hint}>{hint}</p> : null}
            <div className={se.photoRow}>
              {media?.url ? <img className={se.photoThumb} src={media.url} alt="" /> : <span className={se.photoEmpty}><ImageIcon /></span>}
              <div className={se.photoActions}>
                <button type="button" className={styles.button} onClick={async () => {
                  const url = await pickMedia(media?.url);
                  if (url) {
                    const cleanAlt =
                      media?.alt && /\(exemplo\)/i.test(media.alt) ? "" : (media?.alt ?? "");
                    onChange({ [path]: url === media?.url ? media : { ...media, url, alt: cleanAlt, focalPoint: undefined } });
                  }
                }}>{media?.url ? "Trocar imagem" : "Escolher imagem"}</button>
                {media?.url ? (
                  <button type="button" className={`${styles.button} ${styles.small}`} onClick={async () => {
                    const mobileUrl = await pickMedia(media.mobileUrl);
                    if (mobileUrl) onChange({ [path]: { ...media, mobileUrl } });
                  }}>{media.mobileUrl ? "Trocar foto do celular" : "Foto do celular"}</button>
                ) : null}
                {media?.url && media.mobileUrl ? (
                  <button type="button" className={`${styles.button} ${styles.small} ${styles.ghost}`} onClick={() => {
                    const rest = { ...media };
                    delete rest.mobileUrl;
                    onChange({ [path]: rest });
                  }}>Usar a mesma foto</button>
                ) : null}
                {media?.url && !field.required ? <button type="button" className={styles.button} onClick={() => onChange({ [path]: undefined })}>Remover imagem</button> : null}
              </div>
            </div>
            {media?.url ? (
              <>
                <FocalPointPicker
                  media={media}
                  onChange={nextMedia => onChange({ [path]: nextMedia }, fieldKey + ".focalPoint")}
                />
                <label className={se.check}>
                  <input type="checkbox" checked={Boolean(media.decorative)} onChange={e => onChange({ [path]: { ...media, decorative: e.target.checked } })} />
                  Imagem decorativa
                </label>
                {!media.decorative ? <Field label="Descrição da imagem"><Text value={media.alt ?? ""} onChange={alt => onChange({ [path]: { ...media, alt } }, fieldKey + ".alt")} /></Field> : null}
              </>
            ) : null}
          </fieldset>
        );
      }
      case "studio_posts": {
        const selected: string[] = Array.isArray(value) ? value : [];
        const chosen = selected.map(id => posts.find(post => post.id === id) ?? { id, title: "Post indisponível" });
        return (
          <fieldset key={path} className={se.item}>
            <legend className={se.label}>{label}</legend>
            {hint ? <p className={se.hint}>{hint}</p> : null}
            {chosen.map((post, index) => (
              <div className={se.itemHead} key={post.id}>
                <span className={se.itemTitle}>{post.title}</span>
                <ListActions label={post.title} index={index} total={chosen.length}
                  onMove={to => onChange({ [path]: moveItem(selected, index, to) })}
                  onRemove={() => onChange({ [path]: selected.filter(id => id !== post.id) })} />
              </div>
            ))}
            <StudioPostPicker posts={posts.filter(post => !selected.includes(post.id))} onAdd={id => onChange({ [path]: [...selected, id] })} />
          </fieldset>
        );
      }
      case "list": {
        const items: Array<BlockFieldValues & { id: string }> = Array.isArray(value) ? value : [];
        const itemLabel = field.itemLabel ?? "Item";
        return (
          <fieldset key={path} className={se.group} data-field-path={fullFieldPath}>
            <legend className={se.labelRow}>
              <span className={se.label}>{label}</span>
              {isFieldSample ? <span className={se.sampleBadge}>Exemplo fictício</span> : null}
            </legend>
            {items.map((item, index) => {
              const title = item[field.itemTitlePath ?? ""];
              const name = typeof title === "string" && title ? title : `${itemLabel} ${index + 1}`;
              const itemRelPrefix = `${fullFieldPath}.${item.id}.`;
              const itemHasSample = hasSamplePrefix(`${path}.${item.id}`);
              return (
                <div className={se.item} key={item.id}>
                  <div className={se.itemHead}>
                    <span className={se.labelRow}>
                      <strong className={se.itemTitle}>{name}</strong>
                      {itemHasSample ? <span className={se.sampleBadge}>Exemplo fictício</span> : null}
                    </span>
                    <ListActions label={name} index={index} total={items.length}
                      onMove={to => onChange({ [path]: moveItem(items, index, to) })}
                      onRemove={() => onChange({ [path]: items.filter(entry => entry.id !== item.id) })} />
                  </div>
                  <BlockFields
                    fields={field.itemFields ?? []} values={item} posts={posts} effectiveWhatsApp={effectiveWhatsApp}
                    blockVariant={blockVariant} docNiche={docNiche} projects={projects} motionLevel={motionLevel}
                    prefix={`${fieldKey}.${item.id}.`}
                    sampleFieldPaths={sampleFieldPaths}
                    relativePathPrefix={itemRelPrefix}
                    onChange={(patch, nestedKey) => onChange({
                      [path]: items.map(entry => entry.id === item.id ? { ...entry, ...patch } : entry),
                    }, nestedKey)}
                  />
                </div>
              );
            })}
            <button type="button" className={se.addBtn} onClick={async () => {
              const id = generateClientRevision() ?? String(Date.now());
              const requiresPhoto = field.itemFields?.some(itemField => itemField.required);
              const url = requiresPhoto ? await pickMedia() : undefined;
              if (requiresPhoto && !url) return;
              onChange({ [path]: [...items, { id, ...field.newItem, ...(url ? { image: { url, alt: "" } } : {}) }] });
            }}><PlusIcon /> {field.addLabel ?? "Adicionar item"}</button>
          </fieldset>
        );
      }
    }

    return (
      <Field key={path} label={label} hint={hint} isSample={isFieldSample} fieldPath={fullFieldPath}>
        {input}
      </Field>
    );
  });
}

function StudioPostPicker({ posts, onAdd }: { posts: SitePostPreview[]; onAdd: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const found = posts.filter(post => normalize(post.title).includes(normalize(query.trim())));
  return (
    <>
      <input type="search" className={styles.input} aria-label="Buscar post pelo título" placeholder="Buscar pelo título" value={query} onChange={e => setQuery(e.target.value)} />
      <select className={styles.input} aria-label="Adicionar post" value="" onChange={e => {
        if (e.target.value) onAdd(e.target.value);
      }}>
        <option value="">{found.length > 0 ? `Adicionar post (${found.length})` : "Nenhum post encontrado"}</option>
        {found.map(post => <option key={post.id} value={post.id}>{post.title}</option>)}
      </select>
    </>
  );
}

function ListActions({ label, index, total, onMove, onRemove }: {
  label: string;
  index: number;
  total: number;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  return (
    <span className={se.itemActions}>
      <button type="button" className={se.iconBtn} aria-label={`Subir ${label}`} disabled={index === 0} onClick={() => onMove(index - 1)}><UpIcon /></button>
      <button type="button" className={se.iconBtn} aria-label={`Descer ${label}`} disabled={index === total - 1} onClick={() => onMove(index + 1)}><DownIcon /></button>
      <button type="button" className={se.iconBtn} aria-label={`Remover ${label}`} onClick={onRemove}><TrashIcon /></button>
    </span>
  );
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
  initialDoc,
  initialRecord,
  theme,
  recentPosts,
  publicBase,
  onReload,
}: {
  initialDoc: SiteDocumentV2;
  initialRecord: SiteRecordMeta;
  theme: SocialTheme;
  recentPosts: SitePostPreview[];
  publicBase?: string;
  onReload: () => void;
}) {
  const [editVersion, setEditVersion] = useState(0);  const editVersionRef = useRef(0);
  useEffect(() => {
    editVersionRef.current = editVersion;
  }, [editVersion]);
  const draftRevisionRef = useRef(initialRecord.draftRevision);
  const saveChainRef = useRef<Promise<boolean>>(Promise.resolve(true));
  const lostRevisionRef = useRef<string | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const historyRef = useRef(createHistory(initialDoc));
  const [history, setHistory] = useState(() => createHistory(initialDoc));
  useEffect(() => {
    historyRef.current = history;
  }, [history]);
  const doc = history.present;
  const [savedSnapshot, setSavedSnapshot] = useState(initialDoc);
  const [savedRevision, setSavedRevision] = useState(initialRecord.draftRevision || initialDoc.updatedAt);
  const [hasPublished, setHasPublished] = useState(initialRecord.hasPublished);
  const [hasUnpublishedChanges, setHasUnpublishedChanges] = useState(initialRecord.hasUnpublishedChanges);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [conflictError, setConflictError] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(initialDoc.blocks[0]?.id ?? null);
  const [leftTab, setLeftTab] = useState<LeftPanelTab>("blocks");
  const [catalog, setCatalog] = useState<{ after: string | null } | null>(null);
  const activeBlock = selectedId === null ? undefined : doc.blocks.find(b => b.id === selectedId) ?? doc.blocks[0];
  const activeId = activeBlock?.id;
  const selection = activeBlock ? { kind: "block" as const, blockId: activeBlock.id } : { kind: "settings" as const };
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [menuOpen, setMenuOpen] = useState(false);
  const [themePopoverOpen, setThemePopoverOpen] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [showAllVariants, setShowAllVariants] = useState(false);
  const [showAllIssues, setShowAllIssues] = useState(false);
  const [publishSheetOpen, setPublishSheetOpen] = useState(false);
  const [publishedSuccessUrl, setPublishedSuccessUrl] = useState<string | null>(null);
  const [publishError, setPublishError] = useState("");
  const [pendingFocusField, setPendingFocusField] = useState<string | null>(null);
  const railBodyRef = useRef<HTMLDivElement>(null);
  // Which text the AI dialog rewrites: the whole page or one block.
  const [aiTarget, setAiTarget] = useState<{ blockId?: string } | null>(null);
  const [aiBrief, setAiBrief] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const pickMedia = useMediaPicker();
  const { toast, show, clear } = useToast();
  const router = useRouter();
  const [brandSwapOpen, setBrandSwapOpen] = useState(false);
  const [useBrandColors, setUseBrandColors] = useState(true);
  const [removedNotice, setRemovedNotice] = useState("");
  const brandSwapPlan = useMemo(() => planBrandSwap(doc, theme, { useBrandColors }), [doc, theme, useBrandColors]);
  const closeBrandSwap = useCallback(() => setBrandSwapOpen(false), []);

  // "Revisar exemplos" na lista de páginas chega aqui já pedindo a folha.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("revisar") !== "exemplos") return;
    setBrandSwapOpen(true);
    url.searchParams.delete("revisar");
    window.history.replaceState(window.history.state, "", url);
  }, []);

  const setEditorHistory = useCallback((next: typeof history) => {
    historyRef.current = next;
    setHistory(next);
  }, []);

  const editHistory = useCallback((next: typeof history) => {
    if (next === historyRef.current) return;
    setEditorHistory(next);
    setEditVersion(v => v + 1);
    setSaveError("");
    setDirty(true);
  }, [setEditorHistory]);

  const updateDoc = useCallback((updater: (prev: SiteDocumentV2) => SiteDocumentV2, coalesceKey?: string) => {
    setHistory(current => {
      const next = pushHistory(current, updater(current.present), { coalesceKey });
      return next === current ? current : next;
    });
    setEditVersion(v => v + 1);
    setSaveError("");
    setDirty(true);
  }, []);

  const patch = <K extends "contact" | "seo" | "header" | "floatingWhatsApp">(key: K, value: Partial<SiteDocumentV2[K]>, field: string) =>
    updateDoc(prev => ({ ...prev, [key]: { ...prev[key], ...value } }), `${key}:${field}`);

  const applyServerState = useCallback((
    record: SitePageRecord,
    action: SiteMutationAction,
    versionAtStart: number,
    dirtyAtStart: boolean,
  ) => {
    draftRevisionRef.current = record.draftRevision;
    setHasPublished(Boolean(record.publishedDoc));
    setHasUnpublishedChanges(record.hasUnpublishedChanges);
    setSavedSnapshot(record.draftDoc);
    setSavedRevision(record.draftRevision);
    setConflictError("");
    const current = historyRef.current;
    const result = reconcileServerMutationState({
      action,
      currentDoc: current.present,
      serverDoc: record.draftDoc,
      dirtyAtStart,
      currentDirty: dirtyAtStart,
      editVersionAtStart: versionAtStart,
      currentEditVersion: editVersionRef.current,
    });
    if (result.syncedWithServer) {
      if (action === "discard_draft") setEditorHistory(createHistory(result.doc));
      else if (action === "publish" || stableDocumentFingerprint(result.doc) === stableDocumentFingerprint(current.present)) {
        setEditorHistory({ ...current, present: result.doc });
      }
    }
    setDirty(result.dirty);
  }, [setEditorHistory]);

  const runMutation = useCallback(
    (
      action: SiteMutationAction,
      options?: {
        silent?: boolean;
        successMessage?: string;
        extraBody?: Record<string, unknown>;
        onError?: (message: string) => void;
      },
    ): Promise<boolean> => {
      const target = historyRef.current.present;
      const versionAtStart = editVersionRef.current;
      const run = saveChainRef.current.then(async () => {
        setSaving(true);
        setSaveError("");
        try {
          const send = async () => {
            const nextRevision = generateClientRevision();
            try {
              return await api<{ record: SitePageRecord }>("/api/social/site", {
                method: "POST",
                body: {
                  action,
                  slug: target.slug,
                  ...(action === "save_draft" || action === "publish" ? { doc: target } : {}),
                  baseRevision: draftRevisionRef.current,
                  nextRevision,
                  ...(options?.extraBody ?? {}),
                },
              });
            } catch (err) {
              // Without an answer from the server this save may have gone through: remember its revision.
              if (!(err as { status?: number })?.status) lostRevisionRef.current = nextRevision ?? null;
              throw err;
            }
          };
          const data = await send().catch(async (err: unknown) => {
            const lost = lostRevisionRef.current;
            if ((err as { status?: number })?.status !== 409 || !lost) throw err;
            const server = await api<{ draftRevision?: string }>(
              `/api/social/site?slug=${encodeURIComponent(target.slug)}`,
            ).catch(() => null);
            // The "other tab" was this one: the server holds the save whose answer never arrived.
            if (server?.draftRevision !== lost) throw err;
            draftRevisionRef.current = lost;
            return send();
          });
          lostRevisionRef.current = null;
          applyServerState(data.record, action, versionAtStart, dirty);
          if (!options?.silent) {
            show(options?.successMessage ?? "Rascunho salvo.", "good");
          }
          return true;
        } catch (err) {
          const status = (err as { status?: number })?.status;
          const message = err instanceof Error ? err.message : "Erro ao salvar página.";
          options?.onError?.(message);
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
    [applyServerState, dirty, show],
  );

  const save = useCallback(
    (silent = false): Promise<boolean> =>
      runMutation("save_draft", { silent, successMessage: "Rascunho salvo." }),
    [runMutation],
  );

  // Quiet autosave after 1.6s without typing, strictly into `draft_doc`.
  useEffect(() => {
    if (!dirty || saving || saveError || conflictError || aiBusy) return;
    const timer = window.setTimeout(() => void save(true), 1600);
    return () => window.clearTimeout(timer);
  }, [aiBusy, conflictError, dirty, doc, save, saveError, saving]);

  const leaveGuard = useLeaveGuard<SiteDocumentV2>({
    id: `site:v2:${doc.slug}`,
    dirty,
    value: doc,
    base: savedRevision,
    restore: "offer",
    onRestore: restored => {
      updateDoc(() => restored);
    },
    onDiscard: () => {
      setEditVersion(v => v + 1);
      setEditorHistory(createHistory(savedSnapshot));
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
  const frameReady = frameWidth > 0;
  useEffect(() => {
    if (!frameReady) return;
    const root = previewRef.current;
    const scroller = frameRef.current;
    const target = [...(root?.querySelectorAll<HTMLElement>("[data-site-block-id]") ?? [])]
      .find(el => el.dataset.siteBlockId === activeId);
    if (!root || !scroller || !target) return;
    const behavior = firstScrollRef.current ? "auto" : "smooth";
    firstScrollRef.current = false;
    const top = target.getBoundingClientRect().top - root.getBoundingClientRect().top;
    scroller.scrollTo({ top: Math.max(0, top - 16), behavior });
  }, [activeId, device, frameReady, mobileView]);

  // ⌘Z / ⇧⌘Z outside text fields, like the Estúdio; inside a field the browser undoes the typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.repeat || e.defaultPrevented || e.key.toLowerCase() !== "z") return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest("dialog[open], [role=dialog], textarea, select, input:not([type=checkbox])")) return;
      e.preventDefault();
      editHistory(e.shiftKey ? redoHistory(historyRef.current) : undoHistory(historyRef.current));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editHistory]);

  // The "…" menu and theme popover close on Esc or a click outside, like the Estúdio's.
  const menuRef = useRef<HTMLDivElement>(null);
  const themePopoverRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen && !themePopoverOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setThemePopoverOpen(false);
      }
    };
    const onDown = (e: PointerEvent) => {
      if (menuOpen && !menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
      if (themePopoverOpen && !themePopoverRef.current?.contains(e.target as Node)) setThemePopoverOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [menuOpen, themePopoverOpen]);

  useEffect(() => {
    setShowAllVariants(false);
  }, [activeId]);

  useEffect(() => {
    if (!pendingFocusField) return;
    const container = railBodyRef.current;
    if (!container) return;
    const timer = window.setTimeout(() => {
      const candidates = [...container.querySelectorAll<HTMLElement>("[data-field-path]")];
      const exactMatch = candidates.find(el => (el.dataset.fieldPath ?? "") === pendingFocusField);
      const match =
        exactMatch ??
        candidates
          .filter(el => {
            const fp = el.dataset.fieldPath ?? "";
            return Boolean(fp) && pendingFocusField.startsWith(`${fp}.`);
          })
          .sort((a, b) => (b.dataset.fieldPath?.length ?? 0) - (a.dataset.fieldPath?.length ?? 0))[0];
      if (match) {
        match.scrollIntoView({ behavior: "smooth", block: "center" });
        const focusable =
          match.tagName === "LABEL"
            ? match.querySelector<HTMLElement>(
                "input:not([disabled]), textarea:not([disabled]), select:not([disabled])",
              )
            : match.querySelector<HTMLElement>(
                "button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled])",
              );
        focusable?.focus();
      }
      setPendingFocusField(null);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [pendingFocusField, selectedId, mobileView]);

  const swapToastShownRef = useRef(false);
  useEffect(() => {
    if (swapToastShownRef.current || typeof window === "undefined") return;
    const key = `${SITE_SWAP_UNDO_STORAGE_PREFIX}${initialDoc.slug}`;
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return;
    swapToastShownRef.current = true;
    window.sessionStorage.removeItem(key);
    try {
      const parsed = JSON.parse(raw) as {
        prevDoc?: SiteDocumentV2;
        templateLabel?: string;
        hiddenExtraCount?: number;
        hiddenExtraBlockIds?: string[];
        truncatedProjectsCount?: number;
        createdAt?: number;
      };
      if (
        parsed.prevDoc &&
        typeof parsed.createdAt === "number" &&
        Date.now() - parsed.createdAt <= 30_000 &&
        stableDocumentFingerprint(parsed.prevDoc) !== stableDocumentFingerprint(historyRef.current.present)
      ) {
        setEditorHistory({
          past: [parsed.prevDoc],
          present: historyRef.current.present,
          future: [],
        });
        const label = parsed.templateLabel || "novo modelo";
        const newHiddenCount = Array.isArray(parsed.hiddenExtraBlockIds)
          ? parsed.hiddenExtraBlockIds.length
          : (parsed.hiddenExtraCount ?? 0);
        const extra =
          newHiddenCount > 0
            ? ` ${newHiddenCount} ${newHiddenCount === 1 ? "bloco guardado como oculto" : "blocos guardados como ocultos"}.`
            : "";
        const truncatedNote =
          parsed.truncatedProjectsCount && parsed.truncatedProjectsCount > 0
            ? ` A coleção exibiu os primeiros ${SITE_MAX_PROJECTS} itens; ${parsed.truncatedProjectsCount} ${parsed.truncatedProjectsCount === 1 ? "item restante continua salvo na galeria oculta" : "itens restantes continuam salvos na galeria oculta"}.`
            : "";
        show(`Modelo alterado para ${label} no rascunho.${extra}${truncatedNote}`, "good", {
          action: {
            label: "Desfazer",
            onClick: () => {
              editHistory(undoHistory(historyRef.current));
              clear();
            },
          },
        });
      }
    } catch {
      /* ignore invalid swap history */
    }
  }, [clear, editHistory, initialDoc.slug, setEditorHistory, show]);

  function openPublishSheet() {
    setMenuOpen(false);
    setPublishedSuccessUrl(null);
    setPublishError("");
    setPublishSheetOpen(true);
  }

  async function confirmPublish({ confirmSamples }: { confirmSamples: boolean }) {
    setPublishError("");
    const ok = await runMutation("publish", {
      successMessage: `Página publicada em ${publicSiteUrl(publicPathForPage(historyRef.current.present.slug, publicBase))}.`,
      extraBody: { confirmSamples },
      onError: setPublishError,
    });
    if (ok) {
      const url = publicSiteUrl(publicPathForPage(historyRef.current.present.slug, publicBase));
      setPublishedSuccessUrl(url);
      setPublishSheetOpen(true);
    }
  }

  function focusChecklistItem(item: SitePublishChecklistItem) {
    setPublishSheetOpen(false);
    if (item.target === "brand") {
      router.push("/admin/marca");
      return;
    }
    if (item.blockId) {
      selectBlock(item.blockId);
      if (item.fieldPath) setPendingFocusField(item.fieldPath);
      return;
    }
    setSelectedId(null);
    setMobileView("edit");
    if (item.fieldPath) setPendingFocusField(item.fieldPath);
  }

  function openBrandSwap() {
    setMenuOpen(false);
    setPublishSheetOpen(false);
    setRemovedNotice("");
    setUseBrandColors(true);
    setBrandSwapOpen(true);
  }

  function applyBrandSwap() {
    const plan = planBrandSwap(historyRef.current.present, theme, { useBrandColors });
    updateDoc(() => plan.nextDoc);
    setBrandSwapOpen(false);
    const count = plan.changedBlockCount;
    const applied = count > 0 ? `Marca aplicada em ${count} ${count === 1 ? "bloco" : "blocos"}` : "Marca aplicada";
    const pending = plan.examples.length;
    const review = pending > 0 ? ` · ${pending} ${pending === 1 ? "exemplo" : "exemplos"} para revisar` : "";
    show(`${applied}${review}`, "good", {
      action: {
        label: "Desfazer",
        onClick: () => {
          editHistory(undoHistory(historyRef.current));
          clear();
        },
      },
    });
  }

  function editExample(example: BrandSwapExample) {
    setBrandSwapOpen(false);
    selectBlock(example.blockId);
    if (example.fieldPath) setPendingFocusField(example.fieldPath);
  }

  function removeExamples(blockIds: string[]) {
    const next = removeSampleBlocks(historyRef.current.present, blockIds);
    const removed = historyRef.current.present.blocks.length - next.blocks.length;
    if (removed === 0) return;
    updateDoc(() => next);
    if (blockIds.includes(selectedId ?? "")) setSelectedId(next.blocks[0]?.id ?? null);
    setRemovedNotice(removed === 1 ? "1 bloco removido." : `${removed} blocos removidos.`);
  }

  function undoRemoveExamples() {
    editHistory(undoHistory(historyRef.current));
    setRemovedNotice("");
  }

  function togglePublishWithoutContact(next: boolean) {
    updateDoc(prev => {
      const copy = { ...prev };
      if (next) copy.publishWithoutContact = true;
      else {
        delete copy.publishWithoutContact;
        // No piloto a mesma escolha também pode vir do seletor de canal.
        if (copy.pilot?.contactChannel === "none") {
          copy.pilot = { ...copy.pilot };
          delete copy.pilot.contactChannel;
        }
      }
      return copy;
    });
  }

  async function unpublishNow() {
    setMenuOpen(false);
    await runMutation("unpublish", {
      successMessage: "A página foi tirada do ar e voltou para rascunho.",
    });
  }

  async function discardDraft() {
    setMenuOpen(false);
    const question = hasPublished
      ? "Descartar todas as alterações não publicadas e voltar exatamente à versão que está no ar?"
      : "Descartar as alterações e restaurar o conteúdo inicial deste modelo?";
    if (!window.confirm(question)) return;
    await runMutation("discard_draft", {
      successMessage: "Rascunho descartado.",
    });
  }

  async function handleGenerateAi(e: React.FormEvent) {
    e.preventDefault();
    setAiBusy(true);
    const version = editVersionRef.current;
    try {
      const data = await api<{ doc: SiteDocumentV2 }>("/api/social/site", {
        method: "POST",
        body: { action: "generate", doc, brief: aiBrief, blockId: aiTarget?.blockId },
      });
      if (version !== editVersionRef.current) {
        show("A página mudou enquanto o texto era gerado. Gere novamente para usar a versão atual.", "bad");
        return;
      }
      updateDoc(prev => ({ ...prev, seo: data.doc.seo, blocks: data.doc.blocks }));
      setAiTarget(null);
      show(aiTarget?.blockId ? "Textos novos neste bloco. Revise antes de publicar." : "Textos novos na página. Revise antes de publicar.", "good");
    } catch (err) {
      show(err);
    } finally {
      setAiBusy(false);
    }
  }

  function selectBlock(id: string) {
    setSelectedId(id);
    setMobileView("edit");
  }

  function onPreviewClick(event: React.MouseEvent<HTMLDivElement>) {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("a, summary")) event.preventDefault();
    const id = target?.closest<HTMLElement>("[data-site-block-id]")?.dataset.siteBlockId;
    if (id) setSelectedId(id);
  }

  function addBlock(type: SiteBlockType, after: string | null) {
    const result = insertBlock(historyRef.current.present, type, { afterBlockId: after });
    if (!result.inserted) return;
    updateDoc(() => result.doc);
    selectBlock(result.block.id);
  }

  const page = projectV2ToV1Page(doc, hasPublished);
  const aiBlock = doc.blocks.find(block => block.id === aiTarget?.blockId);
  const publicPath = publicPathForPage(doc.slug, publicBase);
  // Always through preview when publicBase is absent so the signed-in workspace renders on any domain.
  const previewPath = `${publicPath}?preview=1`;
  const livePublicPath = publicPath;
  const hasDraftDiff = hasUnpublishedChanges || dirty;
  const needsPreview = !hasPublished || hasDraftDiff;
  const liveHref = needsPreview ? previewPath : livePublicPath;
  const liveLabel = needsPreview ? "Ver prévia" : "Ver no site";
  const statusText = conflictError || saveError
    ? ""
    : saving
      ? "Salvando rascunho…"
      : dirty
        ? "Rascunho com alterações pendentes"
        : hasPublished && hasUnpublishedChanges
          ? "Rascunho salvo · alterações pendentes"
          : hasPublished
            ? "Publicado"
            : "✓ Rascunho salvo";
  const publishLabel = hasPublished
    ? hasDraftDiff
      ? "Publicar alterações"
      : "Publicada ✓"
    : "Publicar";
  const multipleCovers = doc.blocks.filter(block => block.type === "hero" && !block.hidden).length > 1;
  const isPilot = isPorDentroPilotDocument(doc);
  const publishReadiness = auditSitePublishReadiness(doc, {
    brandName: theme.brandName,
    brandWhatsApp: theme.whatsappNumber,
  });
  const publishChecklist = buildSitePublishChecklist(doc, {
    brandName: theme.brandName,
    brandWhatsApp: theme.whatsappNumber,
  });
  const exampleBlockCount = brandSwapPlan.examples.length;
  const canSwapBrand = exampleBlockCount > 0 || brandSwapPlan.changes.some(change => change.key !== "theme");
  const exampleSummary =
    exampleBlockCount > 0
      ? `${exampleBlockCount} ${exampleBlockCount === 1 ? "bloco ainda tem" : "blocos ainda têm"} textos de exemplo.`
      : "";
  const blockingPilotIssues = publishReadiness.issues.filter(
    issue =>
      issue.reason === "missing_required" ||
      issue.reason === "hidden_required" ||
      issue.reason === "invalid_contact",
  );
  const whatsappAudit = auditSiteDocumentWhatsApp(doc, theme.whatsappNumber);
  const showWhatsAppWarning =
    !isPilot &&
    whatsappAudit.hasIssues &&
    (!isContactOptedOut(doc) || Boolean(whatsappAudit.invalidPageNumber));
  const effectiveWhatsApp = isPilot
    ? publishReadiness.contact.channel === "whatsapp"
      ? publishReadiness.contact.effectiveWhatsApp
      : ""
    : whatsappAudit.effectiveNumber;
  const pageWaCheck = validateWhatsAppNumber(doc.contact.whatsappNumber);
  const brandWaCheck = validateWhatsAppNumber(theme.whatsappNumber);
  const emailCheck = validateSiteEmail(doc.contact.email);
  const resolvedEditorTheme = resolveSiteThemeTokens(doc.theme, theme);
  const currentTemplateLabel = findSiteTemplate(doc.templateId)?.label ?? "Clássico";
  const currentThemeLabel = doc.theme.useBrandPalette
    ? "Identidade da marca"
    : SITE_THEME_PRESETS.find(preset => preset.id === doc.theme.presetId)?.label ?? "Personalizado";

  const pilotHiddenBlocks = (() => {
    if (!isPilot) return [];
    const trackedIds = new Set<string>([
      ...(doc.pilot?.lastSwitchHiddenBlockIds ?? []),
      ...publishReadiness.hiddenRequiredBlockIds,
    ]);
    return doc.blocks.filter(block => block.hidden && trackedIds.has(block.id));
  })();

  const issueBlockIds = (() => {
    const ids = new Set<string>();
    for (const issue of publishReadiness.issues) {
      if (issue.blockId) ids.add(issue.blockId);
    }
    return ids;
  })();

  const activeBlockSampleFields = (() => {
    const paths = new Set<string>();
    if (!isPilot || !activeBlock) return paths;
    for (const issue of publishReadiness.issues) {
      if (issue.reason === "sample" && issue.blockId === activeBlock.id) {
        paths.add(issue.fieldPath);
      }
    }
    return paths;
  })();

  function pilotBlockFriendlyName(block: SiteBlock): string {
    if (block.id === "contexto") return "Contexto";
    if (block.id === "contribuicao") return "Contribuição (O que eu fiz)";
    if (block.id === "galeria") return "Tela final (Galeria)";
    if (block.id === "capa") return "Capa (Título do caso)";
    if (block.type === "content" && block.props.title.trim()) return block.props.title.trim();
    return BLOCK_REGISTRY[block.type].label;
  }

  function restoreHiddenBlock(blockId: string) {
    updateDoc(prev => {
      const nextBlocks = prev.blocks.map(b => (b.id === blockId ? { ...b, hidden: false } : b));
      if (!prev.pilot?.lastSwitchHiddenBlockIds?.length) {
        return { ...prev, blocks: nextBlocks };
      }
      const remaining = prev.pilot.lastSwitchHiddenBlockIds.filter(id => id !== blockId);
      const nextPilot = { ...prev.pilot };
      if (remaining.length > 0) nextPilot.lastSwitchHiddenBlockIds = remaining;
      else {
        delete nextPilot.lastSwitchHiddenBlockIds;
        delete nextPilot.lastSwitchTemplateLabel;
      }
      return { ...prev, blocks: nextBlocks, pilot: nextPilot };
    });
    selectBlock(blockId);
  }

  function restoreAllHiddenBlocks(blockIds: string[]) {
    const idSet = new Set(blockIds);
    updateDoc(prev => {
      const nextBlocks = prev.blocks.map(b => (idSet.has(b.id) ? { ...b, hidden: false } : b));
      if (!prev.pilot) return { ...prev, blocks: nextBlocks };
      const nextPilot = { ...prev.pilot };
      delete nextPilot.lastSwitchHiddenBlockIds;
      delete nextPilot.lastSwitchTemplateLabel;
      return { ...prev, blocks: nextBlocks, pilot: nextPilot };
    });
    if (blockIds[0]) selectBlock(blockIds[0]);
  }

  function focusPilotIssue(issue: SitePublishIssue) {
    if (issue.blockId) {
      selectBlock(issue.blockId);
      setPendingFocusField(issue.fieldPath);
      return;
    }
    setSelectedId(null);
    setMobileView("edit");
    setPendingFocusField(issue.fieldPath);
  }

  const hasContactOrBrandIssue = isPilot
    ? publishReadiness.issues.some(
        issue =>
          issue.blockId === null &&
          (issue.reason === "missing_identity" ||
            issue.reason === "missing_contact" ||
            issue.reason === "invalid_contact" ||
            issue.reason === "sample"),
      )
    : showWhatsAppWarning;

  function handleConfirmTemplateSwitch(
    template: SiteTemplate,
    options: SiteTemplateGallerySwitchOptions,
  ) {
    const result = applySiteTemplateToDocument(historyRef.current.present, template, options);
    updateDoc(() => result.doc);
    setSelectedId(result.doc.blocks[0]?.id ?? null);
    setTemplateModalOpen(false);
    const hiddenCount = isPilot ? result.hiddenExtraBlockIds.length : result.hiddenExtraCount;
    const extraNote =
      hiddenCount > 0
        ? ` ${hiddenCount} ${hiddenCount === 1 ? "bloco guardado como oculto" : "blocos guardados como ocultos"}.`
        : "";
    const truncatedNote =
      result.truncatedProjectsCount > 0
        ? ` A coleção exibiu os primeiros ${SITE_MAX_PROJECTS} itens; ${result.truncatedProjectsCount} ${result.truncatedProjectsCount === 1 ? "item restante continua salvo na galeria oculta" : "itens restantes continuam salvos na galeria oculta"}.`
        : "";
    show(`Modelo alterado para ${template.label} no rascunho.${extraNote}${truncatedNote}`, "good", {
      action: {
        label: "Desfazer",
        onClick: () => {
          editHistory(undoHistory(historyRef.current));
          clear();
        },
      },
    });
  }

  function applyDefaultWhatsApp() {
    updateDoc(current => applyWhatsAppToDocument(current, theme.whatsappNumber, { overwriteExistingWhatsApp: true }));
    show("Botões de WhatsApp atualizados para o número padrão da página ou da marca.", "good");
  }

  function renderSettings() {
    const rawSpaceBrand = (theme.brandName ?? "").trim();
    const spaceBrandName = isPilot && isPlaceholderBrandName(rawSpaceBrand) ? "" : rawSpaceBrand;
    const pageBrandName = doc.brandDisplayName ?? "";
    const activeBrandSourceLabel = pageBrandName.trim()
      ? "Apenas neste site"
      : spaceBrandName
        ? `Da marca ${spaceBrandName}`
        : "Não configurado";
    const activeContactSourceLabel =
      publishReadiness.contact.source === "brand"
        ? spaceBrandName
          ? `Da marca ${spaceBrandName}`
          : "Da marca"
        : publishReadiness.contact.source === "page"
          ? "Apenas neste site"
          : "Pendente";

    return (
      <>
      {isPilot ? (
        <div className={se.pilotSummaryBar} style={{ marginBottom: 4 }}>
          <div className={se.pilotSummaryItems}>
            <span className={se.pilotSummaryItem}>
              <span>Marca:</span>
              <strong>{publishReadiness.brand.value || "Pendente"}</strong>
              <span className={se.pilotOriginTag}>{activeBrandSourceLabel}</span>
            </span>
            <span className={se.pilotSummaryItem}>
              <span>Contato:</span>
              <strong>{publishReadiness.contact.displayDestination}</strong>
              <span className={se.pilotOriginTag}>{activeContactSourceLabel}</span>
            </span>
          </div>
        </div>
      ) : null}

      <Field
        label="Nome da marca neste site"
        fieldPath="brandDisplayName"
        isSample={isPilot && publishReadiness.brand.isSample}
        hint={
          pageBrandName.trim()
            ? "Apenas neste site — não altera a Identidade da Marca do espaço."
            : spaceBrandName
              ? `Herdado da marca (${spaceBrandName}). Digite aqui se quiser um nome só para esta página.`
              : "Informe o nome da marca no espaço ou digite um nome para esta página."
        }
      >
        <Text
          value={pageBrandName}
          onChange={v =>
            updateDoc(
              prev => ({
                ...prev,
                brandDisplayName: v.trim() ? v : undefined,
              }),
              "brandDisplayName",
            )
          }
          placeholder={spaceBrandName ? `Da marca ${spaceBrandName}` : "Ex.: Estúdio Horizonte"}
        />
      </Field>
      {pageBrandName.trim() && spaceBrandName ? (
        <button
          type="button"
          className={`${styles.button} ${styles.small} ${styles.ghost}`}
          onClick={() => updateDoc(prev => ({ ...prev, brandDisplayName: undefined }))}
        >
          Usar nome da marca ({spaceBrandName})
        </button>
      ) : null}

      {isPilot ? (
        <div className={se.group} data-field-path="contact.channel">
          <span className={se.label}>Canal de contato principal deste caso</span>
          <div className={se.segmentedFull} role="radiogroup" aria-label="Canal de contato principal">
            {(
              [
                ["auto", "Automático"],
                ["whatsapp", "WhatsApp"],
                ["email", "E-mail"],
              ] as const
            ).map(([option, optLabel]) => {
              const currentChannel = doc.pilot?.contactChannel ?? "auto";
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={currentChannel === option}
                  onClick={() =>
                    updateDoc(prev => {
                      if (!prev.pilot) return prev;
                      const nextPilot = { ...prev.pilot };
                      if (option === "auto") delete nextPilot.contactChannel;
                      else nextPilot.contactChannel = option as SitePilotContactChannel;
                      return { ...prev, pilot: nextPilot };
                    })
                  }
                >
                  {optLabel}
                </button>
              );
            })}
          </div>
          <span className={styles.hint}>
            No automático, usa o WhatsApp (da página ou da marca) e passa para o e-mail quando não há WhatsApp configurado.
          </span>
        </div>
      ) : null}

      <Field
        label="Número do WhatsApp (com DDD)"
        fieldPath="contact.whatsappNumber"
        hint="Ex.: (11) 99999-8888 ou 5511999998888. Se ficar vazio, usa o número padrão de Identidade da Marca."
      >
        <Text
          value={doc.contact.whatsappNumber ?? ""}
          onChange={v => {
            const check = validateWhatsAppNumber(v);
            patch("contact", {
              whatsappNumber: v,
              whatsappUrl: check.valid ? buildWhatsAppUrl(check.digits) : "",
            }, "whatsapp");
          }}
          placeholder={brandWaCheck.valid ? `Da marca: ${brandWaCheck.digits}` : "(11) 99999-8888"}
        />
      </Field>
      {!pageWaCheck.empty ? (
        pageWaCheck.valid ? (
          <p className={se.fieldGood} role="status">
            Link gerado (apenas neste site): <code>{buildWhatsAppUrl(pageWaCheck.digits)}</code>
          </p>
        ) : (
          <p className={se.fieldBad} role="alert">{pageWaCheck.error}</p>
        )
      ) : brandWaCheck.valid && publishReadiness.contact.channel !== "email" ? (
        <p className={se.fieldGood} role="status">
          Da marca {spaceBrandName || "do espaço"}: <code>{buildWhatsAppUrl(brandWaCheck.digits)}</code> ·{" "}
          <Link href="/admin/marca">Alterar em Identidade</Link>
        </p>
      ) : isPilot && publishReadiness.contact.channel === "email" ? (
        <p className={se.fieldGood} role="status">
          Usando e-mail como canal ativo: <code>mailto:{publishReadiness.contact.validEmail}</code>
        </p>
      ) : (
        <p className={se.fieldWarn} role="status">
          Nenhum WhatsApp configurado. Informe um número acima, um e-mail válido abaixo ou configure em{" "}
          <Link href="/admin/marca">Identidade da Marca</Link>.
        </p>
      )}
      {effectiveWhatsApp ? (
        <button
          type="button"
          className={`${styles.button} ${styles.small}`}
          onClick={applyDefaultWhatsApp}
        >
          Usar WhatsApp padrão em todos os botões
        </button>
      ) : null}
      <Field label={isPilot ? "E-mail de contato" : "E-mail (opcional)"} fieldPath="contact.email">
        <Text
          type="email"
          value={doc.contact.email}
          onChange={v => patch("contact", { email: v }, "email")}
          placeholder="Ex.: oi@horizonte.test"
        />
      </Field>
      {!emailCheck.empty ? (
        emailCheck.valid ? (
          isPilot && publishReadiness.contact.channel === "email" ? (
            <p className={se.fieldGood} role="status">
              E-mail ativo nos botões de capa, contato e rodapé: <code>mailto:{emailCheck.normalized}</code>
            </p>
          ) : null
        ) : (
          <p className={se.fieldBad} role="alert">{emailCheck.error}</p>
        )
      ) : null}
      <label className={se.check}>
        <input
          type="checkbox"
          checked={isContactOptedOut(doc)}
          onChange={e => togglePublishWithoutContact(e.target.checked)}
        />
        Publicar sem botões de contato
      </label>
      <Field label="Instagram">
        <Text value={doc.contact.instagramHandle} onChange={v => patch("contact", { instagramHandle: v }, "instagram")} placeholder="@seuperfil" />
      </Field>
      <Field label="Assinatura do rodapé">
        <Text value={doc.contact.footerNote} onChange={v => patch("contact", { footerNote: v }, "footerNote")} />
      </Field>
      <Field label="Texto do botão no cabeçalho">
        <Text value={doc.header.ctaLabel ?? ""} onChange={v => patch("header", { ctaLabel: v }, "label")} />
      </Field>
      <Field label="Link do botão no cabeçalho" fieldPath="header.ctaHref">
        <Text value={doc.header.ctaHref ?? ""} onChange={v => patch("header", { ctaHref: v }, "link")} />
      </Field>
      <label className={se.check}>
        <input type="checkbox" checked={doc.floatingWhatsApp.enabled} onChange={e => patch("floatingWhatsApp", { enabled: e.target.checked }, "enabled")} />
        Mostrar botão flutuante do WhatsApp
      </label>
      {doc.floatingWhatsApp.enabled ? (
        <Field label="Mensagem do botão flutuante">
          <Text value={doc.floatingWhatsApp.message ?? ""} onChange={v => patch("floatingWhatsApp", { message: v }, "message")} />
        </Field>
      ) : null}
      <div className={se.divider} />
      <span className={se.groupTitle}>No Google e ao compartilhar</span>
      <Field label="Título" hint="Se ficar vazio, usamos o título da capa.">
        <Text value={doc.seo.title} onChange={v => patch("seo", { title: v }, "title")} />
      </Field>
      <Field label="Descrição" hint="Uma ou duas frases. Aparece abaixo do título no Google.">
        <Area value={doc.seo.description} onChange={v => patch("seo", { description: v }, "description")} />
      </Field>
      <fieldset className={se.item}>
        <legend className={se.label}>Imagem ao compartilhar</legend>
        <p className={se.hint}>Aparece no WhatsApp e nas redes. Sem ela, usamos a imagem da capa.</p>
        <div className={se.photoRow}>
          {doc.seo.ogImageUrl ? <img className={se.photoThumb} src={doc.seo.ogImageUrl} alt="" /> : <span className={se.photoEmpty}><ImageIcon /></span>}
          <div className={se.photoActions}>
            <button type="button" className={styles.button} onClick={async () => {
              const url = await pickMedia(doc.seo.ogImageUrl);
              if (url) patch("seo", { ogImageUrl: url }, "ogImageUrl");
            }}>{doc.seo.ogImageUrl ? "Trocar imagem" : "Escolher imagem"}</button>
            {doc.seo.ogImageUrl ? <button type="button" className={styles.button} onClick={() => patch("seo", { ogImageUrl: undefined }, "ogImageUrl")}>Remover imagem</button> : null}
          </div>
        </div>
      </fieldset>
      </>
    );
  }

  function renderActiveBlockInspector(inspectedBlock: SiteBlock) {
    const { main: mainFields, advanced: advancedFields } = splitBlockFields(inspectedBlock, doc);
    const blockVariants = variantsForDocument(inspectedBlock.type, doc);
    const visibleVariants = (() => {
      if (showAllVariants || blockVariants.length <= 4) return blockVariants;
      const prioritized =
        inspectedBlock.type === "hero"
          ? ["editorial_fan", "cinema", "split_warm", "split_card"]
              .map(id => blockVariants.find(item => item.id === id))
              .filter((item): item is (typeof blockVariants)[number] => Boolean(item))
          : inspectedBlock.type === "content"
            ? ["manifesto", "process_stack", "collage", "bento"]
                .map(id => blockVariants.find(item => item.id === id))
                .filter((item): item is (typeof blockVariants)[number] => Boolean(item))
            : blockVariants.slice(0, 4);
      const firstFour = prioritized.length === 4 ? prioritized : blockVariants.slice(0, 4);
      if (firstFour.some(item => item.id === inspectedBlock.variant)) return firstFour;
      const activeVariantDef = blockVariants.find(item => item.id === inspectedBlock.variant);
      return activeVariantDef ? [...firstFour.slice(0, 3), activeVariantDef] : firstFour;
    })();
    const surfaceSwatches: Array<{
      id: SiteSurface;
      label: string;
      hint: string;
      color: string;
    }> = [
      {
        id: "default",
        label: "Papel",
        hint: SITE_SURFACE_OPTIONS[0]!.hint,
        color: resolvedEditorTheme.palette.background,
      },
      {
        id: "soft",
        label: "Suave",
        hint: SITE_SURFACE_OPTIONS[1]!.hint,
        color: resolvedEditorTheme.palette.accentSoft,
      },
      {
        id: "contrast",
        label: "Contraste",
        hint: SITE_SURFACE_OPTIONS[2]!.hint,
        color:
          doc.theme.finish === "refined" && doc.layoutMode === "page"
            ? resolvedEditorTheme.cssVars["--sp-band"] ?? resolvedEditorTheme.palette.primary
            : resolvedEditorTheme.palette.primary,
      },
    ];
    const currentSurfaceMeta =
      surfaceSwatches.find(item => item.id === inspectedBlock.surface) ?? surfaceSwatches[0]!;
    const patchBlockProps = (patch: BlockFieldValues, field?: string) =>
      updateDoc(prev => ({
        ...prev,
        blocks: prev.blocks.map(block => block.id === inspectedBlock.id
          ? { ...block, props: { ...block.props, ...patch } } as SiteBlock
          : block),
      }), field ? `${inspectedBlock.id}:${field}` : undefined);

    return (
      <>
        <section className={se.inspectorSection} aria-label="Estilo do bloco">
          <span className={se.inspectorKicker}>Estilo do bloco</span>
          {blockVariants.length > 1 ? (
            <div className={se.group}>
              <span className={se.label}>Variante</span>
              <div className={se.variantGrid}>
                {visibleVariants.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={inspectedBlock.variant === item.id}
                    title={item.description}
                    className={se.variantCard}
                    onClick={() => updateDoc(prev => setBlockVariant(prev, inspectedBlock.id, item.id))}
                  >
                    <VariantThumbIcon blockType={inspectedBlock.type} variantId={item.id} />
                    <span className={se.variantName}>{item.shortLabel ?? item.label}</span>
                  </button>
                ))}
              </div>
              {blockVariants.length > 4 ? (
                <button
                  type="button"
                  className={`${styles.button} ${styles.small} ${styles.ghost}`}
                  onClick={() => setShowAllVariants(v => !v)}
                >
                  {showAllVariants
                    ? "Mostrar menos variantes"
                    : `Ver +${blockVariants.length - 4} ${blockVariants.length - 4 === 1 ? "variante" : "variantes"}`}
                </button>
              ) : null}
            </div>
          ) : null}

          <div className={se.surfaceBar}>
            <div className={se.surfaceMeta}>
              <strong>Fundo da seção</strong>
              <small>{currentSurfaceMeta.label}</small>
            </div>
            <div className={se.surfaceDots} role="group" aria-label="Fundo da seção">
              {surfaceSwatches.map(swatch => (
                <button
                  key={swatch.id}
                  type="button"
                  aria-pressed={inspectedBlock.surface === swatch.id}
                  aria-label={`Fundo ${swatch.label}`}
                  title={`${swatch.label}: ${swatch.hint}`}
                  className={se.surfaceDot}
                  style={{ backgroundColor: swatch.color }}
                  onClick={() => updateDoc(prev => setBlockSurface(prev, inspectedBlock.id, swatch.id))}
                />
              ))}
            </div>
          </div>
          {inspectedBlock.type === "hero" && inspectedBlock.variant === "cinema" ? (
            <p className={se.hint}>Na capa Cinema a foto cobre o fundo; o tom aparece se não houver foto.</p>
          ) : null}
        </section>

        <section className={se.inspectorSection} aria-label="Conteúdo do bloco">
          <span className={se.inspectorKicker}>Conteúdo do bloco</span>
          <BlockFields
            key={`${inspectedBlock.id}-main`}
            fields={mainFields}
            values={inspectedBlock.props}
            posts={recentPosts}
            effectiveWhatsApp={effectiveWhatsApp}
            blockVariant={inspectedBlock.variant}
            docNiche={doc.niche}
            projects={doc.projects ?? []}
            motionLevel={doc.theme.motionLevel ?? "expressive"}
            sampleFieldPaths={activeBlockSampleFields}
            onChangeProjects={nextProjects =>
              updateDoc(prev => ({ ...prev, projects: nextProjects }))
            }
            onChangeMotionLevel={nextLevel =>
              updateDoc(prev => ({ ...prev, theme: { ...prev.theme, motionLevel: nextLevel } }))
            }
            onChange={patchBlockProps}
          />
          <button type="button" className={`${styles.button} ${styles.small}`} onClick={() => setAiTarget({ blockId: inspectedBlock.id })}>
            <SparkIcon /> Reescrever este bloco com IA
          </button>
        </section>

        <details className={se.advancedDetails} data-advanced-options="true">
          <summary>Mais opções</summary>
          <div className={se.advancedBody}>
            <Field label="ID de âncora (#secao)" hint="Só altere se algum link apontar diretamente para #nome.">
              <Text
                value={inspectedBlock.anchorId ?? ""}
                placeholder="Automático"
                onChange={v => updateDoc(prev => setBlockAnchorId(prev, inspectedBlock.id, v), `${inspectedBlock.id}:anchor`)}
              />
            </Field>
            {advancedFields.length > 0 ? (
              <BlockFields
                key={`${inspectedBlock.id}-adv`}
                fields={advancedFields}
                values={inspectedBlock.props}
                posts={recentPosts}
                effectiveWhatsApp={effectiveWhatsApp}
                blockVariant={inspectedBlock.variant}
                docNiche={doc.niche}
                projects={doc.projects ?? []}
                motionLevel={doc.theme.motionLevel ?? "expressive"}
                sampleFieldPaths={activeBlockSampleFields}
                onChangeProjects={nextProjects =>
                  updateDoc(prev => ({ ...prev, projects: nextProjects }))
                }
                onChangeMotionLevel={nextLevel =>
                  updateDoc(prev => ({ ...prev, theme: { ...prev.theme, motionLevel: nextLevel } }))
                }
                onChange={patchBlockProps}
              />
            ) : null}
          </div>
        </details>
      </>
    );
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
            value={doc.name}
            onChange={e => updateDoc(p => ({ ...p, name: e.target.value }), "page:name")}
            placeholder="Nome da página"
            aria-label="Nome da página"
          />
          <button
            type="button"
            className={se.topChip}
            onClick={() => setTemplateModalOpen(true)}
            title="Trocar modelo desta página"
          >
            <span>Modelo: {currentTemplateLabel} ▾</span>
          </button>
          <div className={se.topChipWrap} ref={themePopoverRef}>
            <button
              type="button"
              className={se.topChip}
              aria-expanded={themePopoverOpen}
              data-active={themePopoverOpen ? "true" : undefined}
              onClick={() => setThemePopoverOpen(o => !o)}
              title="Trocar paleta rápida da página"
            >
              <i
                className={se.topChipDot}
                aria-hidden="true"
                style={{ backgroundColor: resolvedEditorTheme.palette.accent }}
              />
              <span>Tema: {currentThemeLabel} ▾</span>
            </button>
            {themePopoverOpen ? (
              <div className={se.topPopover} role="dialog" aria-label="Paletas rápidas de tema">
                {SITE_THEME_PRESETS.map(preset => {
                  const isActive =
                    preset.id === "brand"
                      ? doc.theme.useBrandPalette
                      : !doc.theme.useBrandPalette && doc.theme.presetId === preset.id;
                  const colors = preset.id === "brand" ? theme.palette : preset.palette;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={isActive}
                      className={se.topPopoverBtn}
                      onClick={() => {
                        updateDoc(prev => ({
                          ...prev,
                          theme: applyThemePresetToConfig(
                            prev.theme,
                            preset.id,
                            theme,
                            preset.id !== "brand" ? { applyRecommendedFont: true } : undefined,
                          ),
                        }));
                        setThemePopoverOpen(false);
                      }}
                    >
                      <span className={se.swatchRow} aria-hidden>
                        <i style={{ background: colors.background }} />
                        <i style={{ background: colors.surface }} />
                        <i style={{ background: colors.primary }} />
                        <i style={{ background: colors.accent }} />
                      </span>
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
                <div className={se.topPopoverFoot}>
                  {doc.layoutMode !== "links" && doc.niche !== "health" ? (
                    <div className={se.group} style={{ marginBottom: 8 }}>
                      <span className={se.label}>Movimento</span>
                      <div className={se.segmentedFull} role="radiogroup" aria-label="Movimento da página">
                        {(
                          [
                            ["expressive", "Expressivo"],
                            ["subtle", "Sutil"],
                            ["off", "Desligado"],
                          ] as ReadonlyArray<readonly [SiteMotionLevel, string]>
                        ).map(([level, label]) => (
                          <button
                            key={level}
                            type="button"
                            role="radio"
                            aria-checked={(doc.theme.motionLevel ?? "expressive") === level}
                            onClick={() =>
                              updateDoc(prev => ({ ...prev, theme: { ...prev.theme, motionLevel: level } }))
                            }
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  <button
                    type="button"
                    className={se.topPopoverBtn}
                    onClick={() => {
                      setLeftTab("theme");
                      setMobileView("edit");
                      setThemePopoverOpen(false);
                    }}
                  >
                    <span>Personalizar cores e fonte…</span>
                  </button>
                </div>
              </div>
            ) : null}
          </div>
          <button
            type="button"
            className={se.topChip}
            data-active={selection.kind === "settings" ? "true" : undefined}
            onClick={() => {
              setSelectedId(null);
              setMobileView("edit");
            }}
            title={
              isPilot
                ? "Abrir configurações de marca e destino de contato"
                : "Abrir configurações de WhatsApp, cabeçalho e Google"
            }
          >
            <GearIcon />
            <span>{isPilot ? "Marca e contato" : "WhatsApp, cabeçalho e Google"}</span>
            {hasContactOrBrandIssue ? <i className={se.warnDot} aria-label="atenção" /> : null}
          </button>
          {conflictError ? (
            <button type="button" className={`${se.saveError} ${se.hideSm}`} title={conflictError} onClick={onReload}>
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
          <button type="button" className={styles.button} disabled={!canUndo(history)} onClick={() => editHistory(undoHistory(historyRef.current))}>Desfazer</button>
          <button type="button" className={styles.button} disabled={!canRedo(history)} onClick={() => editHistory(redoHistory(historyRef.current))}>Refazer</button>
          <span className={se.hideMd}>{deviceSwitch}</span>
          {hasDraftDiff ? (
            <button type="button" className={`${styles.button} ${se.hideMd}`} disabled={saving || Boolean(conflictError)} onClick={() => void discardDraft()}>Descartar rascunho</button>
          ) : null}
          <button type="button" className={styles.button} onClick={() => setAiTarget({})}>
            <SparkIcon /> Escrever com IA
          </button>
          <a href={liveHref} target="_blank" rel="noreferrer" className={`${styles.button} ${se.hideMd}`}>
            <ExternalIcon /> {liveLabel}
          </a>
          <button
            type="button"
            className={hasPublished && !hasDraftDiff ? styles.button : `${styles.button} ${styles.primary}`}
            disabled={saving || Boolean(conflictError)}
            onClick={openPublishSheet}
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
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setAiTarget({}); }}>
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
                {hasDraftDiff ? (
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

      {(leaveGuard.note ||
        conflictError ||
        showWhatsAppWarning ||
        (isPilot && (pilotHiddenBlocks.length > 0 || publishReadiness.issues.length > 0)) ||
        publishChecklist.blocking.length > 0 ||
        publishChecklist.warnings.length > 0 ||
        canSwapBrand ||
        multipleCovers) ? (
        <div className={se.notice}>
          {leaveGuard.note}
          {publishChecklist.blocking.length > 0 || publishChecklist.warnings.length > 0 || canSwapBrand ? (
            <div className={se.warnBanner} role="status" data-publish-checklist-banner="true">
              <span>
                <strong>{hasPublished ? "Revisão antes de publicar alterações" : "Pronto para publicar?"}</strong>{" "}
                {exampleSummary}{" "}
                {publishChecklist.blocking.length > 0
                  ? `${publishChecklist.blocking.length} ${publishChecklist.blocking.length === 1 ? "pendência impede" : "pendências impedem"} a publicação.`
                  : publishChecklist.warnings.length > 0
                    ? `${publishChecklist.warnings.length} ${publishChecklist.warnings.length === 1 ? "aviso para revisar" : "avisos para revisar"}.`
                    : null}
              </span>
              <span className={se.warnActions}>
                {canSwapBrand ? (
                  <button type="button" className={`${styles.button} ${styles.small}`} onClick={openBrandSwap}>
                    Trocar pela minha marca
                  </button>
                ) : null}
                <button
                  type="button"
                  className={`${styles.button} ${styles.small} ${styles.primary}`}
                  onClick={openPublishSheet}
                >
                  Revisar e publicar
                </button>
              </span>
            </div>
          ) : null}
          {conflictError ? (
            <div className={`${se.warnBanner} ${se.conflictBanner}`} role="alert">
              <span>{conflictError}</span>
              <span className={se.warnActions}>
                <button type="button" className={`${styles.button} ${styles.small} ${styles.primary}`} onClick={onReload}>
                  Recarregar versão salva
                </button>
              </span>
            </div>
          ) : null}
          {multipleCovers ? (
            <p className={se.fieldWarn} role="status">Há mais de uma capa visível. Mantenha uma capa para que a página tenha um único título principal.</p>
          ) : null}
          {isPilot && pilotHiddenBlocks.length > 0 ? (
            <div className={se.warnBanner} role="alert" data-pilot-hidden-banner="true">
              <span>
                <strong>
                  {pilotHiddenBlocks.map(b => pilotBlockFriendlyName(b)).join(" e ")}
                </strong>{" "}
                {pilotHiddenBlocks.length === 1
                  ? "ficou oculto neste modelo. O conteúdo continua no rascunho."
                  : "ficaram ocultos neste modelo. O conteúdo continua no rascunho."}
              </span>
              <span className={se.warnActions}>
                {pilotHiddenBlocks.map(block => (
                  <button
                    key={`restore-${block.id}`}
                    type="button"
                    className={`${styles.button} ${styles.small} ${styles.primary}`}
                    onClick={() => restoreHiddenBlock(block.id)}
                  >
                    Restaurar {pilotBlockFriendlyName(block)}
                  </button>
                ))}
                {pilotHiddenBlocks.length === 1 ? (
                  <button
                    type="button"
                    className={`${styles.button} ${styles.small}`}
                    onClick={() => selectBlock(pilotHiddenBlocks[0]!.id)}
                  >
                    Ver bloco oculto
                  </button>
                ) : (
                  <button
                    type="button"
                    className={`${styles.button} ${styles.small}`}
                    onClick={() => restoreAllHiddenBlocks(pilotHiddenBlocks.map(b => b.id))}
                  >
                    Restaurar todos
                  </button>
                )}
                {canUndo(history) ? (
                  <button
                    type="button"
                    className={`${styles.button} ${styles.small} ${styles.ghost}`}
                    onClick={() => editHistory(undoHistory(historyRef.current))}
                  >
                    Desfazer troca
                  </button>
                ) : null}
              </span>
            </div>
          ) : null}
          {isPilot && blockingPilotIssues.length > 0 ? (
            <div className={se.readinessCard} role="region" aria-label="Pendências para publicar" data-pilot-readiness="blocked">
              <div className={se.readinessHead}>
                <span className={se.labelRow}>
                  <strong>
                    {blockingPilotIssues.length === 1
                      ? "1 pendência impede a publicação"
                      : `${blockingPilotIssues.length} pendências impedem a publicação`}
                  </strong>
                  {publishReadiness.hasSampleContent ? (
                    <span className={se.sampleBadge}>Exemplo fictício</span>
                  ) : null}
                </span>
                <span className={se.warnActions}>
                  <button
                    type="button"
                    className={`${styles.button} ${styles.small} ${styles.primary}`}
                    onClick={() => focusPilotIssue(blockingPilotIssues[0]!)}
                  >
                    Resolver pendências
                  </button>
                  <button
                    type="button"
                    className={`${styles.button} ${styles.small} ${styles.ghost}`}
                    onClick={() => setShowAllIssues(v => !v)}
                  >
                    {showAllIssues ? "Ocultar lista" : `Ver lista (${blockingPilotIssues.length})`}
                  </button>
                </span>
              </div>
              {showAllIssues || blockingPilotIssues.length <= 4 ? (
                <ul className={se.readinessList}>
                  {blockingPilotIssues.map((issue, idx) => (
                    <li key={`${issue.blockId ?? "global"}-${issue.fieldPath}-${idx}`} className={se.readinessItem}>
                      <span>{issue.label}</span>
                      <span className={se.warnActions}>
                        {issue.canUnhide && issue.blockId ? (
                          <button
                            type="button"
                            className={`${styles.button} ${styles.small}`}
                            onClick={() => restoreHiddenBlock(issue.blockId!)}
                          >
                            Restaurar bloco
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className={`${styles.button} ${styles.small}`}
                          onClick={() => focusPilotIssue(issue)}
                        >
                          Ir para campo
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
          {showWhatsAppWarning ? (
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
                    setSelectedId(null);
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
        <SiteBlocksPanel
          doc={doc}
          brandTheme={theme}
          activeTab={leftTab}
          selection={selection}
          hasWhatsAppIssue={hasContactOrBrandIssue}
          issueBlockIds={isPilot ? issueBlockIds : undefined}
          onChangeTab={setLeftTab}
          onSelectBlock={selectBlock}
          onSelectSettings={() => setSelectedId(null)}
          onMoveBlock={(from, to) => updateDoc(prev => moveBlock(prev, from, to))}
          onReorderBlock={(from, to, position) => updateDoc(prev => reorderBlockById(prev, from, to, position))}
          onOpenCatalog={after => setCatalog({ after })}
          onOpenTemplateGallery={() => setTemplateModalOpen(true)}
          onChangeTheme={(theme, key) => updateDoc(prev => ({ ...prev, theme }), key)}
          onChangeLayoutMode={layoutMode => updateDoc(prev => ({ ...prev, layoutMode }))}
        />

        {/* Palco: a página de verdade, clicável para escolher a seção */}
        <section className={se.stage} aria-label="Prévia da página">
          {isPilot ? (
            <div className={se.pilotSummaryBar} data-pilot-preview-summary="true">
              <div className={se.pilotSummaryItems}>
                {(() => {
                  const rawSpaceBrand = (theme.brandName ?? "").trim();
                  const effectiveSpaceBrand = isPlaceholderBrandName(rawSpaceBrand) ? "" : rawSpaceBrand;
                  return (
                    <>
                      <span className={se.pilotSummaryItem}>
                        <span>Marca:</span>
                        <strong>{publishReadiness.brand.value || "Pendente"}</strong>
                        <span className={se.pilotOriginTag}>
                          {publishReadiness.brand.source === "page"
                            ? "Apenas neste site"
                            : publishReadiness.brand.source === "brand" && effectiveSpaceBrand
                              ? `Da marca ${effectiveSpaceBrand}`
                              : "Pendente"}
                        </span>
                      </span>
                      <span className={se.pilotSummaryItem}>
                        <span>Destino do contato:</span>
                        <strong>{publishReadiness.contact.displayDestination}</strong>
                        <span className={se.pilotOriginTag}>
                          {publishReadiness.contact.source === "page"
                            ? "Apenas neste site"
                            : publishReadiness.contact.source === "brand"
                              ? effectiveSpaceBrand
                                ? `Da marca ${effectiveSpaceBrand}`
                                : "Da marca"
                              : "Pendente"}
                        </span>
                      </span>
                    </>
                  );
                })()}
                {publishReadiness.hasSampleContent ? (
                  <span className={se.sampleBadge}>Exemplo fictício</span>
                ) : null}
              </div>
              <button
                type="button"
                className={`${styles.button} ${styles.small}`}
                onClick={() => {
                  setSelectedId(null);
                  setMobileView("edit");
                }}
              >
                Editar marca e contato
              </button>
            </div>
          ) : null}
          <div className={se.stageHint}>
            <span>Clique numa parte da página para editar ali ao lado.</span>
            <span className={se.showMd}>{deviceSwitch}</span>
          </div>
          <div ref={frameRef} className={se.frame} data-device={device} style={{ maxWidth: device === "mobile" ? 392 : undefined }}>
            <div className={se.scaleBox} style={{ height: contentHeight ? contentHeight * scale : undefined }}>
              <div
                ref={previewRef}
                className={se.preview}
                onClick={onPreviewClick}
                style={{ width: pageWidth, transform: scale < 1 ? `scale(${scale})` : undefined, "--canvas-unscale": 1 / scale } as CSSProperties}
              >
                <SitePageView
                  page={page}
                  doc={normalizeSiteDocumentV2(doc, doc.slug)}
                  theme={theme}
                  recentPosts={recentPosts}
                  isEditorPreview
                  selectedBlockId={activeId}
                  renderBlockOverlay={(block, index) => block.id === activeId ? (
                    <SiteCanvasQuickBar
                      doc={doc} block={block} index={index}
                      onMoveUp={() => updateDoc(prev => moveBlock(prev, index, index - 1))}
                      onMoveDown={() => updateDoc(prev => moveBlock(prev, index, index + 1))}
                      onCycleVariant={() => updateDoc(prev => cycleBlockVariant(prev, block.id))}
                      onDuplicate={() => {
                        const result = duplicateBlock(historyRef.current.present, block.id);
                        updateDoc(() => result.doc);
                        if (result.block) setSelectedId(result.block.id);
                      }}
                      onToggleHidden={() => updateDoc(prev => toggleBlockHidden(prev, block.id))}
                      onRemove={() => {
                        const result = removeBlock(historyRef.current.present, block.id);
                        updateDoc(() => result.doc);
                        setSelectedId(result.nextSelectedId);
                      }}
                    />
                  ) : null}
                  renderInsertTrigger={id => id === activeId ? <SiteCanvasInsertTrigger afterBlockId={id} onInsertAfter={after => setCatalog({ after })} /> : null}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Coluna fixa de ajustes à direita */}
        <aside className={se.rail} aria-labelledby="site-section-title">
          <div className={se.railHead}>
            <strong id="site-section-title">
              {activeBlock
                ? BLOCK_REGISTRY[activeBlock.type].label
                : isPilot
                  ? "Marca e contato"
                  : "Configurações da página"}
            </strong>
            <button type="button" className={se.addBtn} onClick={() => setCatalog({ after: activeId ?? null })}><PlusIcon /> Adicionar bloco</button>
          </div>
          <div className={se.railBody} ref={railBodyRef}>
            {activeBlock && activeBlock.hidden ? (
              <div className={se.warnBanner} role="status">
                <span>Este bloco está oculto na página pública.</span>
                <button
                  type="button"
                  className={`${styles.button} ${styles.small} ${styles.primary}`}
                  onClick={() => restoreHiddenBlock(activeBlock.id)}
                >
                  Mostrar este bloco no site
                </button>
              </div>
            ) : null}
            {activeBlock ? renderActiveBlockInspector(activeBlock) : renderSettings()}
          </div>
        </aside>
      </div>

      <SiteBlockCatalogModal
        open={catalog !== null}
        doc={doc}
        afterBlockId={catalog?.after ?? null}
        onSelectType={addBlock}
        onClose={() => setCatalog(null)}
      />

      <SiteTemplateGalleryModal
        open={templateModalOpen}
        mode="switch"
        theme={theme}
        currentDoc={doc}
        initialTemplateId={doc.templateId}
        initialBrandName={doc.name}
        onClose={() => setTemplateModalOpen(false)}
        onConfirmSwitch={handleConfirmTemplateSwitch}
      />

      {aiTarget ? (
        <div className={se.overlay} role="dialog" aria-modal="true" aria-labelledby="site-ai-title" onClick={() => !aiBusy && setAiTarget(null)}>
          <form className={se.dialog} onClick={e => e.stopPropagation()} onSubmit={handleGenerateAi}>
            <div className={se.dialogHead}>
              <h2 id="site-ai-title">{aiBlock ? `Reescrever ${BLOCK_REGISTRY[aiBlock.type].label} com IA` : "Escrever a página com IA"}</h2>
              <button type="button" className={se.iconBtn} aria-label="Fechar" onClick={() => !aiBusy && setAiTarget(null)}>
                <CloseIcon />
              </button>
            </div>
            <p className={se.hint}>
              {aiBlock
                ? "A IA reescreve só os textos deste bloco, na voz da marca."
                : "A IA reescreve os textos dos blocos visíveis e o texto do Google, na voz da marca."}{" "}
              Depoimentos, preços, registro profissional, fotos, links, endereço e horários ficam como estão.
            </p>
            <Field label={aiBlock ? "O que este bloco precisa dizer?" : "O que esta página precisa destacar?"}>
              <Area
                value={aiBrief}
                onChange={setAiBrief}
                placeholder="Ex.: o que você oferece, para quem, onde atende e o que diferencia o seu trabalho."
              />
            </Field>
            <div className={se.dialogActions}>
              <button type="button" className={`${styles.button} ${styles.ghost}`} disabled={aiBusy} onClick={() => setAiTarget(null)}>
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
      <SiteBrandSwapSheet
        open={brandSwapOpen}
        plan={brandSwapPlan}
        useBrandColors={useBrandColors}
        removedNotice={removedNotice}
        onToggleBrandColors={setUseBrandColors}
        onClose={closeBrandSwap}
        onApply={applyBrandSwap}
        onEditExample={editExample}
        onRemoveExamples={removeExamples}
        onUndoRemove={undoRemoveExamples}
      />
      <SitePublishSheet
        open={publishSheetOpen}
        checklist={publishChecklist}
        hasPublished={hasPublished}
        hasDraftDiff={hasDraftDiff}
        saving={saving}
        publishedUrl={publishedSuccessUrl}
        error={publishError}
        onClose={() => setPublishSheetOpen(false)}
        onConfirm={confirmPublish}
        onEditItem={focusChecklistItem}
        onSwapBrand={openBrandSwap}
        onTogglePublishWithoutContact={togglePublishWithoutContact}
        onCopyLink={() => {
          const url = publishedSuccessUrl;
          if (!url) return;
          navigator.clipboard?.writeText(url).then(
            () => show(`Link copiado: ${url}`, "good"),
            () => show(`Endereço: ${url}`),
          );
        }}
      />
      <Toast toast={toast} onClose={clear} />
    </div>
  );
}

export default function AdminSiteEditor({ slug, publicBase }: { slug: string; publicBase?: string }) {
  const [doc, setDoc] = useState<SiteDocumentV2 | null | undefined>(undefined);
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
          if (!cancelled) setDoc(null);
          return null;
        }
        const data = (await r.json().catch(() => null)) as {
          page?: SitePage;
          draftDoc?: SiteDocumentV2;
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
        if (!r.ok || !data?.page || !data.draftDoc) throw new Error(data?.error || "Não foi possível abrir a página.");
        return data;
      })
      .then(data => {
        if (cancelled || !data?.page || !data.draftDoc) return;
        const hasPublished = data.hasPublished ?? Boolean(data.record?.publishedDoc ?? data.page.published);
        const draftRevision = data.draftRevision || data.record?.draftRevision || data.page.updatedAt;
        const hasUnpublishedChanges =
          data.hasUnpublishedChanges ?? data.record?.hasUnpublishedChanges ?? !hasPublished;
        const publishedAt = data.publishedAt ?? data.record?.publishedAt ?? null;
        setDoc(data.draftDoc);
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
      ) : doc === undefined ? (
        <div className={se.center}>
          <Skeleton kind="text" label="Abrindo a página…" />
        </div>
      ) : doc === null ? (
        <div className={se.center}>
          <div className={se.centerCard}>
            <strong>Página não encontrada</strong>
            <Link href="/admin/site" className={`${styles.button} ${styles.primary}`}>Voltar para Site</Link>
          </div>
        </div>
      ) : (
        <MediaProvider folder="site" slug={doc.slug} source="social">
          <SiteEditorInner
            key={`${doc.slug}-${fetchVersion}`}
            initialDoc={doc}
            initialRecord={
              recordMeta ?? {
                draftRevision: doc.updatedAt,
                hasPublished: false,
                hasUnpublishedChanges: true,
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
