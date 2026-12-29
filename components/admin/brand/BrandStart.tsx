"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { brandLook, brandStyle, paletteFromColors, signatureOf, templateForBrand } from "@/lib/social/brandLook";
import type { StyleFamily } from "@/lib/social/canvas";
import { familyTemplates, packName, templateWithTitle } from "@/lib/social/familyPreview";
import { guessNiche } from "@/lib/social/nicheGuess";
import { nicheLook, templateForNiche } from "@/lib/social/niches";
import { postFromTemplate } from "@/lib/social/postFromTemplate";
import { NEUTRAL_SOCIAL_THEME } from "@/lib/social/presets";
import type { StarterTemplate } from "@/lib/social/starterTemplates";
import type { SocialTheme } from "@/lib/social/types";
import AdminShell from "../AdminShell";
import AiConnect from "../connect/AiConnect";
import BusyOverlay from "../BusyOverlay";
import { api, Toast, useToast } from "../client";
import NichePicker from "../studio/NichePicker";
import { TemplateThumb } from "../studio/SlideThumb";
import { useNiche } from "../studio/useNiche";
import styles from "../admin.module.css";
import { fontsFromSite, mergeColors, readLogo, uploadLogo, type LogoFile } from "./brandClient";
import { FontsField, LogoField } from "./BrandKit";
import b from "./brand.module.css";

type SiteAnswer = { brand: { name: string; description: string; handle: string; colors: string[]; fonts: string[]; logo: string | null; topics: string; persona: string } };
type Step = "origem" | "marca" | "posts";

/** Trios de estilos bem diferentes entre si, para a escolha ser de verdade. */
const TRIOS: StyleFamily[][] = [["respiro", "tiragem", "ensaio"], ["revista", "colagem", "cena"], ["mesa", "numerada", "poster"]];
const UNNAMED = NEUTRAL_SOCIAL_THEME.brandName;
const withAt = (v: string) => { const h = v.trim().replace(/^@+/, "").replace(/\s+/g, ""); return h ? `@${h}` : ""; };

