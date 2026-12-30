"use client";

import { useEffect, useRef, useState } from "react";
import { CONTOUR_THICK, FONT_WEIGHTS, type CanvasShadow, type CanvasTextEl } from "@/lib/social/canvas";
import type { SocialPalette } from "@/lib/social/types";
import { SWASH_FONTS, type TextMix } from "@/lib/social/textMix";
import { nearestWeight, parseStyles, webFontWeights } from "@/lib/social/webFonts";
import { POSTER_FONTS, posterFont, WARP_KINDS, WARP_LABELS } from "@/lib/social/warp";
import { BRUSH_TIPS, TIP_LABELS } from "@/lib/social/brush";
import { SketchInspector } from "./SketchInspector";
import { SKETCH_DEFAULT } from "@/lib/social/sketch";
import st from "../studioEditor.module.css";
import { ColorField } from "./ColorField";
import { DashChips } from "./DashChips";
import { IconButton } from "./IconButton";
import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  CaseUpperIcon,
  ChevronDownIcon,
  InfoIcon,
  ItalicIcon,
  MinusIcon,
  PlusIcon,
  SpaceBetweenIcon,
  StrikethroughIcon,
} from "../../icons";

export type TextInspectorProps = {
  el: CanvasTextEl;
  palette: SocialPalette;
  /**
   * Aplica um patch no elemento selecionado. Com `history: false` a mudança não cria um novo passo
   * de desfazer (usado enquanto se arrasta um controle deslizante).
   */
  patch: (changes: Partial<CanvasTextEl>, opts?: { history?: boolean }) => void;
  /** Letra escolhida no ajuste letra a letra; `undefined` com o ajuste desligado. */
  letter?: string | null;
  onLetter?: (letter: string | null | undefined) => void;
};

const WEIGHTS: Array<{ id: number; label: string }> = [
  { id: 300, label: "Fina" },
  { id: 400, label: "Normal" },
  { id: 500, label: "Média" },
  { id: 600, label: "Seminegrito" },
  { id: 700, label: "Negrito" },
  { id: 800, label: "Extra" },
  { id: 900, label: "Máximo" },
];

const ALIGNS: Array<{ id: CanvasTextEl["align"]; label: string; tip: string; icon: React.ReactNode }> = [
  { id: "left", label: "Alinhar texto à esquerda", tip: "Alinhar à esquerda", icon: <AlignLeftIcon /> },
  { id: "center", label: "Centralizar texto", tip: "Centralizar texto", icon: <AlignCenterIcon /> },
  { id: "right", label: "Alinhar texto à direita", tip: "Alinhar à direita", icon: <AlignRightIcon /> },
];

const SHADOWS: Array<{ id: CanvasShadow; label: string }> = [
  { id: "none", label: "Sem sombra" },
  { id: "soft", label: "Suave" },
  { id: "hard", label: "Recortada" },
  { id: "note", label: "Papel" },
];

/** Variantes com caixa desenhada (fundo, contorno e sombra fazem efeito). */
const BOX_VARIANTS = new Set<CanvasTextEl["variant"]>(["pill", "tarja", "note", "card", "marker", "label", "highlight", "bubble", "words", "tags", "tiles", "beads", "contour"]);
/** Etiquetas que podem ganhar espessura embaixo. */
const SLAB_VARIANTS = new Set<CanvasTextEl["variant"]>(["pill", "tarja", "card", "label"]);
/** Estilos que desenham letra por letra: preço e risco não valem neles. */
const PIECES = new Set<CanvasTextEl["variant"]>(["words", "tags", "tiles", "beads", "beads3d", "contour", "highlight"]);
/** Variantes em que o contorno aparece. */
const BORDER_VARIANTS = new Set<CanvasTextEl["variant"]>(["pill", "tarja", "note", "card", "label", "bubble", "contour", "tags"]);
/** Caixas cujo contorno pode ser tracejado. */
const DASH_VARIANTS = new Set<CanvasTextEl["variant"]>(["pill", "tarja", "note", "card", "label", "tags"]);
const INKS: Array<{ id: CanvasTextEl["ink"]; label: string }> = [{ id: undefined, label: "Lisa" }, { id: "worn", label: "Gasta" }, { id: "blur", label: "Fora de foco" }, { id: "copy", label: "Fotocópia" }];

