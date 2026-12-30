"use client";
/* eslint-disable @next/next/no-img-element -- prévia do logo salvo na marca. */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { brandLook, brandStyle, normalizeHex, paletteFromColors, signatureOf, templateForBrand } from "@/lib/social/brandLook";
import { contrastRatio, type StyleFamily } from "@/lib/social/canvas";
import { familyTemplates, packName, templateWithTitle } from "@/lib/social/familyPreview";
import { guessNiche } from "@/lib/social/nicheGuess";
import { rankPacks } from "@/lib/social/nicheRanking";
import { GENERAL_NICHE, nicheById, nicheLook, templateForNiche } from "@/lib/social/niches";
import {
  buildOnboardingReloginHref,
  classifyOnboardingError,
  clearOnboardingDraft,
  CURATED_BRAND_COLOR_PAIRS,
  inferBrandNameFromUrl,
  isBrandConfigured,
  isLegacyPlaceholderBrandName,
  readOnboardingDraft,
  saveOnboardingDraft,
  type OnboardingDraft,
  type OnboardingDraftStep,
  type OnboardingErrorKind,
  type OnboardingStep,
} from "@/lib/social/onboardingDraft";
import { postFromTemplate } from "@/lib/social/postFromTemplate";
import { NEUTRAL_SOCIAL_THEME } from "@/lib/social/presets";
import type { StarterTemplate } from "@/lib/social/starterTemplates";
import type { SocialTheme } from "@/lib/social/types";
import { getCachedEmail } from "../AdminAuthGate";
import AdminShell from "../AdminShell";
import BusyOverlay from "../BusyOverlay";
import AiConnect from "../connect/AiConnect";
import { api, Toast, useToast } from "../client";
import { ChevronDownIcon } from "../icons";
import NichePicker from "../studio/NichePicker";
import { TemplateThumb } from "../studio/SlideThumb";
import { ORIGINAL, useNiche } from "../studio/useNiche";
import styles from "../admin.module.css";
import { fontsFromSite, mergeColors, readLogo, uploadLogo, type LogoFile } from "./brandClient";
import { FontsField, LogoField } from "./BrandKit";
import b from "./brand.module.css";

type SiteAnswer = {
  brand: {
    name: string;
    description: string;
    handle: string;
    colors: string[];
    fonts: string[];
    logo: string | null;
    topics: string;
    persona: string;
  };
};

type RecoveryState = {
  kind: OnboardingErrorKind;
  message: string;
  serverWorkspaceName?: string;
  storageSaved?: boolean;
  retry?: () => void;
};

const FALLBACK_TRIOS: StyleFamily[][] = [
  ["respiro", "tiragem", "ensaio"],
  ["revista", "colagem", "cena"],
  ["mesa", "numerada", "poster"],
];
const UNNAMED = NEUTRAL_SOCIAL_THEME.brandName;
const withAt = (v: string) => {
  const h = v.trim().replace(/^@+/, "").replace(/\s+/g, "");
  return h ? `@${h}` : "";
};
const formatContrast = (ratio: number) => `${ratio.toFixed(1).replace(".", ",")}:1`;

