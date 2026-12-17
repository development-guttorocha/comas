"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { isRefinedPage } from "@/lib/site/effects";
import { BLOCK_REGISTRY, canMoveBlock, reorderBlockById, summarizeBlock } from "@/lib/site/registry";
import {
  SITE_FONT_PAIRS,
  SITE_THEME_PRESETS,
  type SiteBlockType,
  type SiteDocumentV2,
  type SiteLayoutMode,
  type SiteMotionLevel,
  type SiteRadiusScale,
  type SiteThemeConfig,
} from "@/lib/site/schema";
import {
  SITE_RADIUS_OPTIONS,
  applyThemePresetToConfig,
  resolveSiteThemeTokens,
} from "@/lib/site/theme";
import { findSiteTemplate } from "@/lib/site/templates";
import type { SocialTheme } from "@/lib/social/types";
import {
  DownIcon,
  EyeOffIcon,
  GearIcon,
  GripIcon,
  HomeIcon,
  ImageIcon,
  ImagesIcon,
  MailIcon,
  MessageIcon,
  PaletteIcon,
  PlusIcon,
  SectionIcon,
  ServicesIcon,
  TextIcon,
  UpIcon,
} from "../icons";
import se from "./siteEditor.module.css";

function blockIcon(type: SiteBlockType): ReactNode {
  switch (type) {
    case "hero":
      return <HomeIcon />;
    case "content":
      return <TextIcon />;
    case "offers":
      return <ServicesIcon />;
    case "proof":
      return <MessageIcon />;
    case "gallery":
      return <ImageIcon />;
    case "faq":
      return <SectionIcon />;
    case "studio_feed":
      return <ImagesIcon />;
    case "contact":
      return <MailIcon />;
  }
}

export type LeftPanelTab = "blocks" | "theme";