const MIXES: Array<{ kind: TextMix["kind"] | undefined; label: string }> = [{ kind: undefined, label: "Uma só" }, { kind: "half", label: "Meia palavra" }, { kind: "words", label: "Palavra sim, palavra não" }];
/** A segunda letra é o itálico da própria fonte; família sem itálico recebe a serifa itálica da casa. */
const mixVoice = (el: CanvasTextEl): Omit<TextMix, "kind"> =>
  el.mix ? el.mix : el.webFont && parseStyles(el.webFontStyles).italic.length ? {} : { family: "Instrument Serif", styles: "400,400i", weight: 400, italic: true };

const posterStyles = (family: string | undefined) => POSTER_FONTS.find(f => f.family === posterFont(family))!.styles;

const round = (v: number, step: number) => Math.round(v / step) * step;

export type TextSection = "texto" | "espaco" | "caixa" | "efeitos";

/** Formatos de caixa do texto (aba Caixa). A grade com desenhos fica para a Onda 2. */
export const TEXT_VARIANTS: Array<{ id: CanvasTextEl["variant"]; label: string }> = [
  { id: "plain", label: "Livre" },
  { id: "pill", label: "Pílula" },
  { id: "tarja", label: "Tarja" },
  { id: "note", label: "Post-it" },
  { id: "card", label: "Cartão" },
  { id: "marker", label: "Marcador" },
  { id: "label", label: "Etiqueta" },
  { id: "highlight", label: "Destaque" },
  { id: "bubble", label: "Balão de mensagem" },
  { id: "words", label: "Palavras coladas" },
  { id: "tags", label: "Etiqueta por linha" },
  { id: "tiles", label: "Letras recortadas" },
  { id: "beads", label: "Miçangas" },
  { id: "beads3d", label: "Miçangas 3D" },
  { id: "contour", label: "Contorno de adesivo" },
];

export type EffectGroup = "neon" | "curva" | "layout" | "ornamentos" | "eco";

/** Quais grupos da aba Efeitos estão ligados neste texto (abre o acordeão e conta na aba). */
export function activeEffectGroups(el: CanvasTextEl): Set<EffectGroup> {
  const on = new Set<EffectGroup>();
  if (el.glow || el.frontLine) on.add("neon");
  if (el.sketch || el.warp || el.arc || el.follow || el.spread) on.add("curva");
  if ((el.columns ?? 1) > 1 || el.stagger || el.lineRule) on.add("layout");
  if (el.dropCap || el.mix || el.swash || el.ink || el.price) on.add("ornamentos");
  if (el.echo) on.add("eco");
  return on;
}