/** Boas-vindas: de um site, um logo ou só um nome até três posts prontos com a marca da pessoa. */
export default function BrandStart({
  accountEmail = "",
  workspaceId = "",
  workspaceName = "",
  returnTo = "/admin/inicio",
  resume = false,
}: {
  accountEmail?: string;
  workspaceId?: string;
  workspaceName?: string;
  returnTo?: string;
  resume?: boolean;
}) {
  const router = useRouter();
  const { toast, show, clear } = useToast();
  const effectiveWorkspaceId = workspaceId.trim() || "default";
  const effectiveEmail = (accountEmail.trim() || getCachedEmail() || "").trim();

  const [saved, setSaved] = useState<SocialTheme | null>(null);
  const [theme, setTheme] = useState<SocialTheme>({ ...NEUTRAL_SOCIAL_THEME, useInPosts: true });
  const [ai, setAi] = useState(false);
  const [step, setStep] = useState<OnboardingStep>("origem");
  const [hydrated, setHydrated] = useState(false);
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [url, setUrl] = useState("");
  const [siteError, setSiteError] = useState("");
  const [colors, setColors] = useState<string[]>([]);
  const [main, setMain] = useState("");
  const [mainHexInput, setMainHexInput] = useState("");
  const [second, setSecond] = useState("");
  const [secondHexInput, setSecondHexInput] = useState("");
  const [logoFile, setLogoFile] = useState<LogoFile | null>(null);
  const [selectedNicheId, setSelectedNicheId] = useState("geral");
  const [brandNameError, setBrandNameError] = useState("");
  const [busy, setBusy] = useState("");
  const [recovery, setRecovery] = useState<RecoveryState | null>(null);
  const [switchingBack, setSwitchingBack] = useState(false);
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);
  const [idea, setIdea] = useState("");
  const [trio, setTrio] = useState(0);

  const heading = useRef<HTMLHeadingElement>(null);
  const brandNameInput = useRef<HTMLInputElement>(null);
  const niche = useNiche(theme.handle, theme.niche);
  const title = useDeferredValue(idea.trim());

  const activeNicheKit = useMemo(() => {
    if (selectedNicheId === ORIGINAL) return null;
    return niche.custom.find(k => k.id === selectedNicheId) ?? nicheById(selectedNicheId) ?? GENERAL_NICHE;
  }, [niche.custom, selectedNicheId]);

  const draftSnapshot = useMemo<OnboardingDraft>(() => ({
    step: (step === "resumo" ? "origem" : step) as OnboardingDraftStep,
    url,
    brandName: theme.brandName === UNNAMED ? "" : theme.brandName,
    handle: theme.handle,
    mainColor: main,
    secondColor: second,
    colors,
    nicheId: selectedNicheId,
    aiPersona: theme.aiPersona ?? "",
    ...(theme.signature ? { signature: theme.signature } : {}),
    idea,
    updatedAt: new Date().toISOString(),
  }), [colors, idea, main, second, selectedNicheId, step, theme.aiPersona, theme.brandName, theme.handle, theme.signature, url]);

  const draftRef = useRef(draftSnapshot);
  useEffect(() => {
    draftRef.current = draftSnapshot;
  }, [draftSnapshot]);

  const handleRequestError = useCallback((err: unknown, retry?: () => void) => {
    const classified = classifyOnboardingError(err);
    if (classified.kind === "unauthorized") {
      const storageSaved = saveOnboardingDraft(effectiveEmail, effectiveWorkspaceId, {
        ...draftRef.current,
        updatedAt: new Date().toISOString(),
      });
      setRecovery({ kind: "unauthorized", message: classified.message, storageSaved });
      return;
    }
    if (classified.kind === "workspace_mismatch") {
      saveOnboardingDraft(effectiveEmail, effectiveWorkspaceId, {
        ...draftRef.current,
        updatedAt: new Date().toISOString(),
      });
      setRecovery({
        kind: "workspace_mismatch",
        message: classified.message,
        serverWorkspaceName: classified.serverWorkspaceName,
      });
      return;
    }
    setRecovery({ kind: "network", message: classified.message, retry });
  }, [effectiveEmail, effectiveWorkspaceId]);

  useEffect(() => {
    let active = true;
    api<{ theme?: SocialTheme; aiProvider: string | null }>("/api/social/posts?view=theme")
      .then(data => {
        if (!active) return;
        setAi(Boolean(data.aiProvider));
        const serverTheme = data.theme ?? null;
        if (serverTheme) {
          setSaved(serverTheme);
          setTheme({ ...serverTheme, useInPosts: true });
          const serverMain = serverTheme.palette.accent;
          const serverSecond = serverTheme.palette.accentSoft;
          setMain(serverMain);
          setMainHexInput(serverMain);
          setSecond(serverSecond);
          setSecondHexInput(serverSecond);
          setSelectedNicheId(serverTheme.niche || niche.id || "geral");
        }

        const draft = readOnboardingDraft(effectiveEmail, effectiveWorkspaceId);
        if (draft) {
          setUrl(draft.url);
          setColors(draft.colors);
          setMain(draft.mainColor);
          setMainHexInput(draft.mainColor);
          setSecond(draft.secondColor);
          setSecondHexInput(draft.secondColor);
          if (draft.nicheId) setSelectedNicheId(draft.nicheId);
          setIdea(draft.idea);
          setTheme(prev => {
            const base = serverTheme ? { ...serverTheme, useInPosts: true } : prev;
            const validMain = normalizeHex(draft.mainColor);
            const validSecond = normalizeHex(draft.secondColor);
            return {
              ...base,
              brandName: draft.brandName || (serverTheme ? serverTheme.brandName : UNNAMED),
              handle: draft.handle || base.handle,
              aiPersona: draft.aiPersona,
              ...(draft.signature ? { signature: draft.signature } : {}),
              ...(draft.nicheId ? { niche: draft.nicheId } : {}),
              ...(validMain ? { palette: paletteFromColors(validMain, validSecond ?? undefined) } : {}),
              useInPosts: true,
            };
          });
          setRestoredDraft(true);
          setStep(draft.step);
        } else if (isBrandConfigured(serverTheme)) {
          setStep("resumo");
        } else {
          setStep("origem");
          if (workspaceName && !isLegacyPlaceholderBrandName(workspaceName)) {
            setTheme(prev => {
              const isEmpty = !prev.brandName.trim() || prev.brandName === UNNAMED;
              return isEmpty ? { ...prev, brandName: workspaceName } : prev;
            });
          }
        }
        setHydrated(true);
      })
      .catch(err => {
        if (!active) return;
        const draft = readOnboardingDraft(effectiveEmail, effectiveWorkspaceId);
        if (draft) {
          setUrl(draft.url);
          setColors(draft.colors);
          setMain(draft.mainColor);
          setMainHexInput(draft.mainColor);
          setSecond(draft.secondColor);
          setSecondHexInput(draft.secondColor);
          if (draft.nicheId) setSelectedNicheId(draft.nicheId);
          setIdea(draft.idea);
          setRestoredDraft(true);
          setStep(draft.step);
        }
        handleRequestError(err);
        setHydrated(true);
      });
    return () => {
      active = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveEmail, effectiveWorkspaceId]);

  useEffect(() => {
    if (!hydrated || step === "resumo" || (step === "posts" && !idea.trim())) return;
    saveOnboardingDraft(effectiveEmail, effectiveWorkspaceId, draftSnapshot);
  }, [draftSnapshot, effectiveEmail, effectiveWorkspaceId, hydrated, idea, step]);

  useEffect(() => {
    if (hydrated && step !== "origem") heading.current?.focus();
  }, [hydrated, step]);

  const patch = (next: Partial<SocialTheme>) => setTheme(t => ({ ...t, ...next }));

  function paint(a: string, c: string) {
    const cleanA = normalizeHex(a) ?? a;
    const cleanC = normalizeHex(c) ?? c;
    setMain(cleanA);
    setMainHexInput(cleanA);
    setSecond(cleanC);
    setSecondHexInput(cleanC);
    if (normalizeHex(cleanA)) {
      patch({ palette: paletteFromColors(cleanA, normalizeHex(cleanC) ?? undefined) });
    }
  }

  function handleHexInput(kind: "main" | "second", value: string) {
    if (kind === "main") {
      setMainHexInput(value);
      const valid = normalizeHex(value);
      if (valid) {
        setMain(valid);
        patch({ palette: paletteFromColors(valid, normalizeHex(second) ?? undefined) });
      }
      return;
    }
    setSecondHexInput(value);
    const valid = normalizeHex(value);
    if (valid) {
      setSecond(valid);
      const validMain = normalizeHex(main) ?? theme.palette.accent;
      patch({ palette: paletteFromColors(validMain, valid) });
    }
  }

  function takeLogo(logo: LogoFile | null, siteColors: string[] = []) {
    setLogoFile(logo);
    patch({
      logo: logo ? { src: logo.preview, ratio: logo.ratio, ...(logo.ink ? { ink: logo.ink } : {}) } : null,
      signature: logo ? (theme.signature && theme.signature !== "handle" ? theme.signature : "both") : "handle",
    });
    const all = mergeColors(logo?.colors ?? [], siteColors);
    if (all.length) {
      setColors(all);
      paint(all[0]!, all[1] ?? second);
    }
  }

  function goToManualFromUrl() {
    setSiteError("");
    const inferred = inferBrandNameFromUrl(url);
    const currentName = theme.brandName === UNNAMED ? "" : theme.brandName.trim();
    if (!currentName && inferred) {
      patch({ brandName: inferred });
    } else if (!currentName && workspaceName && !isLegacyPlaceholderBrandName(workspaceName)) {
      patch({ brandName: workspaceName });
    }
    setStep("marca");
  }

  async function readSite(event?: React.FormEvent) {
    event?.preventDefault();
    if (busy || !url.trim()) return;
    setSiteError("");
    setRecovery(null);
    setBusy("Lendo o seu site…");
    try {
      const { brand } = await api<SiteAnswer>("/api/social/brand", {
        method: "POST",
        body: { url, workspaceId: effectiveWorkspaceId },
      });
      const logo = brand.logo ? await fetch(brand.logo).then(r => r.blob()).then(readLogo).catch(() => null) : null;
      const fonts = await fontsFromSite(brand.fonts).catch(() => null);
      takeLogo(logo, brand.colors);
      const unnamed = !theme.brandName.trim() || theme.brandName === UNNAMED || isLegacyPlaceholderBrandName(theme.brandName);
      const guess = guessNiche(brand.topics);
      patch({
        brandName: unnamed ? brand.name : theme.brandName,
        handle: theme.handle || brand.handle,
        ...(fonts ? { fonts } : {}),
        aiPersona: theme.aiPersona?.trim() || brand.persona || brand.description,
        ...(guess ? { niche: guess } : {}),
      });
      if (guess) setSelectedNicheId(guess);
      clear();
      setStep("marca");
    } catch (err) {
      const classified = classifyOnboardingError(err);
      if (classified.kind === "unauthorized" || classified.kind === "workspace_mismatch") {
        handleRequestError(err);
      } else {
        setSiteError("Não conseguimos ler esse site agora. Você pode preencher em 1 minuto.");
      }
    } finally {
      setBusy("");
    }
  }

  async function startFromLogo(file: File | undefined) {
    if (!file) return;
    try {
      takeLogo(await readLogo(file));
      clear();
      setSiteError("");
      setStep("marca");
    } catch (err) {
      show(err);
    }
  }

  async function save(event?: React.FormEvent) {
    event?.preventDefault();
    if (busy) return;
    const cleanName = (theme.brandName === UNNAMED ? "" : theme.brandName).trim();
    if (!cleanName) {
      setBrandNameError("Informe o nome da sua marca para continuar.");
      brandNameInput.current?.focus();
      return;
    }
    setBrandNameError("");
    setRecovery(null);
    setBusy("Salvando sua marca…");
    try {
      const logo = logoFile ? await uploadLogo(logoFile) : theme.logo?.src.startsWith("data:") ? null : theme.logo;
      const next: SocialTheme = {
        ...theme,
        brandName: cleanName,
        handle: withAt(theme.handle),
        logo,
        niche: selectedNicheId,
        useInPosts: true,
        welcomedAt: new Date().toISOString(),
      };
      const data = await api<{ theme: SocialTheme }>("/api/social/posts", {
        method: "POST",
        body: { action: "save_theme", workspaceId: effectiveWorkspaceId, theme: next },
      });
      clearOnboardingDraft(effectiveWorkspaceId);
      setRestoredDraft(false);
      niche.choose(selectedNicheId);
      setTheme(data.theme);
      setSaved(data.theme);
      setLogoFile(null);
      show("✓ Marca salva", "good");
      setStep("posts");
    } catch (err) {
      handleRequestError(err, () => void save());
    } finally {
      setBusy("");
    }
  }

  function discardDraft() {
    clearOnboardingDraft(effectiveWorkspaceId);
    setRestoredDraft(false);
    setSiteError("");
    setRecovery(null);
    setUrl("");
    setColors([]);
    setIdea("");
    setLogoFile(null);
    if (isBrandConfigured(saved)) {
      setTheme({ ...saved!, useInPosts: true });
      setMain(saved!.palette.accent);
      setMainHexInput(saved!.palette.accent);
      setSecond(saved!.palette.accentSoft);
      setSecondHexInput(saved!.palette.accentSoft);
      setSelectedNicheId(saved!.niche || "geral");
      setStep("resumo");
    } else {
      setTheme({
        ...NEUTRAL_SOCIAL_THEME,
        brandName: workspaceName && !isLegacyPlaceholderBrandName(workspaceName) ? workspaceName : NEUTRAL_SOCIAL_THEME.brandName,
        useInPosts: true,
      });
      setMain("");
      setMainHexInput("");
      setSecond("");
      setSecondHexInput("");
      setSelectedNicheId("geral");
      setStep("origem");
    }
  }

  async function switchBackToExpectedWorkspace() {
    if (switchingBack) return;
    setSwitchingBack(true);
    try {
      await api("/api/workspaces", { method: "POST", body: { action: "switch", workspaceId: effectiveWorkspaceId } });
      setRecovery(null);
      show(`Espaço ativo restaurado: ${workspaceName || effectiveWorkspaceId}`, "good");
    } catch (err) {
      show(err);
    } finally {
      setSwitchingBack(false);
    }
  }

  /** Sai sem bloquear; grava welcomedAt somente se ainda não houver marca configurada nem registro prévio. */
  async function skip() {
    if (step !== "posts" && step !== "resumo" && saved && !isBrandConfigured(saved) && !saved.welcomedAt) {
      await api("/api/social/posts", {
        method: "POST",
        body: { action: "save_theme", workspaceId: effectiveWorkspaceId, theme: { ...saved, welcomedAt: new Date().toISOString() } },
      }).catch(() => {});
    }
    router.push(returnTo);
  }

  const rankedFamilies = useMemo(() => {
    const { best, others } = rankPacks(activeNicheKit);
    const ordered = [...best, ...others];
    return ordered.filter(family => familyTemplates(family, "carousel").length > 0);
  }, [activeNicheKit]);

  const options = useMemo(() => {
    const pool = rankedFamilies.length >= 3 ? rankedFamilies : FALLBACK_TRIOS.flat();
    const start = (trio * 3) % pool.length;
    const picked: StarterTemplate[] = [];
    for (let i = 0; i < pool.length && picked.length < 3; i++) {
      const family = pool[(start + i) % pool.length]!;
      const template = familyTemplates(family, "carousel")[0];
      if (template && !picked.some(item => item.id === template.id)) picked.push(template);
    }
    return picked;
  }, [rankedFamilies, trio]);

  async function create(base: StarterTemplate) {
    if (busy || !base.family) return;
    setRecovery(null);
    setBusy("Montando o seu post…");
    try {
      const text = idea.trim();
      if (ai && text.length >= 8) {
        const data = await api<{ post: { id: string }; editUrl?: string }>("/api/social/generate", {
          method: "POST",
          body: {
            kind: "studio_doc",
            workspaceId: effectiveWorkspaceId,
            idea: text,
            output: "carousel",
            styleFamily: base.family,
            save: true,
            look: brandLook(nicheLook(activeNicheKit, base.family), theme),
            paletteId: brandStyle(theme)?.paletteId,
          },
        });
        router.push(data.editUrl || `/admin/estudio/${encodeURIComponent(data.post.id)}`);
        return;
      }
      const template = templateForBrand(templateWithTitle(templateForNiche(base, activeNicheKit), text), theme);
      const first = template.blocks[0]?.props;
      const post = postFromTemplate(template, text || String(first?.title ?? first?.quote ?? template.name), text);
      await api("/api/social/posts", {
        method: "POST",
        body: { workspaceId: effectiveWorkspaceId, post },
      });
      router.push(`/admin/estudio/${encodeURIComponent(post.id)}`);
    } catch (err) {
      handleRequestError(err, () => void create(base));
      setBusy("");
    }
  }

  const steps: Array<{ id: OnboardingDraftStep; label: string }> = [
    { id: "origem", label: "De onde vem" },
    { id: "marca", label: "Sua marca" },
    { id: "posts", label: "Primeiro post" },
  ];
  const at = steps.findIndex(s => s.id === step);
  const signs = signatureOf(theme);
  const activeContrast = contrastRatio(theme.palette.accent, theme.palette.background);
  const contrastOk = activeContrast >= 4.5;
  const reloginHref = buildOnboardingReloginHref(returnTo);
  const savedNicheLabel = activeNicheKit?.label ?? (selectedNicheId === ORIGINAL ? "Textos originais dos modelos" : GENERAL_NICHE.label);
  const savedFontsLabel = theme.fonts ? `${theme.fonts.title.family} + ${theme.fonts.body.family}` : "As de cada estilo";

  return (
    <AdminShell
      crumbs={[{ label: "Montar minha marca" }]}
      actions={(
        <button type="button" className={`${styles.button} ${styles.ghost} ${b.headerAction}`} onClick={() => void skip()}>
          {step === "posts" || step === "resumo" ? "Ir para o Início" : "Pular por enquanto"}
        </button>
      )}
    >
      <div className={styles.sheet}>
        <div className={`${styles.page} ${b.page}`}>
          <div className={b.topBar}>
            <div className={b.topContext}>
              {workspaceName ? (
                <span className={b.workspacePill} title={`Espaço ativo: ${workspaceName}`}>
                  <span>Espaço:</span> <strong>{workspaceName}</strong>
                </span>
              ) : <span />}
              {step !== "resumo" ? (
                <button type="button" className={`${styles.button} ${styles.ghost} ${b.mobileSkip}`} onClick={() => void skip()}>
                  {step === "posts" ? "Ir para o Início" : "Pular por enquanto"}
                </button>
              ) : null}
            </div>
            {step !== "resumo" ? (
              <ol className={b.steps} aria-label="Etapas">
                {steps.map((s, i) => (
                  <li key={s.id} aria-current={s.id === step ? "step" : undefined} data-done={i < at || undefined}>
                    {s.label}
                  </li>
                ))}
              </ol>
            ) : null}
          </div>

          {restoredDraft && step !== "resumo" ? (
            <div className={b.draftNotice} role="status" aria-live="polite">
              <span>{resume ? "Sessão retomada — continuando de onde você parou." : "Continuando de onde você parou."}</span>
              <button type="button" className={`${styles.button} ${styles.small} ${styles.ghost} ${b.minTouch} ${b.textAction}`} onClick={discardDraft}>
                Descartar rascunho
              </button>
            </div>
          ) : null}

          {recovery ? (
            <div className={b.recovery} data-kind={recovery.kind} role="alert" aria-live="assertive">
              {recovery.kind === "unauthorized" ? (
                <>
                  <p>
                    {recovery.storageSaved === false
                      ? "Sua sessão expirou ou mudou em outra aba. O armazenamento deste navegador está indisponível — copie o que você preencheu antes de entrar de novo."
                      : "Sua sessão expirou ou mudou em outra aba. Guardamos o que você preencheu neste navegador."}
                  </p>
                  <div className={b.recoveryActions}>
                    <a href={reloginHref} className={`${styles.button} ${styles.primary} ${b.minTouch}`}>
                      Entrar novamente e continuar
                    </a>
                    <button type="button" className={`${styles.button} ${styles.ghost} ${b.minTouch} ${b.textAction}`} onClick={() => setRecovery(null)}>
                      Fechar aviso
                    </button>
                  </div>
                </>
              ) : null}

              {recovery.kind === "workspace_mismatch" ? (
                <>
                  <p>
                    Esta aba é do espaço <strong>{workspaceName || effectiveWorkspaceId}</strong>, mas sua sessão agora está em outro espaço
                    {recovery.serverWorkspaceName ? <> (<strong>{recovery.serverWorkspaceName}</strong>)</> : null}. Nada foi gravado no espaço alheio.
                  </p>
                  <div className={b.recoveryActions}>
                    <button
                      type="button"
                      className={`${styles.button} ${styles.primary} ${b.minTouch}`}
                      disabled={switchingBack}
                      onClick={() => void switchBackToExpectedWorkspace()}
                    >
                      {switchingBack ? "Voltando…" : `Trocar de volta para ${workspaceName || "este espaço"}`}
                    </button>
                    <button
                      type="button"
                      className={`${styles.button} ${styles.ghost} ${b.minTouch} ${b.textAction}`}
                      onClick={() => window.location.reload()}
                    >
                      Recarregar no espaço atual
                    </button>
                  </div>
                </>
              ) : null}

              {recovery.kind === "network" ? (
                <>
                  <p>Não conseguimos salvar agora. Suas informações continuam aqui.</p>
                  <div className={b.recoveryActions}>
                    {recovery.retry ? (
                      <button
                        type="button"
                        className={`${styles.button} ${styles.primary} ${b.minTouch}`}
                        onClick={() => {
                          const fn = recovery.retry;
                          setRecovery(null);
                          fn?.();
                        }}
                      >
                        Tentar novamente
                      </button>
                    ) : null}
                    <button type="button" className={`${styles.button} ${styles.ghost} ${b.minTouch} ${b.textAction}`} onClick={() => setRecovery(null)}>
                      Fechar aviso
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          ) : null}

          {step === "resumo" ? (
            <section className={b.summary} aria-labelledby="brand-summary-heading">
              <div className={b.summaryCopy}>
                <span className={b.summaryKicker}>Marca configurada</span>
                <h1 id="brand-summary-heading" ref={heading} tabIndex={-1} className={b.heading}>
                  Resumo da sua marca
                </h1>
                <div className={b.summaryCard}>
                  <div className={b.summaryIdentity}>
                    {theme.logo?.src ? (
                      <span className={b.logo}><img src={theme.logo.src} alt={`Logo de ${theme.brandName}`} /></span>
                    ) : null}
                    <div>
                      <strong className={b.summaryBrand}>{theme.brandName}</strong>
                      {theme.handle ? <p className={b.summaryHandle}>{theme.handle}</p> : null}
                    </div>
                  </div>
                  <dl className={b.summaryMeta}>
                    <div>
                      <dt>Nicho</dt>
                      <dd>{savedNicheLabel}</dd>
                    </div>
                    <div>
                      <dt>Tipografia</dt>
                      <dd>{savedFontsLabel}</dd>
                    </div>
                    <div>
                      <dt>Paleta</dt>
                      <dd className={b.summarySwatches}>
                        <span><i style={{ background: theme.palette.accent }} aria-hidden="true" />{theme.palette.accent.toUpperCase()}</span>
                        <span><i style={{ background: theme.palette.accentSoft }} aria-hidden="true" />{theme.palette.accentSoft.toUpperCase()}</span>
                      </dd>
                    </div>
                  </dl>
                </div>
                <div className={b.actions}>
                  <button type="button" className={`${styles.button} ${styles.primary} ${b.minTouch}`} onClick={() => setStep("posts")}>
                    Criar um post com minha marca
                  </button>
                  <button type="button" className={`${styles.button} ${b.minTouch}`} onClick={() => setStep("marca")}>
                    Revisar identidade
                  </button>
                  <button type="button" className={`${styles.button} ${styles.ghost} ${b.minTouch}`} onClick={() => router.push(returnTo)}>
                    Ir para o Início
                  </button>
                </div>
              </div>
              {options[0] ? (
                <aside className={b.summaryPreview} aria-label="Prévia da sua marca">
                  <TemplateThumb draft template={options[0]} theme={theme} niche={activeNicheKit} />
                </aside>
              ) : null}
            </section>
          ) : null}

          {step === "origem" ? (
            <section className={b.origin}>
              <h1 className={b.heading}>Vamos deixar os posts com a <em>sua</em> cara</h1>
              <form className={b.site} onSubmit={event => void readSite(event)}>
                <label htmlFor="brand-site">Endereço do seu site</label>
                <div className={b.siteRow}>
                  <input
                    id="brand-site"
                    className={`${styles.input} ${b.minTouch}`}
                    value={url}
                    onChange={e => {
                      setUrl(e.target.value);
                      if (siteError) setSiteError("");
                    }}
                    placeholder="minhamarca.com.br"
                    inputMode="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-invalid={siteError ? true : undefined}
                    aria-describedby={siteError ? "brand-site-error" : undefined}
                  />
                  <button type="submit" className={`${styles.button} ${styles.primary} ${b.minTouch}`} disabled={Boolean(busy) || !url.trim()}>
                    Ler o site
                  </button>
                </div>
                {siteError ? (
                  <div id="brand-site-error" className={b.inlineError} role="alert">
                    <p>{siteError}</p>
                    <div className={b.actions}>
                      <button type="button" className={`${styles.button} ${styles.primary} ${b.minTouch}`} onClick={goToManualFromUrl}>
                        Preencher à mão
                      </button>
                      <button type="button" className={`${styles.button} ${styles.ghost} ${b.minTouch}`} onClick={() => void readSite()}>
                        Tentar novamente
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className={styles.hint}>Trago o nome, as cores, as fontes e o logo. Você confere antes de salvar.</p>
                )}
              </form>
              <div className={b.others}>
                <label className={`${styles.button} ${b.fileButton} ${b.minTouch}`}>
                  Começar pelo logo
                  <input type="file" accept="image/*,.svg" onChange={e => { void startFromLogo(e.target.files?.[0]); e.target.value = ""; }} />
                </label>
                {!siteError ? (
                  <button type="button" className={`${styles.button} ${b.minTouch}`} onClick={goToManualFromUrl}>
                    Preencher à mão
                  </button>
                ) : null}
              </div>
            </section>
          ) : null}

          {step === "marca" ? (
            <form className={b.split} noValidate onSubmit={event => void save(event)}>
              <div className={b.form}>
                <h1 ref={heading} tabIndex={-1} className={b.heading}>É assim?</h1>
                <div className={b.two}>
                  <label className={styles.field}>
                    <span className={styles.label}>Nome da marca</span>
                    <input
                      ref={brandNameInput}
                      className={`${styles.input} ${b.minTouch}`}
                      required
                      maxLength={60}
                      value={theme.brandName === UNNAMED ? "" : theme.brandName}
                      aria-invalid={brandNameError ? true : undefined}
                      aria-describedby={brandNameError ? "brand-name-error" : undefined}
                      onChange={e => {
                        patch({ brandName: e.target.value });
                        if (brandNameError) setBrandNameError("");
                      }}
                    />
                    {brandNameError ? (
                      <span id="brand-name-error" className={b.fieldError} role="alert" aria-live="polite">
                        {brandNameError}
                      </span>
                    ) : null}
                  </label>
                  <label className={styles.field}>
                    <span className={styles.label}>@ do Instagram</span>
                    <input
                      className={`${styles.input} ${b.minTouch}`}
                      value={theme.handle}
                      maxLength={40}
                      placeholder="@suamarca"
                      autoCapitalize="none"
                      spellCheck={false}
                      onChange={e => patch({ handle: e.target.value })}
                      onBlur={e => patch({ handle: withAt(e.target.value) })}
                    />
                  </label>
                </div>

                <LogoField
                  logo={theme.logo ?? null}
                  signature={signs.logo && signs.handle ? "both" : signs.logo ? "logo" : "handle"}
                  onLogo={logo => takeLogo(logo)}
                  onSignature={signature => patch({ signature })}
                  onError={show}
                />

                <fieldset className={b.colors}>
                  <legend className={styles.label}>Cores</legend>
                  <div className={b.colorPairs} role="group" aria-label="Duplas de cores sugeridas">
                    {CURATED_BRAND_COLOR_PAIRS.map(pair => {
                      const pressed = (normalizeHex(main) ?? theme.palette.accent.toUpperCase()) === pair.main.toUpperCase()
                        && (normalizeHex(second) ?? theme.palette.accentSoft.toUpperCase()) === pair.second.toUpperCase();
                      return (
                        <button
                          key={pair.id}
                          type="button"
                          className={b.colorPair}
                          aria-pressed={pressed}
                          onClick={() => paint(pair.main, pair.second)}
                        >
                          <span className={b.pairDots} aria-hidden="true">
                            <i style={{ background: pair.main }} />
                            <i style={{ background: pair.second }} />
                          </span>
                          <span>{pair.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className={b.colorPickers}>
                    <div className={b.colorControl}>
                      <span className={styles.hint}>Principal</span>
                      <div className={b.colorInputs}>
                        <input
                          type="color"
                          aria-label="Seletor de cor principal"
                          value={normalizeHex(main) ?? theme.palette.accent}
                          onChange={e => paint(e.target.value.toUpperCase(), second || theme.palette.accentSoft)}
                        />
                        <input
                          type="text"
                          className={`${styles.input} ${b.hexInput}`}
                          aria-label="Código hexadecimal da cor principal"
                          value={mainHexInput || theme.palette.accent}
                          maxLength={7}
                          spellCheck={false}
                          autoCapitalize="characters"
                          onChange={e => handleHexInput("main", e.target.value)}
                          onBlur={() => setMainHexInput(normalizeHex(mainHexInput) ?? (normalizeHex(main) ?? theme.palette.accent))}
                        />
                      </div>
                    </div>

                    <div className={b.colorControl}>
                      <span className={styles.hint}>Apoio</span>
                      <div className={b.colorInputs}>
                        <input
                          type="color"
                          aria-label="Seletor de cor de apoio"
                          value={normalizeHex(second) ?? theme.palette.accentSoft}
                          onChange={e => paint(main || theme.palette.accent, e.target.value.toUpperCase())}
                        />
                        <input
                          type="text"
                          className={`${styles.input} ${b.hexInput}`}
                          aria-label="Código hexadecimal da cor de apoio"
                          value={secondHexInput || theme.palette.accentSoft}
                          maxLength={7}
                          spellCheck={false}
                          autoCapitalize="characters"
                          onChange={e => handleHexInput("second", e.target.value)}
                          onBlur={() => setSecondHexInput(normalizeHex(secondHexInput) ?? (normalizeHex(second) ?? theme.palette.accentSoft))}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      className={`${styles.button} ${styles.ghost} ${b.minTouch}`}
                      onClick={() => paint(second || theme.palette.accentSoft, main || theme.palette.accent)}
                    >
                      ⇄ Inverter contraste
                    </button>
                  </div>

                  <p className={b.contrastBadge} data-ok={contrastOk || undefined} aria-live="polite">
                    {contrastOk
                      ? `Contraste AA · ${formatContrast(activeContrast)}`
                      : `Contraste baixo · ${formatContrast(activeContrast)} — experimente inverter ou escurecer a cor principal`}
                  </p>

                  {colors.length > 1 ? (
                    <div className={b.found} role="group" aria-label="Usar como cor principal">
                      <span className={styles.hint}>Encontradas:</span>
                      {colors.map(c => (
                        <button
                          key={c}
                          type="button"
                          className={b.swatchBtn}
                          aria-label={`Usar ${c} como principal`}
                          aria-pressed={(normalizeHex(main) ?? "") === c.toUpperCase()}
                          onClick={() => paint(c, c === second ? main : second)}
                        >
                          <span style={{ background: c }} aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  ) : null}
                </fieldset>

                <FontsField fonts={theme.fonts ?? null} onChange={fonts => patch({ fonts })} onError={show} />

                <NichePicker
                  niche={niche}
                  variant="chips"
                  selectedId={selectedNicheId}
                  onSelect={id => {
                    setSelectedNicheId(id);
                    patch({ niche: id });
                  }}
                  onError={err => handleRequestError(err)}
                />

                <label className={styles.field}>
                  <span className={styles.label}>Como a IA deve escrever</span>
                  <textarea
                    className={styles.textarea}
                    rows={3}
                    maxLength={4000}
                    value={theme.aiPersona ?? ""}
                    onChange={e => patch({ aiPersona: e.target.value })}
                    placeholder="Quem fala, para quem e em que tom. Ex.: falo com mães de primeira viagem, sem termos técnicos."
                  />
                </label>

                <div className={b.actions}>
                  <button type="button" className={`${styles.button} ${styles.ghost} ${b.minTouch}`} onClick={() => setStep(isBrandConfigured(saved) ? "resumo" : "origem")}>
                    Voltar
                  </button>
                  <button type="submit" className={`${styles.button} ${styles.primary} ${b.minTouch}`} disabled={Boolean(busy)}>
                    {busy === "Salvando sua marca…" ? "Salvando sua marca…" : "Salvar e ver três posts"}
                  </button>
                </div>
              </div>

              <aside className={b.previewWrap} data-open={mobilePreviewOpen || undefined} aria-label="Prévia com a sua marca">
                <button
                  type="button"
                  className={b.previewToggle}
                  aria-expanded={mobilePreviewOpen}
                  aria-controls="onboarding-brand-preview"
                  onClick={() => setMobilePreviewOpen(prev => !prev)}
                >
                  <span>Ver prévia da minha marca</span>
                  <span className={b.previewChevron} aria-hidden="true"><ChevronDownIcon /></span>
                </button>
                <div id="onboarding-brand-preview" className={b.preview}>
                  {options.map(t => (
                    <div key={t.id}><TemplateThumb draft template={t} theme={theme} niche={activeNicheKit} /></div>
                  ))}
                </div>
              </aside>
            </form>
          ) : null}

          {step === "posts" ? (
            <section className={b.form}>
              <h1 ref={heading} tabIndex={-1} className={b.heading}>Escolha o seu primeiro post</h1>
              <label className={styles.field}>
                <span className={styles.label}>Sobre o que é? Se ainda não sabe, escolha um dos exemplos.</span>
                <input
                  className={`${styles.input} ${b.minTouch}`}
                  value={idea}
                  maxLength={300}
                  onChange={e => setIdea(e.target.value)}
                  placeholder={activeNicheKit?.covers[1]?.[0] ?? "Uma dica que você repete toda semana"}
                />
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
                      <TemplateThumb draft template={t} theme={theme} niche={activeNicheKit} title={title || undefined} />
                      <strong>{packName(t.family!)}</strong>
                      <span className={styles.hint}>{t.blocks.length} páginas prontas para editar</span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className={b.actions}>
                <button type="button" className={`${styles.button} ${styles.ghost} ${b.minTouch}`} onClick={() => setStep("marca")}>
                  Ajustar a marca
                </button>
                <button type="button" className={`${styles.button} ${b.minTouch}`} onClick={() => setTrio(n => n + 1)}>
                  Ver outros três
                </button>
                <Link href="/admin/modelos" className={`${styles.button} ${styles.ghost} ${b.minTouch}`}>
                  Ver todos os modelos
                </Link>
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
