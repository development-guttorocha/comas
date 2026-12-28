"use client";

import { useEffect, useMemo, useState } from "react";
import { BRAND_PALETTE_ID, buildSlide, CANVAS_SIZE, layoutsFor, paletteById, type StyleFamily } from "@/lib/social/canvas";
import { DEFAULT_SOCIAL_THEME, SOCIAL_PALETTE_PRESETS } from "@/lib/social/presets";
import type { SocialTheme } from "@/lib/social/types";
import type { FieldDef, Values } from "@/lib/admin/fields";
import { buildWhatsAppUrl, validateWhatsAppNumber } from "@/lib/site/whatsapp";
import CanvasSlideView from "@/components/social/CanvasSlideView";
import Link from "next/link";
import { themeFonts } from "@/lib/social/brandLook";
import { brandTypeSetId } from "@/lib/social/typeSets";
import AdminShell from "./AdminShell";
import { uploadLogo } from "./brand/brandClient";
import { FontsField, LogoField } from "./brand/BrandKit";
import { Toast, useToast } from "./client";
import { Fields } from "./Fields";
import { useLeaveGuard } from "./useLeaveGuard";
import styles from "./admin.module.css";
import c from "./caseEditor.module.css";

const BRAND_FIELDS: FieldDef[] = [
  { key: "brandName", label: "Nome da marca", type: "text" },
  { key: "handle", label: "Arroba (@)", type: "text" },
  { key: "tagline", label: "Assinatura / Tagline", type: "text" },
  {
    key: "whatsappNumber",
    label: "WhatsApp padrão (com DDD)",
    type: "text",
    hint: "Usado automaticamente nas páginas do Site. Ex.: (11) 99999-8888 ou 5511999998888.",
  },
  {
    key: "displayFont",
    label: "Títulos do estilo Clássico",
    type: "select",
    defaultLabel: "Serifada editorial",
    options: [
      { value: "serif", label: "Serifada editorial" },
      { value: "sans", label: "Sans moderna (DM Sans)" },
    ],
  },
  { key: "showSlideNumbers", label: "Mostrar numeração de slides (01/05 →)", type: "boolean" },
  { key: "showFooterHandle", label: "Mostrar @ no rodapé dos slides", type: "boolean" },
  {
    key: "aiPersona",
    label: "Como a IA deve escrever",
    type: "textarea",
    hint: "Quem fala, para quem, tom de voz, assuntos e palavras a evitar. A IA do Estúdio, dos Reels e do Site segue este texto. Em branco no espaço principal, ela mantém a voz original do Texto em Ciclo.",
  },
];

const PALETTE_FIELDS: FieldDef[] = [
  { key: "background", label: "Fundo do slide", type: "color" },
  { key: "surface", label: "Superfície de cartões", type: "color" },
  { key: "primary", label: "Texto principal", type: "color" },
  { key: "accent", label: "Destaque da marca", type: "color" },
  { key: "accentSoft", label: "Destaque suave", type: "color" },
  { key: "muted", label: "Texto secundário", type: "color" },
  { key: "wrong", label: "Cor Antes / Erro", type: "color" },
  { key: "right", label: "Cor Depois / Certo", type: "color" },
];

/** Estilos mostrados na prévia: os pacotes atuais do Estúdio e o clássico, onde vale a fonte dos títulos. */
const PREVIEW_STYLES: ReadonlyArray<{ id: StyleFamily; label: string }> = [
  { id: "respiro", label: "Respiro" },
  { id: "tiragem", label: "Tiragem" },
  { id: "colagem", label: "Colagem" },
  { id: "poster", label: "Pôster" },
  { id: "numerada", label: "Numerada" },
  { id: "zine", label: "Zine" },
  { id: "editorial", label: "Clássico" },
];