/** Boas-vindas: de um site, um logo ou só um nome até três posts prontos com a marca da pessoa. */
export default function BrandStart() {
  const router = useRouter();
  const { toast, show, clear } = useToast();
  const [saved, setSaved] = useState<SocialTheme | null>(null);
  const [theme, setTheme] = useState<SocialTheme>({ ...NEUTRAL_SOCIAL_THEME, useInPosts: true });
  const [ai, setAi] = useState(false);
  const [step, setStep] = useState<Step>("origem");
  const [url, setUrl] = useState("");
  const [colors, setColors] = useState<string[]>([]);
  const [main, setMain] = useState("");
  const [second, setSecond] = useState("");
  const [logoFile, setLogoFile] = useState<LogoFile | null>(null);
  const [busy, setBusy] = useState("");
  const [idea, setIdea] = useState("");
  const [trio, setTrio] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const niche = useNiche(theme.handle, theme.niche);
  const title = useDeferredValue(idea.trim());

  useEffect(() => {
    api<{ theme?: SocialTheme; aiProvider: string | null }>("/api/social/posts?view=theme")
      .then(data => {
        setAi(Boolean(data.aiProvider));
        if (!data.theme) return;
        setSaved(data.theme);
        setTheme({ ...data.theme, useInPosts: true });
        setMain(data.theme.palette.accent);
      })
      .catch(show);
  }, [show]);

  useEffect(() => { if (step !== "origem") heading.current?.focus(); }, [step]);

  const patch = (next: Partial<SocialTheme>) => setTheme(t => ({ ...t, ...next }));
  function paint(a: string, c: string) {
    setMain(a);
    setSecond(c);
    if (/^#[0-9a-f]{6}$/i.test(a)) patch({ palette: paletteFromColors(a, c || undefined) });
  }
  function takeLogo(logo: LogoFile | null, siteColors: string[] = []) {
    setLogoFile(logo);
    patch({ logo: logo ? { src: logo.preview, ratio: logo.ratio, ...(logo.ink ? { ink: logo.ink } : {}) } : null, signature: logo ? (theme.signature && theme.signature !== "handle" ? theme.signature : "both") : "handle" });
    const all = mergeColors(logo?.colors ?? [], siteColors);
    if (all.length) {
      setColors(all);
      paint(all[0]!, all[1] ?? "");
    }
  }

  async function readSite(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !url.trim()) return;
    setBusy("Lendo o seu site…");
    try {
      const { brand } = await api<SiteAnswer>("/api/social/brand", { method: "POST", body: { url } });
      const logo = brand.logo ? await fetch(brand.logo).then(r => r.blob()).then(readLogo).catch(() => null) : null;
      const fonts = await fontsFromSite(brand.fonts).catch(() => null);
      takeLogo(logo, brand.colors);
      const unnamed = !theme.brandName.trim() || theme.brandName === UNNAMED;
      const guess = guessNiche(brand.topics);
      patch({
        brandName: unnamed ? brand.name : theme.brandName,
        handle: theme.handle || brand.handle,
        ...(fonts ? { fonts } : {}),
        aiPersona: theme.aiPersona?.trim() || brand.persona || brand.description,
      });
      if (guess) { niche.choose(guess); patch({ niche: guess }); }
      clear();
      setStep("marca");
    } catch (err) {
      show(err);
    } finally {
      setBusy("");
    }
  }

  async function startFromLogo(file: File | undefined) {
    if (!file) return;
    try {
      takeLogo(await readLogo(file));
      clear();
      setStep("marca");
    } catch (err) {
      show(err);
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy("Guardando a sua marca…");
    try {
      const logo = logoFile ? await uploadLogo(logoFile) : theme.logo?.src.startsWith("data:") ? null : theme.logo;
      const next: SocialTheme = { ...theme, brandName: theme.brandName.trim(), handle: withAt(theme.handle), logo, niche: niche.id, useInPosts: true, welcomedAt: new Date().toISOString() };
      const data = await api<{ theme: SocialTheme }>("/api/social/posts", { method: "POST", body: { action: "save_theme", theme: next } });
      setTheme(data.theme);
      setSaved(data.theme);
      setLogoFile(null);
      clear();
      setStep("posts");
    } catch (err) {
      show(err);
    } finally {
      setBusy("");
    }
  }

  /** Sai sem montar a marca; a pergunta não volta a aparecer sozinha. */
  async function skip() {
    if (saved && !saved.welcomedAt) {
      await api("/api/social/posts", { method: "POST", body: { action: "save_theme", theme: { ...saved, welcomedAt: new Date().toISOString() } } }).catch(() => {});
    }
    router.push("/admin/inicio");
  }

  const options = useMemo(
    () => TRIOS[trio % TRIOS.length]!.map(family => familyTemplates(family, "carousel")[0]).filter((t): t is StarterTemplate => !!t),
    [trio],
  );

  async function create(base: StarterTemplate) {
    if (busy || !base.family) return;
    setBusy("Montando o seu post…");
    try {
      const text = idea.trim();
      if (ai && text.length >= 8) {
        const data = await api<{ post: { id: string }; editUrl?: string }>("/api/social/generate", {
          method: "POST",
          body: { kind: "studio_doc", idea: text, output: "carousel", styleFamily: base.family, save: true, look: brandLook(nicheLook(niche.kit, base.family), theme), paletteId: brandStyle(theme)?.paletteId },
        });
        router.push(data.editUrl || `/admin/estudio/${encodeURIComponent(data.post.id)}`);
        return;
      }
      const template = templateForBrand(templateWithTitle(templateForNiche(base, niche.kit), text), theme);
      const first = template.blocks[0]?.props;
      const post = postFromTemplate(template, text || String(first?.title ?? first?.quote ?? template.name), text);
      await api("/api/social/posts", { method: "POST", body: { post } });
      router.push(`/admin/estudio/${encodeURIComponent(post.id)}`);
    } catch (err) {
      show(err);
      setBusy("");
    }
  }

  const steps: Array<{ id: Step; label: string }> = [{ id: "origem", label: "De onde vem" }, { id: "marca", label: "Sua marca" }, { id: "posts", label: "Primeiro post" }];
  const at = steps.findIndex(s => s.id === step);
  const signs = signatureOf(theme);

  return (
    <AdminShell crumbs={[{ label: "Montar minha marca" }]} actions={<button type="button" className={`${styles.button} ${styles.ghost}`} onClick={() => void skip()}>{step === "posts" ? "Ir para o Início" : "Fazer depois"}</button>}>
      <div className={styles.sheet}>
        <div className={`${styles.page} ${b.page}`}>
          <ol className={b.steps} aria-label="Etapas">
            {steps.map((s, i) => <li key={s.id} aria-current={s.id === step ? "step" : undefined} data-done={i < at || undefined}>{s.label}</li>)}
          </ol>

          {step === "origem" ? (
            <section className={b.origin}>
              <h1 className={b.heading}>Vamos deixar os posts com a <em>sua</em> cara</h1>
              <form className={b.site} onSubmit={event => void readSite(event)}>
                <label htmlFor="brand-site">Endereço do seu site</label>
                <div className={b.siteRow}>
                  <input id="brand-site" className={styles.input} value={url} onChange={e => setUrl(e.target.value)} placeholder="minhamarca.com.br" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
                  <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={Boolean(busy) || !url.trim()}>Ler o site</button>
                </div>
                <p className={styles.hint}>Trago o nome, as cores, as fontes e o logo. Você confere antes de salvar.</p>
              </form>
              <div className={b.others}>
                <label className={`${styles.button} ${b.fileButton}`}>
                  Começar pelo logo
                  <input type="file" accept="image/*,.svg" onChange={e => { void startFromLogo(e.target.files?.[0]); e.target.value = ""; }} />
                </label>
                <button type="button" className={styles.button} onClick={() => setStep("marca")}>Preencher à mão</button>
              </div>
            </section>
          ) : null}

          {step === "marca" ? (
            <form className={b.split} onSubmit={event => void save(event)}>
              <div className={b.form}>
                <h1 ref={heading} tabIndex={-1} className={b.heading}>É assim?</h1>
                <div className={b.two}>
                  <label className={styles.field}><span className={styles.label}>Nome da marca</span>
                    <input className={styles.input} required maxLength={60} value={theme.brandName === UNNAMED ? "" : theme.brandName} onChange={e => patch({ brandName: e.target.value })} />
                  </label>
                  <label className={styles.field}><span className={styles.label}>@ do Instagram</span>
                    <input className={styles.input} value={theme.handle} maxLength={40} placeholder="@suamarca" autoCapitalize="none" spellCheck={false} onChange={e => patch({ handle: e.target.value })} onBlur={e => patch({ handle: withAt(e.target.value) })} />
                  </label>
                </div>
                <LogoField logo={theme.logo ?? null} signature={signs.logo && signs.handle ? "both" : signs.logo ? "logo" : "handle"} onLogo={logo => takeLogo(logo)} onSignature={signature => patch({ signature })} onError={show} />
                <fieldset className={b.colors}>
                  <legend className={styles.label}>Cores</legend>
                  <label><input type="color" value={main || "#3E2A8D"} onChange={e => paint(e.target.value.toUpperCase(), second)} />Principal</label>
                  <label><input type="color" value={second || theme.palette.accentSoft} onChange={e => paint(main || theme.palette.accent, e.target.value.toUpperCase())} />Apoio</label>
                  {main && second ? <button type="button" className={`${styles.button} ${styles.small} ${styles.ghost}`} onClick={() => paint(second, main)}>Inverter</button> : null}
                  {colors.length > 1 ? (
                    <div className={b.found} role="group" aria-label="Usar como cor principal">
                      <span className={styles.hint}>Encontradas:</span>
                      {colors.map(c => <button key={c} type="button" style={{ background: c }} aria-label={`Usar ${c} como principal`} aria-pressed={main === c} onClick={() => paint(c, c === second ? main : second)} />)}
                    </div>
                  ) : null}
                </fieldset>
                <FontsField fonts={theme.fonts ?? null} onChange={fonts => patch({ fonts })} onError={show} />
                <NichePicker niche={niche} onError={show} />
                <label className={styles.field}><span className={styles.label}>Como a IA deve escrever</span>
                  <textarea className={styles.textarea} rows={3} maxLength={4000} value={theme.aiPersona ?? ""} onChange={e => patch({ aiPersona: e.target.value })} placeholder="Quem fala, para quem e em que tom. Ex.: falo com mães de primeira viagem, sem termos técnicos." />
                </label>
                <div className={b.actions}>
                  <button type="button" className={`${styles.button} ${styles.ghost}`} onClick={() => setStep("origem")}>Voltar</button>
                  <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={Boolean(busy)}>Salvar e ver três posts</button>
                </div>
              </div>
              <aside className={b.preview} aria-label="Prévia com a sua marca">
                {options.map(t => <div key={t.id}><TemplateThumb draft template={t} theme={theme} niche={niche.kit} /></div>)}
              </aside>
            </form>
          ) : null}

          {step === "posts" ? (
            <section className={b.form}>
              <h1 ref={heading} tabIndex={-1} className={b.heading}>Escolha o seu primeiro post</h1>
              <label className={styles.field}><span className={styles.label}>Sobre o que é? Se ainda não sabe, escolha um dos exemplos.</span>
                <input className={styles.input} value={idea} maxLength={300} onChange={e => setIdea(e.target.value)} placeholder={niche.kit?.covers[1]?.[0] ?? "Uma dica que você repete toda semana"} />
              </label>
              {!ai ? (
                <details className={b.more}>
                  <summary>Quer que a IA escreva as páginas? Conecte em dois minutos</summary>
                  <AiConnect onConnected={() => { setAi(true); show("IA conectada. Escreva o assunto e escolha um estilo.", "good"); }} />
                </details>
              ) : null}
              <ul className={b.options}>
                {options.map(t => (
                  <li key={t.id}>
                    <button type="button" className={b.option} disabled={Boolean(busy)} onClick={() => void create(t)}>
                      <TemplateThumb draft template={t} theme={theme} niche={niche.kit} title={title || undefined} />
                      <strong>{packName(t.family!)}</strong>
                      <span className={styles.hint}>{t.blocks.length} páginas prontas para editar</span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className={b.actions}>
                <button type="button" className={`${styles.button} ${styles.ghost}`} onClick={() => setStep("marca")}>Ajustar a marca</button>
                <button type="button" className={styles.button} onClick={() => setTrio(n => n + 1)}>Ver outros três</button>
                <Link href="/admin/modelos" className={`${styles.button} ${styles.ghost}`}>Ver todos os modelos</Link>
              </div>
            </section>
          ) : null}
        </div>
      </div>
      <BusyOverlay label={busy} />
      <Toast toast={toast} onClose={clear} />
    </AdminShell>
  );
}