export default function SiteBlocksPanel({
  doc,
  brandTheme,
  activeTab,
  selection,
  hasWhatsAppIssue,
  issueBlockIds,
  onChangeTab,
  onSelectBlock,
  onSelectSettings,
  onMoveBlock,
  onReorderBlock,
  onOpenCatalog,
  onOpenTemplateGallery,
  onChangeTheme,
  onChangeLayoutMode,
}: {
  doc: SiteDocumentV2;
  brandTheme: SocialTheme;
  activeTab: LeftPanelTab;
  selection: { kind: "block"; blockId: string } | { kind: "settings" };
  hasWhatsAppIssue: boolean;
  issueBlockIds?: ReadonlySet<string>;
  onChangeTab: (tab: LeftPanelTab) => void;
  onSelectBlock: (blockId: string) => void;
  onSelectSettings: () => void;
  onMoveBlock: (fromIndex: number, toIndex: number) => void;
  onReorderBlock: (draggedId: string, targetId: string, position: "before" | "after") => void;
  onOpenCatalog: (afterBlockId: string | null) => void;
  onOpenTemplateGallery?: () => void;
  onChangeTheme: (nextTheme: SiteThemeConfig, coalesceKey?: string) => void;
  onChangeLayoutMode: (mode: SiteLayoutMode) => void;
}) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; position: "before" | "after" } | null>(null);
  const refined = isRefinedPage(doc);
  const [liveStatus, setLiveStatus] = useState("");

  const resolvedTheme = resolveSiteThemeTokens(doc.theme, brandTheme);
  const activeBlockId = selection.kind === "block" ? selection.blockId : null;

  function moveAndAnnounce(idx: number, nextIdx: number) {
    const block = doc.blocks[idx];
    if (!block) return;
    onMoveBlock(idx, nextIdx);
    const label = BLOCK_REGISTRY[block.type].label;
    setLiveStatus(`${label} movido para a posição ${nextIdx + 1} de ${doc.blocks.length}.`);
  }

  function updatePaletteColor(
    key: "background" | "surface" | "primary" | "accent",
    value: string,
  ) {
    onChangeTheme(
      {
        ...doc.theme,
        presetId: "custom",
        useBrandPalette: false,
        palette: {
          ...resolvedTheme.palette,
          [key]: value,
        },
      },
      `theme:color:${key}`,
    );
  }

  return (
    <aside className={se.leftPanel} aria-label="Estrutura e tema da página">
      <div className={se.leftTabs} role="tablist" aria-label="Painel esquerdo">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "blocks"}
          className={se.leftTab}
          onClick={() => onChangeTab("blocks")}
        >
          <SectionIcon />
          <span>Blocos ({doc.blocks.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "theme"}
          className={se.leftTab}
          onClick={() => onChangeTab("theme")}
        >
          <PaletteIcon />
          <span>Tema</span>
        </button>
      </div>

      {activeTab === "blocks" ? (
        <div className={se.leftBody} role="tabpanel" aria-label="Lista de blocos">
          <div className={se.srOnly} aria-live="polite">
            {liveStatus}
          </div>

          <ul className={se.blockList}>
            {doc.blocks.map((block, index) => {
              const def = BLOCK_REGISTRY[block.type];
              const isSelected = activeBlockId === block.id;
              const isDropBefore = dropTarget?.id === block.id && dropTarget.position === "before";
              const isDropAfter = dropTarget?.id === block.id && dropTarget.position === "after";
              const summary = summarizeBlock(block);

              return (
                <li
                  key={block.id}
                  draggable
                  data-dragging={draggedId === block.id ? "true" : undefined}
                  data-drop-before={isDropBefore ? "true" : undefined}
                  data-drop-after={isDropAfter ? "true" : undefined}
                  className={se.blockRowWrap}
                  onDragStart={e => {
                    setDraggedId(block.id);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", block.id);
                  }}
                  onDragOver={e => {
                    if (!draggedId || draggedId === block.id) return;
                    e.preventDefault();
                    const rect = e.currentTarget.getBoundingClientRect();
                    const position = e.clientY - rect.top > rect.height / 2 ? "after" : "before";
                    setDropTarget({ id: block.id, position });
                  }}
                  onDragLeave={() => {
                    if (dropTarget?.id === block.id) setDropTarget(null);
                  }}
                  onDrop={e => {
                    e.preventDefault();
                    const sourceId = draggedId || e.dataTransfer.getData("text/plain");
                    const pos = dropTarget?.position ?? "before";
                    setDraggedId(null);
                    setDropTarget(null);
                    if (sourceId && reorderBlockById(doc, sourceId, block.id, pos) !== doc) {
                      onReorderBlock(sourceId, block.id, pos);
                      setLiveStatus("Bloco reordenado.");
                    }
                  }}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setDropTarget(null);
                  }}
                >
                  <div
                    className={se.blockRow}
                    data-active={isSelected ? "true" : undefined}
                    data-hidden={block.hidden ? "true" : undefined}
                  >
                    <span className={se.dragHandle} aria-hidden title="Arraste para reordenar">
                      <GripIcon />
                    </span>

                    <button
                      type="button"
                      className={se.blockSelectBtn}
                      aria-current={isSelected ? "true" : undefined}
                      onClick={() => onSelectBlock(block.id)}
                    >
                      <span className={se.blockRowTop}>
                        <span className={se.blockIcon}>{blockIcon(block.type)}</span>
                        <strong className={se.blockName}>{def.shortLabel}</strong>
                        {block.hidden ? (
                          <span className={se.blockHiddenIcon} title="Oculto no site">
                            <EyeOffIcon />
                          </span>
                        ) : null}
                        {issueBlockIds?.has(block.id) ? (
                          <i className={se.warnDot} aria-label="pendência" title="Bloco com pendência" />
                        ) : null}
                      </span>
                      <span className={se.blockSummary}>{summary}</span>
                    </button>

                    <span className={se.blockMoveBtns}>
                      <button
                        type="button"
                        className={se.iconBtn}
                        disabled={!canMoveBlock(doc, index, index - 1)}
                        aria-label={`Mover ${def.label} para cima`}
                        title="Subir"
                        onClick={() => moveAndAnnounce(index, index - 1)}
                      >
                        <UpIcon />
                      </button>
                      <button
                        type="button"
                        className={se.iconBtn}
                        disabled={!canMoveBlock(doc, index, index + 1)}
                        aria-label={`Mover ${def.label} para baixo`}
                        title="Descer"
                        onClick={() => moveAndAnnounce(index, index + 1)}
                      >
                        <DownIcon />
                      </button>
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            className={se.addBtn}
            onClick={() => onOpenCatalog(activeBlockId)}
          >
            <PlusIcon />
            Adicionar bloco
          </button>
        </div>
      ) : (
        <div className={se.leftBody} role="tabpanel" aria-label="Tema e identidade visual">
          <label className={se.toggleRow}>
            <span className={se.toggleText}>
              <strong>Usar identidade da Marca</strong>
              <small>Puxa automaticamente a paleta salva em /admin/marca.</small>
            </span>
            <input
              type="checkbox"
              role="switch"
              className={se.switch}
              checked={doc.theme.useBrandPalette}
              onChange={e =>
                onChangeTheme(
                  e.target.checked
                    ? applyThemePresetToConfig(doc.theme, "brand", brandTheme)
                    : { ...doc.theme, useBrandPalette: false, presetId: "custom", palette: { ...resolvedTheme.palette } },
                )
              }
            />
          </label>

          <div className={se.group}>
            <div className={se.themeHeadRow}>
              <span className={se.label}>Paletas recomendadas</span>
              <Link href="/admin/marca" className={se.inlineLink}>
                Editar Marca
              </Link>
            </div>
            <div className={se.presetList}>
              {SITE_THEME_PRESETS.map(preset => {
                const isActive =
                  preset.id === "brand"
                    ? doc.theme.useBrandPalette
                    : !doc.theme.useBrandPalette && doc.theme.presetId === preset.id;
                const previewColors =
                  preset.id === "brand" ? brandTheme.palette : preset.palette;

                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isActive}
                    className={se.presetCard}
                    onClick={() =>
                      onChangeTheme(
                        applyThemePresetToConfig(
                          doc.theme,
                          preset.id,
                          brandTheme,
                          preset.id !== "brand" ? { applyRecommendedFont: true } : undefined,
                        ),
                      )
                    }
                  >
                    <span className={se.swatchRow} aria-hidden>
                      <i style={{ background: previewColors.background }} />
                      <i style={{ background: previewColors.surface }} />
                      <i style={{ background: previewColors.primary }} />
                      <i style={{ background: previewColors.accent }} />
                    </span>
                    <span className={se.presetText}>
                      <strong>{preset.label}</strong>
                      <small>{preset.description}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={se.group}>
            <div className={se.themeHeadRow}>
              <span className={se.label}>Ajuste fino de cores</span>
              <span
                className={
                  resolvedTheme.contrastAccessible ? se.contrastGood : se.contrastWarn
                }
                title="Relação de contraste WCAG entre texto principal e fundo"
              >
                Texto {resolvedTheme.contrastPrimaryOnBg}:1
              </span>
              <span
                className={resolvedTheme.contrastAccentAccessible ? se.contrastGood : se.contrastWarn}
                title="Menor contraste de destaque no fundo, na superfície e com o texto sobre a cor de destaque. Referência para texto comum de 4,5:1."
              >
                Destaque {resolvedTheme.contrastAccentMinimum}:1
              </span>
            </div>
            <div className={se.colorGrid}>
              {(
                [
                  ["background", "Fundo"],
                  ["surface", "Cartões"],
                  ["primary", "Texto"],
                  ["accent", "Destaque"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className={se.colorCell}>
                  <input
                    type="color"
                    value={resolvedTheme.palette[key]}
                    onChange={e => updatePaletteColor(key, e.target.value)}
                    aria-label={label}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className={se.group}>
            <span className={se.label}>Tipografia</span>
            <div className={se.fontList}>
              {SITE_FONT_PAIRS.map(pair => {
                const active = doc.theme.fontPairId === pair.id;
                return (
                  <button
                    key={pair.id}
                    type="button"
                    aria-pressed={active}
                    className={se.fontCard}
                    onClick={() =>
                      onChangeTheme({ ...doc.theme, fontPairId: pair.id })
                    }
                  >
                    <span
                      className={se.fontSample}
                      style={{ fontFamily: pair.displayVar }}
                      aria-hidden
                    >
                      Aa
                    </span>
                    <span className={se.presetText}>
                      <strong>{pair.label}</strong>
                      <small>{pair.description}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={se.group}>
            <span className={se.label}>Cantos dos cartões e botões</span>
            <div className={se.segmentedFull} role="radiogroup" aria-label="Estilo dos cantos">
              {SITE_RADIUS_OPTIONS.map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={doc.theme.radiusScale === opt.id}
                  onClick={() =>
                    onChangeTheme({ ...doc.theme, radiusScale: opt.id as SiteRadiusScale })
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className={se.group}>
            <span className={se.label}>Formato da página</span>
            <div className={se.segmentedFull} role="radiogroup" aria-label="Formato da página">
              <button
                type="button"
                role="radio"
                aria-checked={doc.layoutMode === "page"}
                onClick={() => onChangeLayoutMode("page")}
              >
                Página completa
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={doc.layoutMode === "links"}
                onClick={() => onChangeLayoutMode("links")}
              >
                Links da bio
              </button>
            </div>
          </div>

          {doc.layoutMode !== "links" && doc.niche !== "health" ? (
            <div className={se.group}>
              <span className={se.label}>Movimento da página</span>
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
                      onChangeTheme({ ...doc.theme, motionLevel: level })
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {onOpenTemplateGallery ? (
            <div className={se.group}>
              <span className={se.label}>Modelo da página</span>
              <button type="button" className={se.templateShortcutBtn} onClick={onOpenTemplateGallery}>
                <strong>{findSiteTemplate(doc.templateId)?.label ?? "Modelo personalizado"}</strong>
                <small>Trocar modelo</small>
              </button>
            </div>
          ) : null}

          {/* The link-in-bio layout has no decorative details to switch. */}
          {doc.layoutMode !== "links" && !(refined && doc.niche === "health") ? (
            <label className={se.toggleRow}>
              <span className={se.toggleText}>
                <strong>Detalhes decorativos</strong>
                <small>
                  {refined
                    ? "Linhas na capa e luz no contato, escolhidas em cada bloco."
                    : "Asterisco e sombra colorida na foto da capa e aspas grandes no texto."}
                </small>
              </span>
              <input
                type="checkbox"
                role="switch"
                className={se.switch}
                checked={doc.theme.decorativeEffectsEnabled}
                onChange={e =>
                  onChangeTheme({
                    ...doc.theme,
                    decorativeEffectsEnabled: e.target.checked,
                  })
                }
              />
            </label>
          ) : null}
        </div>
      )}

      <div className={se.leftFooter}>
        <button
          type="button"
          className={se.settingsBtn}
          aria-current={selection.kind === "settings" ? "true" : undefined}
          onClick={onSelectSettings}
        >
          <GearIcon />
          <span>WhatsApp, cabeçalho e Google</span>
          {hasWhatsAppIssue ? <i className={se.warnDot} aria-label="atenção" /> : null}
        </button>
      </div>
    </aside>
  );
}