export default function AdminSocialBrand() {
  const [theme, setTheme] = useState<SocialTheme>(DEFAULT_SOCIAL_THEME);
  const [savedTheme, setSavedTheme] = useState<SocialTheme>(DEFAULT_SOCIAL_THEME);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewEl, setPreviewEl] = useState<HTMLDivElement | null>(null);
  const [previewWidth, setPreviewWidth] = useState(380);
  const [previewStyle, setPreviewStyle] = useState<StyleFamily>("colagem");
  const { toast, show, clear } = useToast();

  useEffect(() => {
    fetch("/api/social/posts?view=theme", { cache: "no-store" })
      .then(async r => {
        if (r.status === 401) {
          window.location.replace("/admin/login?next=%2Fadmin%2Fmarca");
          return null;
        }
        return r.json();
      })
      .then(data => {
        if (data?.theme) {
          const loaded = data.theme as SocialTheme;
          setTheme(loaded);
          setSavedTheme(loaded);
        }
      })
      .catch(err => show(err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = previewEl;
    if (!el) return;
    const update = () => setPreviewWidth(el.clientWidth || 380);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [previewEl]);

  async function save(): Promise<boolean> {
    const waCheck = validateWhatsAppNumber(theme.whatsappNumber);
    if (!waCheck.empty && !waCheck.valid) {
      show(waCheck.error ?? "Informe um número de WhatsApp válido.", "bad");
      return false;
    }
    const payloadTheme: SocialTheme = {
      ...theme,
      whatsappNumber: waCheck.valid ? waCheck.digits : "",
    };
    setSaving(true);
    try {
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_theme", theme: payloadTheme }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar tema");
      const saved = (data.theme ?? payloadTheme) as SocialTheme;
      setTheme(saved);
      setSavedTheme(saved);
      setDirty(false);
      show("Identidade visual salva! Já disponível como “Minha Marca” e nas páginas do Site.", "good");
      return true;
    } catch (err) {
      show(err);
      return false;
    } finally {
      setSaving(false);
    }
  }

  const leaveGuard = useLeaveGuard<SocialTheme>({
    id: "comas:brand-theme",
    dirty,
    value: theme,
    base: JSON.stringify(savedTheme),
    restore: "offer",
    onRestore: restored => {
      setTheme(restored);
      setDirty(true);
    },
    onDiscard: () => {
      setTheme(savedTheme);
      setDirty(false);
    },
    onSave: save,
  });

  const brandValues: Values = {
    brandName: theme.brandName,
    handle: theme.handle,
    tagline: theme.tagline,
    whatsappNumber: theme.whatsappNumber ?? "",
    displayFont: theme.displayFont,
    showSlideNumbers: theme.showSlideNumbers,
    showFooterHandle: theme.showFooterHandle,
    aiPersona: theme.aiPersona ?? "",
  };
  const whatsappCheck = validateWhatsAppNumber(theme.whatsappNumber);

  const fonts = useMemo(() => themeFonts({ fonts: theme.fonts }), [theme.fonts]);
  const sampleSlide = useMemo(
    () =>
      buildSlide(
        {
          kind: "cover",
          eyebrow: "MINHA IDENTIDADE",
          title: "Como suas cores aparecem no Estúdio",
          subtitle: theme.tagline || "Prévia fiel de tipografia, paleta e rodapé.",
          cta: "deslize →",
          ...(fonts ? { typeSet: brandTypeSetId(fonts) } : {}),
        },
        layoutsFor("cover", previewStyle)[0]?.id ?? "manchete",
        "carousel",
      ),
    [theme.tagline, previewStyle, fonts],
  );

  const { width: W, height: H } = CANVAS_SIZE.carousel;
  const scale = previewWidth / W;

  return (
    <AdminShell
      crumbs={[{ label: "Identidade" }]}
      actions={
        <>
          <span className={styles.saveState} data-dirty={dirty ? "true" : undefined} data-saving={saving || undefined}>
            {saving ? "Salvando…" : dirty ? "Alterações não salvas" : "Salvo"}
          </span>
          <button
            type="button"
            className={styles.button}
            onClick={() => {
              // Visual defaults only: name, @, tagline, WhatsApp and the AI persona belong to this workspace.
              setTheme(t => ({
                ...DEFAULT_SOCIAL_THEME,
                brandName: t.brandName,
                handle: t.handle,
                tagline: t.tagline,
                whatsappNumber: t.whatsappNumber,
                aiPersona: t.aiPersona,
                logo: t.logo,
                signature: t.signature,
                niche: t.niche,
                welcomedAt: t.welcomedAt,
              }));
              setDirty(true);
            }}
          >
            Restaurar visual padrão
          </button>
          <button type="button" className={`${styles.button} ${styles.primary}`} disabled={saving} onClick={() => void save()}>
            Salvar
          </button>
        </>
      }
    >
      {leaveGuard.ui}
      <div className={c.tool} data-side="preview">
        <section className={c.card} aria-label="Identidade visual">
          <div className={c.head}>
            <h1 className={styles.title}>Identidade visual · {theme.brandName}</h1>
          </div>
          <div className={c.body}>
            <div className={c.groups}>
              <div className={c.group}>
                <h2>Assinatura e tipografia</h2>
                <Fields
                  defs={BRAND_FIELDS}
                  values={brandValues}
                  onChange={next => {
                    setTheme(t => ({
                      ...t,
                      brandName: String(next.brandName ?? ""),
                      handle: String(next.handle ?? ""),
                      tagline: String(next.tagline ?? ""),
                      whatsappNumber: typeof next.whatsappNumber === "string" ? next.whatsappNumber : "",
                      displayFont: next.displayFont === "sans" ? "sans" : "serif",
                      showSlideNumbers: Boolean(next.showSlideNumbers),
                      showFooterHandle: Boolean(next.showFooterHandle),
                      aiPersona: typeof next.aiPersona === "string" ? next.aiPersona : "",
                    }));
                    setDirty(true);
                  }}
                />
                {!whatsappCheck.empty ? (
                  <p
                    role={whatsappCheck.valid ? "status" : "alert"}
                    style={{
                      margin: "6px 0 0",
                      fontSize: 12.5,
                      fontWeight: 500,
                      color: whatsappCheck.valid ? "#176440" : "#9e1831",
                    }}
                  >
                    {whatsappCheck.valid
                      ? `Link gerado: ${buildWhatsAppUrl(whatsappCheck.digits)}`
                      : whatsappCheck.error}
                  </p>
                ) : (
                  <p className={styles.hint} style={{ margin: "6px 0 0" }}>
                    Sem número configurado: os botões de WhatsApp das páginas do Site ficam ocultos até informar um número válido.
                  </p>
                )}
              </div>

              <div className={c.group}>
                <h2>Logo e fontes nos posts</h2>
                <Link href="/admin/boas-vindas" className={styles.button} style={{ justifySelf: "start" }}>Montar a partir do site ou do logo</Link>
                <LogoField
                  logo={theme.logo ?? null}
                  signature={theme.logo ? (theme.signature ?? "both") : "handle"}
                  onLogo={logo => {
                    if (!logo) {
                      setTheme(t => ({ ...t, logo: null, signature: "handle" }));
                      setDirty(true);
                      return;
                    }
                    uploadLogo(logo)
                      .then(saved => {
                        setTheme(t => ({ ...t, logo: saved, signature: t.signature && t.signature !== "handle" ? t.signature : "both" }));
                        setDirty(true);
                      })
                      .catch(show);
                  }}
                  onSignature={signature => { setTheme(t => ({ ...t, signature })); setDirty(true); }}
                  onError={show}
                />
                <FontsField fonts={theme.fonts ?? null} onChange={fonts => { setTheme(t => ({ ...t, fonts })); setDirty(true); }} onError={show} />
                <label className={styles.switchRow}>
                  <span>Posts novos já nascem com as cores e fontes da marca</span>
                  <input type="checkbox" className={styles.switch} checked={theme.useInPosts === true} onChange={e => { const on = e.target.checked; setTheme(t => ({ ...t, useInPosts: on })); setDirty(true); }} />
                </label>
              </div>

              <div className={c.group}>
                <h2>Paletas curadas ({SOCIAL_PALETTE_PRESETS.length})</h2>
                <div style={{ display: "grid", gap: 8 }}>
                  {SOCIAL_PALETTE_PRESETS.map(p => {
                    const active =
                      theme.palette.background.toLowerCase() === p.palette.background.toLowerCase() &&
                      theme.palette.accent.toLowerCase() === p.palette.accent.toLowerCase();
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setTheme(t => ({ ...t, palette: { ...p.palette } }));
                          setDirty(true);
                        }}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 12,
                          padding: "10px 12px",
                          borderRadius: 10,
                          border: active ? "1.5px solid var(--ink)" : "1px solid var(--line)",
                          background: active ? "var(--select-soft)" : "transparent",
                          textAlign: "left",
                          cursor: "pointer",
                          color: "inherit",
                        }}
                      >
                        <span style={{ display: "grid", gap: 2 }}>
                          <strong style={{ fontSize: 13 }}>{p.label}</strong>
                          <span className={styles.hint} style={{ margin: 0 }}>{p.description}</span>
                        </span>
                        <span style={{ display: "inline-flex", gap: 4, flexShrink: 0 }} aria-hidden>
                          {[p.palette.background, p.palette.primary, p.palette.accent, p.palette.accentSoft].map((hex, idx) => (
                            <span
                              key={idx}
                              style={{
                                width: 18,
                                height: 18,
                                borderRadius: 999,
                                backgroundColor: hex,
                                border: "1px solid rgba(0,0,0,0.14)",
                              }}
                            />
                          ))}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={c.group}>
                <h2>Ajuste fino (Tokens da Marca)</h2>
                <Fields
                  defs={PALETTE_FIELDS}
                  values={theme.palette as unknown as Values}
                  onChange={next => {
                    setTheme(t => ({
                      ...t,
                      palette: {
                        ...t.palette,
                        ...(next as Partial<SocialTheme["palette"]>),
                      },
                    }));
                    setDirty(true);
                  }}
                />
              </div>
            </div>
          </div>
        </section>

        <aside className={c.side} aria-label="Prévia da marca">
          <div className={styles.panel} style={{ padding: 16, display: "grid", alignContent: "start", gap: 12 }}>
            <span className={styles.label}>Prévia real do Estúdio com a paleta Minha Marca (4:5)</span>
            <div className={styles.tabs} role="tablist" aria-label="Estilo da prévia">
              {PREVIEW_STYLES.map(item => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  className={styles.tab}
                  aria-selected={previewStyle === item.id}
                  onClick={() => setPreviewStyle(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div
              ref={setPreviewEl}
              style={{
                width: "100%",
                maxWidth: 420,
                margin: "0 auto",
                aspectRatio: "4 / 5",
                borderRadius: 12,
                overflow: "hidden",
                position: "relative",
                boxShadow: "0 0 0 1px var(--line)",
              }}
            >
              <div
                style={{
                  width: W,
                  height: H,
                  transformOrigin: "top left",
                  transform: `scale(${scale})`,
                  pointerEvents: "none",
                }}
              >
                <CanvasSlideView
                  slide={sampleSlide}
                  index={0}
                  total={5}
                  handle={theme.handle}
                  palette={paletteById(BRAND_PALETTE_ID, theme)}
                  aspect="carousel"
                  theme={theme}
                />
              </div>
            </div>
            <p className={styles.hint} style={{ margin: 0 }}>
              Ao salvar, a paleta <strong>Minha Marca</strong> e o rodapé ficam ativos imediatamente no Estúdio. As fontes da marca valem
              para todos os estilos nos posts novos. Sem elas, cada estilo usa as próprias fontes.
            </p>
          </div>
        </aside>
      </div>

      <Toast toast={toast} onClose={clear} />
    </AdminShell>
  );
}