/** Controles de estilo do texto selecionado, por aba do painel (Texto, Caixa, Efeitos). */
export function TextStyleInspector({ el, palette, patch, letter, onLetter, section, echo }: TextInspectorProps & {
  section: TextSection;
  /** Campo de eco (repetições do texto), mostrado em Efeitos. */
  echo?: React.ReactNode;
}) {
  const weights = el.webFont ? webFontWeights(el.webFontStyles) : FONT_WEIGHTS[el.font] ?? [400];
  const singleWeight = weights.length === 1;
  const hasBox = BOX_VARIANTS.has(el.variant);
  const hasBorder = BORDER_VARIANTS.has(el.variant);
  /** Letra deformada: enche a caixa, então tamanho, peso, alinhamento e entrelinha não valem. */
  const sketched = Boolean(el.sketch) && el.variant === "plain";
  /** Texto preso a um traço livre. */
  const following = Boolean(el.follow) && el.variant === "plain";
  const warped = (Boolean(el.warp) && el.variant === "plain") || sketched;
  const effects = activeEffectGroups(el);

  if (section === "texto") {
    const size = Math.round(el.size);
    const setSize = (next: number) => patch({ size: Math.min(1200, Math.max(12, Math.round(next))) });
    return (
      <>
        {warped ? (
          <p className={st.textNote}><InfoIcon />A frase enche a caixa: puxe os cantos para mudar o tamanho. Os ajustes da letra deformada ficam em Efeitos.</p>
        ) : (
          <div className={st.textGroup}>
            <span className={st.sectionLabel} style={{ marginBottom: 0 }}>Tamanho e peso</span>
            <div className={st.textRow}>
              <div className={st.stepper} role="group" aria-label="Tamanho da letra">
                <IconButton label="Diminuir tamanho da fonte" tip="Diminuir tamanho" disabled={size <= 12} onClick={() => setSize(el.size / 1.08 - 2)}><MinusIcon /></IconButton>
                <SizeInput value={size} onCommit={setSize} />
                <IconButton label="Aumentar tamanho da fonte" tip="Aumentar tamanho" disabled={size >= 1200} onClick={() => setSize(el.size * 1.08 + 2)}><PlusIcon /></IconButton>
              </div>
              <select
                className={st.compactSelect}
                aria-label="Peso da letra"
                value={singleWeight ? weights[0] : nearestWeight(weights, el.weight || 400)}
                disabled={singleWeight}
                aria-describedby={singleWeight ? `peso-unico-${el.id}` : undefined}
                onChange={e => patch({ weight: Number(e.currentTarget.value) })}
              >
                {WEIGHTS.filter(w => weights.includes(w.id)).map(w => (
                  <option key={w.id} value={w.id}>{w.label}</option>
                ))}
                {weights.filter(w => !WEIGHTS.some(x => x.id === w)).map(w => <option key={w} value={w}>{w}</option>)}
              </select>
            </div>
            {singleWeight ? (
              <span id={`peso-unico-${el.id}`} className={st.weightNote}>Peso único: destaque com negrito ou grifo.</span>
            ) : null}
          </div>
        )}

        <div className={st.textGroup}>
          <span className={st.sectionLabel} style={{ marginBottom: 0 }}>Alinhamento e texto todo</span>
          <div className={`${st.textRow} ${st.nowrap}`}>
            {warped ? null : (
              <div className={st.iconGroup} role="group" aria-label="Alinhamento do texto">
                {ALIGNS.map(a => (
                  <IconButton key={a.id} label={a.label} tip={a.tip} pressed={!el.justify && el.align === a.id} onClick={() => patch({ align: a.id, justify: undefined })}>
                    {a.icon}
                  </IconButton>
                ))}
                {!el.measured && !el.warp && !el.sketch && !PIECES.has(el.variant) ? (
                  <IconButton label="Justificar texto" tip="Justificado" pressed={el.justify === true} onClick={() => patch({ align: "left", justify: true })}><AlignJustifyIcon /></IconButton>
                ) : null}
                {!el.warp && !el.sketch && !PIECES.has(el.variant) ? (
                  <IconButton label="Palavras de ponta a ponta da caixa" tip="Ponta a ponta" pressed={el.justify === "spread"} onClick={() => patch({ align: "left", justify: "spread" })}><SpaceBetweenIcon /></IconButton>
                ) : null}
              </div>
            )}
            <div className={st.iconGroup} role="group" aria-label="Estilo do texto todo">
              <IconButton label="Tudo em maiúsculas" pressed={Boolean(el.upper)} onClick={() => patch({ upper: !el.upper })}><CaseUpperIcon /></IconButton>
              {warped ? null : (
                <IconButton label="Itálico no texto todo" pressed={Boolean(el.italic)} onClick={() => patch({ italic: !el.italic })}><ItalicIcon /></IconButton>
              )}
              {!el.list && !warped && !following && !PIECES.has(el.variant) ? (
                <IconButton label="Texto riscado" tip="Riscar o texto todo" pressed={Boolean(el.struck)} onClick={() => patch({ struck: el.struck ? undefined : true })}><StrikethroughIcon /></IconButton>
              ) : null}
            </div>
          </div>
        </div>

        <ColorField
          label="Cor do texto"
          value={el.color}
          palette={palette}
          extra={[{ id: "contrast", label: "Automático" }]}
          onChange={color => patch({ color: color ?? "contrast" })}
        />
      </>
    );
  }

  if (section === "espaco") {
    if (sketched) return null;
    return (
      <details className={st.fxGroup}>
        <summary>Espaçamento <ChevronDownIcon /></summary>
        <div className={st.fxBody}>
          {warped ? null : (
            <SliderField label="Espaço entre linhas" min={0.7} max={2.2} step={0.02} value={el.lineHeight ?? 1.2} format={v => v.toFixed(2)} onChange={(lineHeight, history) => patch({ lineHeight: round(lineHeight, 0.01) }, { history })} />
          )}
          <SliderField
            label="Espaço entre letras"
            unit="em"
            min={-0.1}
            max={0.5}
            step={0.005}
            value={el.letterSpacing ?? 0}
            auto={el.letterSpacing === undefined}
            format={v => v.toFixed(3)}
            onChange={(letterSpacing, history) => patch({ letterSpacing: round(letterSpacing, 0.001) }, { history })}
            onAuto={() => patch({ letterSpacing: undefined })}
          />
        </div>
      </details>
    );
  }

  if (section === "caixa") {
    return (
      <>
        <div>
          <span className={st.sectionLabel}>Formato da caixa</span>
          <div className={st.pillGrid} role="group" aria-label="Formato da caixa">
            {TEXT_VARIANTS.map(v => (
              <button
                key={v.id}
                type="button"
                className={st.softChip}
                aria-pressed={el.variant === v.id}
                onClick={() =>
                  patch({
                    variant: v.id,
                    fill: v.id === "note" ? "note" : v.id === "plain" ? undefined : el.fill ?? (v.id === "highlight" ? "accentSoft" : v.id === "bubble" ? "surface" : "accent"),
                    color: v.id === "note" ? "black" : "contrast",
                  })
                }
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        {el.variant === "bubble" ? (
          <div>
            <span className={st.sectionLabel}>Balão de mensagem</span>
            <div className={st.pillGrid}>
              <button type="button" className={st.softChip} aria-pressed={(el.bubbleSide ?? "left") === "left"} onClick={() => patch({ bubbleSide: "left", align: el.align === "right" ? "left" : el.align })}>
                Balão da esquerda
              </button>
              <button type="button" className={st.softChip} aria-pressed={el.bubbleSide === "right"} onClick={() => patch({ bubbleSide: "right" })}>
                Balão da direita
              </button>
              <button type="button" className={st.softChip} aria-pressed={el.bubbleTail !== false} onClick={() => patch({ bubbleTail: el.bubbleTail === false })}>
                Mostrar ponta
              </button>
            </div>
            <Hint>Esquerda é a mensagem recebida; direita, a enviada. A cor do balão fica em “Cor de fundo da caixa”.</Hint>
          </div>
        ) : null}

        {hasBox ? (
          <>
            <ColorField label="Cor de fundo da caixa" value={el.fill} palette={palette} allowNone onChange={fill => patch({ fill })} />
            {el.variant === "tags" ? (
              <ColorField label="Cor da linha de baixo" value={el.fillAlt ?? el.fill} palette={palette} onChange={fillAlt => patch({ fillAlt })} />
            ) : null}

            {el.variant === "contour" ? (
              <>
                <SliderField label="Espessura do contorno" unit="%" min={2} max={16} step={0.5} value={el.rim ?? CONTOUR_THICK} onChange={(rim, history) => patch({ rim: Math.round(rim * 2) / 2 }, { history })} />
                <div className={st.pillGrid}>
                  <button type="button" className={st.softChip} aria-pressed={!el.rimFlat} onClick={() => patch({ rimFlat: undefined })}>Com sombra</button>
                  <button type="button" className={st.softChip} aria-pressed={Boolean(el.rimFlat)} onClick={() => patch({ rimFlat: true })}>Chapado</button>
                </div>
              </>
            ) : null}

            {hasBorder ? (
              <>
                <SliderField
                  label={el.variant === "contour" ? "Segundo contorno" : "Contorno"}
                  unit="px"
                  min={0}
                  max={16}
                  step={1}
                  value={el.borderWidth ?? 0}
                  onChange={(borderWidth, history) => patch({ borderWidth: Math.round(borderWidth) || undefined, borderColor: el.borderColor ?? "black" }, { history })}
                />
                {el.borderWidth ? <ColorField label="Cor do contorno" value={el.borderColor ?? "black"} palette={palette} onChange={borderColor => patch({ borderColor })} /> : null}
                {el.borderWidth && DASH_VARIANTS.has(el.variant) ? <DashChips value={el.dash} onChange={dash => patch({ dash })} /> : null}
              </>
            ) : null}

            {el.variant === "card" ? (
              <>
                <div className={st.pillGrid} role="group" aria-label="Forma do cartão">
                  <button type="button" className={st.softChip} aria-pressed={!el.oval} onClick={() => patch({ oval: undefined })}>Retângulo</button>
                  <button type="button" className={st.softChip} aria-pressed={Boolean(el.oval)} onClick={() => patch({ oval: true })}>Oval</button>
                </div>
                <SliderField label="Borda ondulada" unit="px" min={0} max={160} step={2} value={el.wave ?? 0} onChange={(v, history) => patch({ wave: Math.round(v) || undefined }, { history })} />
                <SliderField label="Cantos da caixa" unit="px" min={0} max={90} step={1} value={el.corner ?? 24} onChange={(v, history) => patch({ corner: Math.round(v) }, { history })} />
                <SliderField label="Folga da caixa" unit="px" min={0} max={140} step={2} value={el.boxPad ?? 28} auto={el.boxPad === undefined} onChange={(v, history) => patch({ boxPad: Math.round(v) }, { history })} onAuto={() => patch({ boxPad: undefined })} />
              </>
            ) : null}

            {SLAB_VARIANTS.has(el.variant) ? (
              <>
                <SliderField label="Espessura embaixo" unit="px" min={0} max={40} step={1} value={el.slab ?? 0} onChange={(v, history) => patch({ slab: Math.round(v) || undefined }, { history })} />
                {el.slab && !el.borderWidth ? <ColorField label="Cor da espessura" value={el.borderColor ?? "contrast"} palette={palette} onChange={borderColor => patch({ borderColor })} /> : null}
              </>
            ) : null}

            <div>
              <span className={st.sectionLabel}>Sombra da caixa</span>
              <div className={st.pillGrid} role="group" aria-label="Sombra da caixa">
                {SHADOWS.map(s => (
                  <button key={s.id} type="button" className={st.softChip} aria-pressed={(el.shadow ?? "none") === s.id} onClick={() => patch({ shadow: s.id })}>
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <p className={st.textNote}><InfoIcon />Fundo, contorno e sombra aparecem quando você escolhe um formato diferente de Livre.</p>
        )}
      </>
    );
  }

  // Efeitos: avançados, em acordeões fechados; abre sozinho o que já estiver ligado.
  return (
    <div>
      <FxGroup title="Contorno e neon" on={effects.has("neon")}>
        <SliderField label="Brilho neon" unit="%" min={0} max={100} step={1} value={el.glow ?? 0} onChange={(v, history) => patch({ glow: Math.round(v) || undefined }, { history })} />
        {el.glow ? <ColorField label="Cor do brilho" value={el.glowColor ?? el.color} palette={palette} onChange={glowColor => patch({ glowColor })} /> : null}
        {el.variant === "plain" && !el.follow && !el.arc && !el.sketch && !el.spread ? (
          <div className={st.pillGrid}>
            <button type="button" className={st.softChip} aria-pressed={Boolean(el.frontLine)} title="O contorno da letra aparece na frente da pessoa ou do objeto que cobre a palavra" onClick={() => patch({ frontLine: !el.frontLine || undefined })}>
              Contorno por cima da foto
            </button>
          </div>
        ) : null}
      </FxGroup>

      {el.variant === "plain" && !el.list ? (
        <FxGroup title="Curva e deformação" on={effects.has("curva")}>
          {following ? (
            <div>
              <span className={st.sectionLabel}>Texto no traço</span>
              <div className={st.pillGrid}>
                {onLetter ? <button type="button" className={st.softChip} aria-pressed={letter !== undefined} onClick={() => onLetter(letter !== undefined ? undefined : null)}>{letter !== undefined ? "Terminar edição" : "Editar o caminho"}</button> : null}
                <button type="button" className={st.softChip} aria-pressed={Boolean(el.spread)} onClick={() => patch({ spread: el.spread ? undefined : true })}>Espalhar no traço</button>
                <button type="button" className={st.softChip} onClick={() => { onLetter?.(undefined); patch({ follow: undefined, spread: undefined }); }}>Soltar do traço</button>
              </div>
              <Hint>Arraste as bolinhas para mudar o caminho. A letra encolhe quando a frase não cabe na linha.</Hint>
            </div>
          ) : null}

          {!following ? (
            <div>
              <span className={st.sectionLabel}>Desenhar à mão</span>
              <div className={st.pillGrid}>
                <button type="button" className={st.softChip} aria-pressed={!sketched} onClick={() => { onLetter?.(undefined); patch({ sketch: undefined }); }}>Fonte normal</button>
                {BRUSH_TIPS.map(tip => (
                  <button
                    key={tip}
                    type="button"
                    className={st.softChip}
                    aria-pressed={el.sketch?.tip === tip}
                    onClick={() => patch(el.sketch ? { sketch: { ...el.sketch, tip } } : {
                      sketch: { ...SKETCH_DEFAULT, tip }, warp: undefined, arc: undefined, spread: undefined, dropCap: undefined, mix: undefined, swash: undefined, ink: undefined, upper: true,
                      // A caixa precisa de altura para a letra crescer.
                      ...(el.h < el.w * 0.4 ? { h: Math.round(el.w * 0.4) } : {}),
                    })}
                  >
                    {TIP_LABELS[tip]}
                  </button>
                ))}
              </div>
              {sketched ? <Hint>A frase enche a caixa. Puxe os cantos para mudar o tamanho e quebre a linha no texto para escolher as linhas.</Hint> : null}
            </div>
          ) : null}

          {sketched ? <SketchInspector el={el} sketch={el.sketch!} palette={palette} patch={patch} letter={letter} onLetter={onLetter} /> : null}

          {!sketched && !following ? (
            <div>
              <span className={st.sectionLabel}>Deformar a letra</span>
              <div className={st.pillGrid}>
                <button type="button" className={st.softChip} aria-pressed={!warped} onClick={() => patch({ warp: undefined })}>Sem deformar</button>
                {WARP_KINDS.map(k => (
                  <button
                    key={k}
                    type="button"
                    className={st.softChip}
                    aria-pressed={el.warp === k}
                    onClick={() => patch({
                      warp: k, arc: undefined, spread: undefined, dropCap: undefined, mix: undefined, swash: undefined,
                      // Só as fontes de cartaz têm o contorno pronto para deformar.
                      ...(el.warp ? {} : { warpAmount: 60, warpEdge: 20, upper: true, webFont: posterFont(el.webFont), webFontStyles: posterStyles(el.webFont), fontPicked: true }),
                    })}
                  >
                    {WARP_LABELS[k]}
                  </button>
                ))}
              </div>
              {warped ? <Hint>A frase enche a caixa. Puxe os cantos para mudar a altura e a largura; quebre a linha no texto para escolher as linhas.</Hint> : null}
            </div>
          ) : null}

          {warped && !sketched ? (
            <>
              {el.warp !== "reto" ? (
                <SliderField label="Intensidade" unit="%" min={-100} max={100} step={1} value={el.warpAmount ?? 60} format={v => v.toFixed(0)} onChange={(v, history) => patch({ warpAmount: Math.round(v) }, { history })} />
              ) : null}
              <SliderField label="Borda rasgada" unit="%" min={0} max={100} step={1} value={el.warpEdge ?? 0} format={v => v.toFixed(0)} onChange={(v, history) => patch({ warpEdge: Math.round(v) }, { history })} />
              <SliderField label="Letras soltas" unit="%" min={0} max={100} step={1} value={el.warpLoose ?? 0} format={v => v.toFixed(0)} onChange={(v, history) => patch({ warpLoose: Math.round(v) || undefined }, { history })} />
              <SliderField label="Relevo de massinha" unit="%" min={0} max={100} step={1} value={el.clay ?? 0} format={v => v.toFixed(0)} onChange={(v, history) => patch({ clay: Math.round(v) || undefined }, { history })} />
              <ColorField label="Placa atrás da letra" value={el.plate} palette={palette} allowNone onChange={plate => patch({ plate: plate === "transparent" ? undefined : plate })} />
              {el.plate ? <SliderField label="Folga da placa" unit="px" min={0} max={90} step={1} value={el.platePad ?? 34} onChange={(v, history) => patch({ platePad: Math.round(v) }, { history })} /> : null}
              <div>
                <span className={st.sectionLabel}>Letra de cartaz</span>
                <div className={st.pillGrid}>
                  {POSTER_FONTS.map(f => (
                    <button key={f.family} type="button" className={st.softChip} aria-pressed={posterFont(el.webFont) === f.family} onClick={() => patch({ webFont: f.family, webFontStyles: f.styles, fontPicked: true })}>{f.label}</button>
                  ))}
                </div>
              </div>
            </>
          ) : null}

          {!warped && !following ? (
            <div className={st.pillGrid}>
              <button type="button" className={st.softChip} aria-pressed={Boolean(el.spread)} onClick={() => patch({ spread: el.spread ? undefined : true })}>
                Espalhar palavras
              </button>
            </div>
          ) : null}

          {!warped && !following && !el.text.includes("\n") ? (
            <SliderField label="Curva" unit="°" min={-350} max={350} step={1} value={el.arc ?? 0} format={v => v.toFixed(0)} onChange={(arc, history) => patch({ arc: Math.round(arc) || undefined }, { history })} />
          ) : null}
        </FxGroup>
      ) : null}

      {el.variant === "plain" && !el.list && !el.follow && !el.arc && !el.sketch && !el.spread && !el.warp ? (
        <FxGroup title="Layout avançado" on={effects.has("layout")}>
          <div>
            <span className={st.sectionLabel}>Colunas</span>
            <div className={st.pillGrid} role="group" aria-label="Colunas do texto">
              {[1, 2, 3, 4].map(n => (
                <button key={n} type="button" className={st.softChip} aria-pressed={(el.columns ?? 1) === n} aria-label={n === 1 ? "Uma coluna" : `${n} colunas`} onClick={() => patch({ columns: n === 1 ? undefined : n })}>{n}</button>
              ))}
            </div>
          </div>
          <SliderField label="Linhas desalinhadas" unit="%" min={0} max={100} step={1} value={el.stagger ?? 0} format={v => v.toFixed(0)} onChange={(v, history) => patch({ stagger: Math.round(v) || undefined }, { history })} />
          <SliderField label="Fio embaixo da linha" unit="%" min={0} max={16} step={1} value={el.lineRule ?? 0} format={v => v.toFixed(0)} onChange={(v, history) => patch({ lineRule: Math.round(v) || undefined }, { history })} />
          {el.stagger || el.lineRule ? <Hint>Quebre a linha no texto para escolher onde cada uma termina.</Hint> : null}
        </FxGroup>
      ) : null}

      <FxGroup title="Ornamentos" on={effects.has("ornamentos")}>
        {el.variant === "plain" && !el.measured && !el.list && !warped ? (
          <div className={st.pillGrid}>
            <button type="button" className={st.softChip} aria-pressed={Boolean(el.dropCap)} onClick={() => patch({ dropCap: el.dropCap ? undefined : {}, swash: undefined })}>
              Letra capitular
            </button>
          </div>
        ) : null}
        {!el.list && !warped && !following && !PIECES.has(el.variant) ? (
          <div className={st.pillGrid}>
            <button type="button" className={st.softChip} aria-pressed={Boolean(el.price)} title="Cifrão, centavos e complemento pequenos em volta do número: R$ 49,90 /mês, 50% OFF" onClick={() => patch({ price: el.price ? undefined : true })}>
              Estilo preço
            </button>
          </div>
        ) : null}
        {el.variant === "plain" && !el.list && !warped && !el.arc && !el.spread ? (
          <>
            <div>
              <span className={st.sectionLabel}>Duas letras</span>
              <div className={st.pillGrid} role="group" aria-label="Duas letras">
                {MIXES.map(m => (
                  <button key={m.label} type="button" className={st.softChip} aria-pressed={el.mix?.kind === m.kind} onClick={() => patch({ mix: m.kind ? { ...mixVoice(el), kind: m.kind } : undefined })}>{m.label}</button>
                ))}
              </div>
            </div>
            <div>
              <span className={st.sectionLabel}>Primeira letra de floreio</span>
              <div className={st.pillGrid} role="group" aria-label="Primeira letra de floreio">
                <button type="button" className={st.softChip} aria-pressed={!el.swash} onClick={() => patch({ swash: undefined })}>Nenhuma</button>
                {SWASH_FONTS.map(f => (
                  <button key={f.family} type="button" className={st.softChip} aria-pressed={el.swash?.family === f.family} onClick={() => patch({ swash: { family: f.family, scale: f.scale }, dropCap: undefined })}>{f.label}</button>
                ))}
              </div>
            </div>
          </>
        ) : null}
        {(el.variant === "plain" && !el.list && !sketched) || el.variant === "contour" ? (
          <div>
            <span className={st.sectionLabel}>Tinta da letra</span>
            <div className={st.pillGrid} role="group" aria-label="Tinta da letra">
              {INKS.map(i => (
                <button key={i.label} type="button" className={st.softChip} aria-pressed={el.ink === i.id} onClick={() => patch({ ink: i.id })}>{i.label}</button>
              ))}
            </div>
          </div>
        ) : null}
        <ColorField label="Cor do grifo" value={el.markColor ?? "note"} palette={palette} onChange={markColor => patch({ markColor: markColor === "note" ? undefined : markColor })} />
      </FxGroup>

      {echo ? <FxGroup title="Eco" on={effects.has("eco")}>{echo}</FxGroup> : null}
    </div>
  );
}

function FxGroup({ title, on, children }: { title: string; on: boolean; children: React.ReactNode }) {
  return (
    <details className={st.fxGroup} open={on || undefined}>
      <summary>
        <span>{title}{on ? <span className={st.tabBadge} style={{ marginLeft: 8 }} aria-label="ligado">•</span> : null}</span>
        <ChevronDownIcon />
      </summary>
      <div className={st.fxBody}>{children}</div>
    </details>
  );
}

/** Número do tamanho (px): digita e confirma com Enter ou ao sair; as setas do teclado sobem e descem 1. */
function SizeInput({ value, onCommit }: { value: number; onCommit: (v: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = () => {
    const n = Number(draft.replace(",", "."));
    if (Number.isFinite(n) && n > 0) onCommit(n);
    else setDraft(String(value));
  };
  return (
    <input
      type="number"
      inputMode="numeric"
      aria-label="Tamanho da fonte em pixels"
      min={12}
      max={1200}
      step={1}
      value={draft}
      onChange={e => setDraft(e.currentTarget.value)}
      onBlur={commit}
      onKeyDown={e => {
        if (e.key === "Enter") {
          e.preventDefault();
          commit();
        }
      }}
    />
  );
}

export function Hint({ children }: { children: React.ReactNode }) {
  return <p style={{ margin: "6px 0 0", fontSize: 11.5, lineHeight: 1.35, color: "#6b6f86" }}>{children}</p>;
}

type SliderFieldProps = {
  label: string;
  unit?: string;
  min: number;
  max: number;
  step: number;
  value: number;
  /** Mostra "Automático" no lugar do número quando o valor não foi definido. */
  auto?: boolean;
  format?: (v: number) => string;
  /** `history` é true só na primeira mudança de cada gesto (um passo de desfazer por arrasto). */
  onChange: (value: number, history: boolean) => void;
  onAuto?: () => void;
};

/** Campo numérico + controle deslizante; arrastar o controle gera um único passo de desfazer. */
export function SliderField({ label, unit, min, max, step, value, auto, format, onChange, onAuto }: SliderFieldProps) {
  const dragging = useRef(false);
  const recorded = useRef(false);
  const show = (v: number) => (format ? format(v) : String(v));
  const [draft, setDraft] = useState(show(value));
  useEffect(() => setDraft(show(value)), [value]); // eslint-disable-line react-hooks/exhaustive-deps

  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const commitDraft = () => {
    const n = Number(draft.replace(",", "."));
    if (Number.isFinite(n)) onChange(clamp(n), true);
    else setDraft(show(value));
  };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <span className={st.sectionLabel} style={{ marginBottom: 0 }}>
          {label}
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          {onAuto ? (
            <button type="button" className={st.softChip} aria-pressed={Boolean(auto)} onClick={onAuto} style={{ minHeight: 26, padding: "2px 8px" }}>
              Automático
            </button>
          ) : null}
          <input
            type="text"
            inputMode="decimal"
            aria-label={`${label} (número)`}
            value={auto ? "" : draft}
            placeholder={auto ? "auto" : undefined}
            onChange={e => setDraft(e.currentTarget.value)}
            onBlur={commitDraft}
            onKeyDown={e => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitDraft();
              }
            }}
            style={{ width: 64, padding: "4px 6px", border: "1px solid #e2e5f1", borderRadius: 8, fontSize: 12.5, textAlign: "right" }}
          />
          {unit ? <span style={{ fontSize: 11.5, color: "#6b6f86" }}>{unit}</span> : null}
        </span>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={clamp(value)}
        onPointerDown={() => {
          dragging.current = true;
          recorded.current = false;
        }}
        onPointerUp={() => {
          dragging.current = false;
          recorded.current = false;
        }}
        onChange={e => {
          const v = Number(e.currentTarget.value);
          const history = !dragging.current || !recorded.current;
          if (dragging.current) recorded.current = true;
          onChange(v, history);
        }}
        style={{ width: "100%", marginTop: 6, accentColor: "#190701" }}
      />
    </div>
  );
}
