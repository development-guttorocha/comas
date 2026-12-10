"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { StudioOutputKind } from "@/lib/social/ai";
import {
  applyLayout,
  blankSlide,
  CANVAS_PALETTES,
  CANVAS_SIZE,
  canvasFromCompiled,
  DEFAULT_PALETTE_ID,
  paletteById,
  readCanvas,
  remixLayoutId,
  type StudioCanvas,
} from "@/lib/social/canvas";
import { compileDocToSlides } from "@/lib/social/compileDoc";
import type { CustomStudioTemplate } from "@/lib/social/customTemplates";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import {
  STARTER_TEMPLATES,
  TEMPLATE_CATEGORY_LABELS,
  type StarterTemplate,
  type TemplateCategory,
  type TemplateFormatKind,
} from "@/lib/social/starterTemplates";
import { STARTER_STUDIO_DOC } from "@/lib/social/studioTypes";
import {
  type SocialPost,
  type SocialTheme,
  type TemplatePreset,
} from "@/lib/social/types";
import CanvasSlideView from "@/components/social/CanvasSlideView";
import AdminShell from "../AdminShell";
import BusyOverlay from "../BusyOverlay";
import { api, Toast, useToast } from "../client";
import { CloseIcon, CopyIcon, ImageIcon, LinkIcon, MicIcon, PlusIcon, SearchIcon, SparkIcon, TrashIcon } from "../icons";
import Skeleton from "../Skeleton";
import styles from "../admin.module.css";
import st from "./studioEditor.module.css";

const PRESET_FRIENDLY: Array<{ value: TemplatePreset; label: string }> = [
  { value: "repertorio_banca", label: "Repertório e atualidades" },
  { value: "before_after", label: "Erro comum × forma certa" },
  { value: "cycle_steps", label: "Passo a passo de estudo" },
  { value: "radar_temas", label: "Temas de vestibular" },
  { value: "quick_tip", label: "Frase rápida / recado" },
];

const OUTPUT_LABELS: Record<StudioOutputKind, string> = {
  carousel: "Carrossel",
  single: "Imagem única",
  story: "Stories",
};

const FAMILY_LABELS: Record<string, string> = {
  colagem: "Colagem Editorial",
  poster: "Pôster & Recortes",
  zine: "Zine & Papelaria",
  duo: "Duotone Elétrico",
  numerada: "Numerada & Recorte",
  rosa: "Rosa & Bordô",
  datilo: "Máquina de Escrever",
  editorial: "Editorial",
  minimal: "Minimalista",
  pop: "Expressivo",
  jornal: "Jornal",
};

const dayLabel = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
  } catch {
    return "";
  }
};

function ensurePostCanvas(post: SocialPost): StudioCanvas {
  const doc = post.studioDoc ?? STARTER_STUDIO_DOC;
  const existing = readCanvas(doc.canvas);
  if (existing && existing.slides.length) return existing;
  const compiled = compileDocToSlides(doc.blocks?.length ? doc.blocks : STARTER_STUDIO_DOC.blocks);
  return canvasFromCompiled(compiled, doc.aspect || "carousel", DEFAULT_PALETTE_ID);
}

export default function AdminStudioList() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const aiDialogRef = useRef<HTMLDialogElement>(null);
  const templatesSectionRef = useRef<HTMLElement>(null);
  const seedInputRef = useRef<HTMLTextAreaElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [docs, setDocs] = useState<SocialPost[] | null>(null);
  const [customTemplates, setCustomTemplates] = useState<CustomStudioTemplate[]>([]);
  const [postAspectFilter, setPostAspectFilter] = useState<"all" | "carousel" | "story">("all");
  const [templateFormat, setTemplateFormat] = useState<"all" | TemplateFormatKind>("all");
  const [templateCategory, setTemplateCategory] = useState<"all" | TemplateCategory>("all");
  const [showAllTemplates, setShowAllTemplates] = useState(false);
  const [theme, setTheme] = useState<SocialTheme>(DEFAULT_SOCIAL_THEME);
  const [aiProvider, setAiProvider] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [busyLabel, setBusyLabel] = useState("");

  // AI composer modal state
  const [idea, setIdea] = useState("");
  const [urlOpen, setUrlOpen] = useState(false);
  const [newsUrl, setNewsUrl] = useState("");
  const [preset, setPreset] = useState<TemplatePreset>("repertorio_banca");
  const [outputs, setOutputs] = useState<StudioOutputKind[]>(["carousel"]);
  const [variations, setVariations] = useState<SocialPost[]>([]);

  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);

  const { toast, show, clear } = useToast();

  const openAiModal = () => {
    aiDialogRef.current?.showModal();
    window.setTimeout(() => seedInputRef.current?.focus(), 60);
  };

  const closeAiModal = () => {
    aiDialogRef.current?.close();
  };

  useEffect(() => {
    const mode = searchParams?.get("criar");
    if (mode === "ia") {
      openAiModal();
    } else if (mode === "modelos") {
      setShowAllTemplates(true);
      window.setTimeout(() => templatesSectionRef.current?.scrollIntoView({ behavior: "smooth" }), 80);
    }
  }, [searchParams]);

  useEffect(() => {
    api<{ posts: SocialPost[]; theme: SocialTheme; aiProvider: string | null }>("/api/social/posts")
      .then(data => {
        setDocs(data.posts.filter(p => p.format === "studio_doc" || p.studioDoc));
        setTheme(data.theme);
        setAiProvider(data.aiProvider);
      })
      .catch(err => {
        show(err);
        setDocs([]);
      });
    fetch("/api/social/templates", { cache: "no-store" })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data && Array.isArray(data.templates)) {
          setCustomTemplates(data.templates as CustomStudioTemplate[]);
        }
      })
      .catch(() => {});
  }, [show]);

  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => setRecSeconds(s => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [recording]);

  const visible = useMemo(() => {
    const list = docs ?? [];
    const q = query.trim().toLowerCase();
    return list.filter(d => {
      if (postAspectFilter !== "all") {
        const aspect = d.studioDoc?.aspect || "carousel";
        if (aspect !== postAspectFilter) return false;
      }
      return !q || `${d.title} ${d.caption}`.toLowerCase().includes(q);
    });
  }, [docs, query, postAspectFilter]);

  const filteredTemplates = useMemo(() => {
    return STARTER_TEMPLATES.filter(t => {
      if (templateFormat !== "all" && t.format !== templateFormat) return false;
      if (templateCategory !== "all" && t.category !== templateCategory) return false;
      return true;
    });
  }, [templateFormat, templateCategory]);

  function toggleOutput(kind: StudioOutputKind) {
    setOutputs(prev => {
      if (prev.includes(kind)) {
        return prev.length > 1 ? prev.filter(k => k !== kind) : prev;
      }
      return [...prev, kind];
    });
  }

  async function createPost(withExample: boolean) {
    setBusyLabel(withExample ? "Preparando um exemplo…" : "Preparando um post em branco…");
    try {
      const now = new Date().toISOString();
      const slide = blankSlide("carousel");
      const blankCanvas = {
        version: 1 as const,
        paletteId: DEFAULT_PALETTE_ID,
        slides: [{ ...slide, content: { kind: "free" as const, title: "" }, elements: [] }],
      };
      const blocks = withExample ? STARTER_STUDIO_DOC.blocks : [];
      const canvas = withExample
        ? canvasFromCompiled(compileDocToSlides(blocks), "carousel", DEFAULT_PALETTE_ID)
        : blankCanvas;
      const post: SocialPost = {
        id: `studio_${Date.parse(now).toString(36)}`,
        title: "Novo post",
        format: "studio_doc",
        status: "draft_ai",
        slides: [],
        studioDoc: {
          artDirection: "editorial",
          aspect: "carousel",
          blocks,
          canvas,
        },
        caption: "",
        createdAt: now,
        updatedAt: now,
      };
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post }),
      });
      if (!res.ok) throw new Error("Erro ao criar post");
      router.push(`/admin/estudio/${encodeURIComponent(post.id)}`);
    } catch (err) {
      show(err);
      setBusyLabel("");
    }
  }

  async function createFromTemplate(template: StarterTemplate) {
    setBusyLabel(`Preparando ${template.name.toLowerCase()}…`);
    try {
      const now = new Date().toISOString();
      const blocks = structuredClone(template.blocks);
      const aspect = template.aspect || "carousel";
      const canvas = canvasFromCompiled(compileDocToSlides(blocks), aspect, template.paletteId, 0, template.family, template.layouts);
      const post: SocialPost = {
        id: `studio_${Date.parse(now).toString(36)}`,
        title: template.name,
        format: "studio_doc",
        status: "draft_ai",
        slides: [],
        studioDoc: { artDirection: "editorial", aspect, blocks, canvas },
        caption: "",
        createdAt: now,
        updatedAt: now,
      };
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post }),
      });
      if (!res.ok) throw new Error("Não foi possível criar o post a partir do modelo.");
      router.push(`/admin/estudio/${encodeURIComponent(post.id)}`);
    } catch (err) {
      show(err);
      setBusyLabel("");
    }
  }

  async function createFromCustomTemplate(template: CustomStudioTemplate) {
    setBusyLabel(`Preparando ${template.name.toLowerCase()}…`);
    try {
      const now = new Date().toISOString();
      const aspect = template.aspect || "carousel";
      const post: SocialPost = {
        id: `studio_${Date.parse(now).toString(36)}`,
        title: template.name,
        format: "studio_doc",
        status: "draft_ai",
        slides: [],
        studioDoc: {
          artDirection: "editorial",
          aspect,
          blocks: structuredClone(template.blocks),
          canvas: structuredClone(template.canvas),
        },
        caption: "",
        createdAt: now,
        updatedAt: now,
      };
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post }),
      });
      if (!res.ok) throw new Error("Não foi possível criar o post a partir do seu modelo.");
      router.push(`/admin/estudio/${encodeURIComponent(post.id)}`);
    } catch (err) {
      show(err);
      setBusyLabel("");
    }
  }

  async function deleteCustomTemplate(template: CustomStudioTemplate) {
    if (!confirm(`Remover o modelo "${template.name}" dos seus modelos salvos?`)) return;
    try {
      const res = await fetch(`/api/social/templates?id=${encodeURIComponent(template.id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Não foi possível remover o modelo.");
      setCustomTemplates(prev => prev.filter(item => item.id !== template.id));
      show("Modelo removido.");
    } catch (err) {
      show(err);
    }
  }

  async function toggleVoiceSeed() {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = e => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        setBusyLabel("Ouvindo e escrevendo sua ideia…");
        try {
          const form = new FormData();
          form.append("audio", blob, "ideia.webm");
          const res = await fetch("/api/social/generate", { method: "POST", body: form });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Erro ao ouvir áudio");
          setIdea(prev => (prev ? `${prev}\n${String(data.transcript ?? "")}` : String(data.transcript ?? "")));
          show("Pronto! Agora clique em Criar post.", "good");
        } catch (err) {
          show(err);
        } finally {
          setBusyLabel("");
        }
      };
      recorderRef.current = rec;
      setRecSeconds(0);
      setRecording(true);
      rec.start();
    } catch {
      show("Permita o uso do microfone no navegador.");
    }
  }

  async function handleEssayPhoto(file: File | undefined) {
    if (!file) return;
    setBusyLabel("Lendo a foto da redação…");
    try {
      const form = new FormData();
      form.append("image", file);
      const res = await fetch("/api/social/generate", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Não foi possível ler a foto");
      setIdea(String(data.seed ?? ""));
      show("Foto lida e salva em Fotos! Clique em Criar post.", "good");
    } catch (err) {
      show(err);
    } finally {
      setBusyLabel("");
    }
  }

  async function handleRepertoireFile(file: File | undefined) {
    if (!file) return;
    setBusyLabel(`Lendo ${file.name}…`);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/social/extract", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Não foi possível extrair texto do arquivo.");
      const extracted = String(data.text ?? "").trim();
      setIdea(prev => (prev ? `${prev}\n\n${extracted}` : extracted));
      show(`Texto extraído de ${file.name}! Agora clique em Criar post.`, "good");
    } catch (err) {
      show(err);
    } finally {
      setBusyLabel("");
    }
  }

  async function handleFetchUrl() {
    if (!newsUrl.trim()) return;
    setBusyLabel("Lendo o link da notícia…");
    try {
      const res = await fetch("/api/social/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "seed_url", url: newsUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Não foi possível ler o link");
      setIdea(String(data.seed ?? ""));
      setUrlOpen(false);
      setNewsUrl("");
      show("Notícia lida! Agora clique em Criar post.", "good");
    } catch (err) {
      show(err);
    } finally {
      setBusyLabel("");
    }
  }

  async function handleGenerate() {
    if (idea.trim().length < 8) {
      show("Conte um pouquinho mais da ideia antes de criar.");
      seedInputRef.current?.focus();
      return;
    }

    if (outputs.length === 1) {
      setBusyLabel("Montando seu post com as cores e o jeito da sua marca…");
      try {
        const res = await fetch("/api/social/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "studio_doc",
            idea: idea.trim(),
            preset,
            output: outputs[0],
            save: true,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erro ao criar post");
        closeAiModal();
        router.push(String(data.editUrl || `/admin/estudio/${encodeURIComponent(data.post.id)}`));
      } catch (err) {
        show(err);
        setBusyLabel("");
      }
      return;
    }

    setBusyLabel(`Preparando ${outputs.length} opções visuais diferentes…`);
    try {
      const res = await fetch("/api/social/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "studio_variations",
          idea: idea.trim(),
          preset,
          outputs,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao criar opções");
      setVariations(Array.isArray(data.posts) ? (data.posts as SocialPost[]) : []);
      closeAiModal();
    } catch (err) {
      show(err);
    } finally {
      setBusyLabel("");
    }
  }

  function remixVariation(idx: number) {
    setVariations(prev =>
      prev.map((post, i) => {
        if (i !== idx) return post;
        const doc = post.studioDoc ?? STARTER_STUDIO_DOC;
        const canvas = ensurePostCanvas(post);
        const aspect = doc.aspect || "carousel";
        const paletteIdx = CANVAS_PALETTES.findIndex(p => p.id === canvas.paletteId);
        const nextPalette = CANVAS_PALETTES[(paletteIdx + 1) % CANVAS_PALETTES.length]!.id;
        let lastLayout = "";
        const nextSlides = canvas.slides.map(s => {
          const lid = remixLayoutId(s, Math.random, lastLayout ? [lastLayout] : []);
          lastLayout = lid;
          return applyLayout(s, lid, aspect);
        });
        return {
          ...post,
          studioDoc: {
            ...doc,
            canvas: { ...canvas, paletteId: nextPalette, slides: nextSlides },
          },
        };
      }),
    );
  }

  async function openVariationInStudio(variation: SocialPost) {
    setBusyLabel("Abrindo seu post…");
    try {
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post: variation }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao abrir post");
      const saved = (data.post as SocialPost) ?? variation;
      router.push(`/admin/estudio/${encodeURIComponent(saved.id)}`);
    } catch (err) {
      show(err);
      setBusyLabel("");
    }
  }

  async function duplicatePost(doc: SocialPost) {
    setBusyLabel("Duplicando post…");
    try {
      const now = new Date().toISOString();
      const copy: SocialPost = {
        ...structuredClone(doc),
        id: `studio_${Date.parse(now).toString(36)}`,
        title: `${doc.title} (cópia)`,
        createdAt: now,
        updatedAt: now,
      };
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post: copy }),
      });
      if (!res.ok) throw new Error("Erro ao duplicar post");
      setDocs(list => [copy, ...(list ?? [])]);
      show("Cópia criada na galeria!", "good");
    } catch (err) {
      show(err);
    } finally {
      setBusyLabel("");
    }
  }

  async function deletePost(doc: SocialPost) {
    if (!confirm(`Mover o post inteiro "${doc.title}" para a lixeira? Ele pode ser restaurado por 30 dias.`)) return;
    try {
      const res = await fetch(`/api/social/posts?id=${encodeURIComponent(doc.id)}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error((data as { error?: string } | null)?.error || "Não foi possível excluir o post.");
      }
      setDocs(list => (list ?? []).filter(item => item.id !== doc.id));
      show("Post movido para a lixeira.");
    } catch (err) {
      show(err);
    }
  }

  const showingExpandedTemplates = showAllTemplates || templateFormat !== "all" || templateCategory !== "all";
  const displayedTemplates = showingExpandedTemplates ? filteredTemplates : filteredTemplates.slice(0, 8);

  return (
    <AdminShell
      crumbs={[{ label: "Meus posts" }]}
      actions={
        <>
          <Link href="/admin/estudio/importar-layout" className={styles.button}>Importar layout</Link>
          <Link href="/admin/estudio/lixeira" className={styles.button}><TrashIcon />Lixeira</Link>
          <button type="button" className={styles.button} onClick={() => void createPost(false)}>
            <PlusIcon />Em branco
          </button>
          <button type="button" className={`${styles.button} ${styles.primary}`} onClick={openAiModal}>
            <SparkIcon />Criar com IA
          </button>
        </>
      }
    >
      <div className={`${styles.sheet} ${st.studioList}`}>
        <div className={styles.page} data-wide>
          {/* BARRA COMPACTA DO WORKSPACE (App-First: tarefas e posts logo no topo) */}
          <header className={st.workspaceBar}>
            <div className={st.workspaceTitleWrap}>
              <h1 className={st.workspaceTitle}>Meus posts</h1>
              {docs ? <span className={st.sectionCount}>{docs.length}</span> : null}
            </div>
            <div className={st.workspaceActions}>
              <button type="button" className={`${styles.button} ${styles.primary}`} onClick={openAiModal}>
                <SparkIcon />Criar com IA
              </button>
              <button type="button" className={styles.button} onClick={() => void createPost(false)}>
                <PlusIcon />Em branco
              </button>
              <button
                type="button"
                className={styles.button}
                onClick={() => templatesSectionRef.current?.scrollIntoView({ behavior: "smooth" })}
              >
                Modelos ({STARTER_TEMPLATES.length})
              </button>
            </div>
          </header>

          {/* OPÇÕES GERADAS (quando marcou mais de um formato na IA) */}
          {variations.length > 0 ? (
            <section style={{ display: "grid", gap: 12 }} aria-label="Opções criadas">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong style={{ fontSize: 16 }}>Escolha qual opção você quer abrir</strong>
                <button type="button" className={`${styles.button} ${styles.ghost} ${styles.small}`} onClick={() => setVariations([])}>
                  Fechar opções
                </button>
              </div>

              <div className={st.variationsGrid}>
                {variations.map((v, vIdx) => {
                  const doc = v.studioDoc ?? STARTER_STUDIO_DOC;
                  const aspect = doc.aspect || "carousel";
                  const canvas = ensurePostCanvas(v);
                  const palette = paletteById(canvas.paletteId, theme);
                  const { width: W, height: H } = CANVAS_SIZE[aspect];
                  const tileW = canvas.slides.length === 1 ? 180 : aspect === "story" ? 96 : 124;
                  const tileScale = tileW / W;
                  const formatTitle =
                    aspect === "story"
                      ? `Stories (${canvas.slides.length} páginas)`
                      : canvas.slides.length === 1
                        ? "Imagem única"
                        : `Carrossel (${canvas.slides.length} páginas)`;

                  return (
                    <article key={v.id} className={st.variationCard}>
                      <strong style={{ fontSize: 14 }}>{formatTitle}</strong>
                      <div className={st.variationStrip} style={{ justifyContent: canvas.slides.length === 1 ? "center" : "flex-start" }}>
                        {canvas.slides.map((sl, si) => (
                          <div
                            key={sl.id}
                            style={{
                              flex: "0 0 auto",
                              width: tileW,
                              height: Math.round(H * tileScale),
                              borderRadius: 8,
                              overflow: "hidden",
                              pointerEvents: "none",
                              boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
                            }}
                          >
                            <div style={{ width: W, height: H, transformOrigin: "top left", transform: `scale(${tileScale})` }}>
                              <CanvasSlideView
                                slide={sl}
                                index={si}
                                total={canvas.slides.length}
                                handle={theme.handle}
                                palette={palette}
                                aspect={aspect}
                                theme={theme}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                      <span style={{ fontSize: 13, color: "var(--soft)", fontWeight: 500 }}>{v.title}</span>
                      <div style={{ display: "flex", gap: 8, marginTop: "auto" }}>
                        <button type="button" className={`${styles.button} ${styles.primary} ${styles.small}`} style={{ flex: 1 }} onClick={() => void openVariationInStudio(v)}>
                          Editar este post
                        </button>
                        <button type="button" className={`${styles.button} ${styles.small}`} onClick={() => remixVariation(vIdx)}>
                          Trocar visual
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* GALERIA VISUAL DE POSTS SALVOS — SEMPRE ACIMA DA DOBRA */}
          <section className={st.postsSection} aria-labelledby="recent-posts-title">
            <div className={styles.toolbar}>
              <div className={st.chipScroller} role="group" aria-label="Filtrar posts por formato">
                {([
                  ["all", "Todos"],
                  ["carousel", "Post 4:5"],
                  ["story", "Stories 9:16"],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={st.softChip}
                    aria-pressed={postAspectFilter === key}
                    onClick={() => setPostAspectFilter(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {(docs?.length ?? 0) > 1 ? (
                <label className={styles.search}>
                  <SearchIcon />
                  <input
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Buscar um post…"
                    aria-label="Buscar um post"
                  />
                </label>
              ) : null}
            </div>

            <h2 id="recent-posts-title" className={styles.visuallyHidden ?? undefined} style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0,0,0,0)" }}>
              Posts salvos
            </h2>

            {!docs ? (
              <Skeleton kind="rows" count={3} label="Carregando seus posts" />
            ) : visible.length === 0 ? (
              <div className={styles.emptyBody}>
                <p style={{ margin: 0 }}>Nenhum post encontrado.</p>
                <button type="button" className={`${styles.button} ${styles.primary}`} onClick={openAiModal}>
                  <SparkIcon />Criar com IA
                </button>
                <button type="button" className={styles.button} onClick={() => void createPost(false)}>
                  <PlusIcon />Começar em branco
                </button>
              </div>
            ) : (
              <div className={st.postsGrid}>
                {visible.map(doc => {
                  const canvas = ensurePostCanvas(doc);
                  const aspect = doc.studioDoc?.aspect || "carousel";
                  const palette = paletteById(canvas.paletteId, theme);
                  const cover = canvas.slides[0];
                  const { width: W, height: H } = CANVAS_SIZE[aspect];
                  const cardW = aspect === "story" ? 96 : 132;
                  const cardScale = cardW / W;
                  const href = `/admin/estudio/${encodeURIComponent(doc.id)}`;

                  return (
                    <article key={doc.id} className={st.postCard}>
                      <Link href={href} className={st.postCardPreview} aria-label={`Abrir editor de ${doc.title}`}>
                        {cover ? (
                          <div
                            className={st.postCardPreviewZoom}
                            style={{
                              width: cardW,
                              height: Math.round(H * cardScale),
                              borderRadius: 9,
                              overflow: "hidden",
                              pointerEvents: "none",
                              boxShadow: "0 6px 18px rgb(25 7 1 / 14%)",
                            }}
                          >
                            <div style={{ width: W, height: H, transformOrigin: "top left", transform: `scale(${cardScale})` }}>
                              <CanvasSlideView
                                slide={cover}
                                index={0}
                                total={canvas.slides.length}
                                handle={theme.handle}
                                palette={palette}
                                aspect={aspect}
                                theme={theme}
                              />
                            </div>
                          </div>
                        ) : null}
                      </Link>
                      <div className={st.postCardBody}>
                        <Link href={href} className={st.postCardTitle}>{doc.title}</Link>
                        <span className={st.postCardMeta}>
                          {canvas.slides.length} {canvas.slides.length === 1 ? "pág." : "págs."} ·{" "}
                          {aspect === "story" ? "Stories" : "4:5"} · {dayLabel(doc.updatedAt)}
                        </span>
                        <div className={st.postCardActions}>
                          <Link href={href} className={`${styles.button} ${styles.small}`}>
                            Abrir
                          </Link>
                          <button
                            type="button"
                            className={`${styles.button} ${styles.ghost} ${styles.small} ${styles.iconButton}`}
                            title="Duplicar post"
                            aria-label={`Duplicar ${doc.title}`}
                            onClick={() => void duplicatePost(doc)}
                          >
                            <CopyIcon />
                          </button>
                          <button
                            type="button"
                            className={`${styles.button} ${styles.ghost} ${styles.small} ${styles.iconButton} ${styles.danger}`}
                            title="Mover post para a lixeira"
                            aria-label={`Mover ${doc.title} para a lixeira`}
                            onClick={() => void deletePost(doc)}
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* MEUS MODELOS SALVOS */}
          {customTemplates.length > 0 ? (
            <section className={st.templatesSection} aria-labelledby="custom-templates-title">
              <div className={st.sectionHeadRow}>
                <div>
                  <h2 id="custom-templates-title">Meus modelos salvos</h2>
                  <p>Estruturas que você salvou no editor para reaproveitar em 1 toque.</p>
                </div>
                <span className={st.sectionCount}>{customTemplates.length}</span>
              </div>
              <div className={`${st.templatesGrid} ${st.templatesRailMobile}`}>
                {customTemplates.map(template => {
                  const aspect = template.aspect || "carousel";
                  const { width: W, height: H } = CANVAS_SIZE[aspect];
                  const width = aspect === "story" ? 96 : 124;
                  const scale = width / W;
                  const firstSlide = template.canvas.slides[0];
                  return (
                    <article key={template.id} className={st.templateCard}>
                      <div className={st.templatePreview} aria-hidden="true">
                        {firstSlide ? (
                          <div className={st.templatePreviewZoom} style={{ width, height: Math.round(H * scale), overflow: "hidden" }}>
                            <div style={{ width: W, height: H, transformOrigin: "top left", transform: `scale(${scale})` }}>
                              <CanvasSlideView
                                slide={firstSlide}
                                index={0}
                                total={template.canvas.slides.length}
                                handle={theme.handle}
                                palette={paletteById(template.paletteId, theme)}
                                aspect={aspect}
                                theme={theme}
                              />
                            </div>
                          </div>
                        ) : null}
                      </div>
                      <div className={st.templateCopy}>
                        <h3>{template.name}</h3>
                        <p>{template.description || "Modelo personalizado salvo no estúdio."}</p>
                        <span>{template.canvas.slides.length} {template.canvas.slides.length === 1 ? "página" : "páginas"} · {aspect === "story" ? "Stories 9:16" : "Post 4:5"}</span>
                        <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: "auto" }}>
                          <button type="button" className={`${styles.button} ${styles.small}`} onClick={() => void createFromCustomTemplate(template)}>
                            Usar modelo
                          </button>
                          <button
                            type="button"
                            className={`${styles.button} ${styles.ghost} ${styles.small} ${styles.iconButton} ${styles.danger}`}
                            aria-label={`Remover modelo ${template.name}`}
                            title="Remover modelo"
                            onClick={() => void deleteCustomTemplate(template)}
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* MODELOS PRONTOS (32+ com rail horizontal no mobile e filtros) */}
          <section ref={templatesSectionRef} className={st.templatesSection} aria-labelledby="starter-templates-title">
            <div className={st.sectionHeadRow}>
              <div>
                <h2 id="starter-templates-title">Comece por um modelo</h2>
                <p>Carrosséis 4:5, posts únicos e stories 9:16 prontos para editar.</p>
              </div>
              <span className={st.sectionCount}>{filteredTemplates.length} de {STARTER_TEMPLATES.length}</span>
            </div>

            <div className={st.chipScroller} role="group" aria-label="Filtrar modelos por formato">
              {([
                ["all", "Todos"],
                ["carousel", "Carrossel 4:5"],
                ["single", "Post único"],
                ["story", "Stories 9:16"],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={st.softChip}
                  aria-pressed={templateFormat === key}
                  onClick={() => setTemplateFormat(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className={st.chipScroller} role="group" aria-label="Filtrar modelos por categoria">
              <button
                type="button"
                className={st.softChip}
                aria-pressed={templateCategory === "all"}
                onClick={() => setTemplateCategory("all")}
              >
                Todas as categorias
              </button>
              {(Object.entries(TEMPLATE_CATEGORY_LABELS) as Array<[TemplateCategory, string]>).map(([cat, label]) => (
                <button
                  key={cat}
                  type="button"
                  className={st.softChip}
                  aria-pressed={templateCategory === cat}
                  onClick={() => setTemplateCategory(cat)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className={`${st.templatesGrid} ${showingExpandedTemplates ? "" : st.templatesRailMobile}`}>
              {displayedTemplates.map(template => {
                const aspect = template.aspect || "carousel";
                const { width: W, height: H } = CANVAS_SIZE[aspect];
                const preview = canvasFromCompiled(
                  compileDocToSlides(template.blocks), aspect, template.paletteId, 0, template.family, template.layouts,
                );
                const width = aspect === "story" ? 96 : 124;
                const scale = width / W;
                const formatBadge = template.format === "story" ? "Stories 9:16" : template.format === "single" ? "Post único" : "Carrossel 4:5";
                return (
                  <article key={template.id} className={st.templateCard}>
                    <div className={st.templatePreview} aria-hidden="true">
                      <div className={st.templatePreviewZoom} style={{ width, height: Math.round(H * scale), overflow: "hidden" }}>
                        <div style={{ width: W, height: H, transformOrigin: "top left", transform: `scale(${scale})` }}>
                          <CanvasSlideView
                            slide={preview.slides[0]!}
                            index={0}
                            total={preview.slides.length}
                            handle={theme.handle}
                            palette={paletteById(template.paletteId, theme)}
                            aspect={aspect}
                            theme={theme}
                          />
                        </div>
                      </div>
                    </div>
                    <div className={st.templateCopy}>
                      <h3>{template.name}</h3>
                      <p>{template.description}</p>
                      <span>{formatBadge} · {template.blocks.length} {template.blocks.length === 1 ? "pág." : "págs."} · {FAMILY_LABELS[template.family] ?? "Editorial"}</span>
                      <button type="button" className={`${styles.button} ${styles.small}`} aria-label={`Usar modelo ${template.name}`} onClick={() => void createFromTemplate(template)}>
                        Usar modelo
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {templateFormat === "all" && templateCategory === "all" && filteredTemplates.length > 8 ? (
              <div style={{ display: "flex", justifyContent: "center" }}>
                <button
                  type="button"
                  className={styles.button}
                  onClick={() => setShowAllTemplates(v => !v)}
                >
                  {showAllTemplates ? "Mostrar menos modelos" : `Ver todos os ${filteredTemplates.length} modelos`}
                </button>
              </div>
            ) : null}
          </section>
        </div>
      </div>

      {/* MODAL / SHEET FOCADO: CRIAR POST COM IA */}
      <dialog
        ref={aiDialogRef}
        className={st.aiModalDialog}
        aria-labelledby="ai-composer-title"
        onClick={event => {
          if (event.target === event.currentTarget) closeAiModal();
        }}
      >
        <div className={st.aiModalHead}>
          <h2 id="ai-composer-title">Criar post com IA</h2>
          <button type="button" className={`${styles.button} ${styles.ghost} ${styles.iconButton}`} aria-label="Fechar" onClick={closeAiModal}>
            <CloseIcon />
          </button>
        </div>
        <div className={st.aiModalBody}>
          {!aiProvider ? (
            <div className={st.aiQuickBanner}>
              <div className={st.aiQuickBannerText}>
                <strong>IA ainda não conectada</strong>
                <span>Conecte sua chave OpenAI, Anthropic ou Gemini em Conexões para gerar posts automaticamente.</span>
              </div>
              <Link href="/admin/chaves" className={`${styles.button} ${styles.primary} ${styles.small}`} onClick={closeAiModal}>
                Ir para Conexões →
              </Link>
            </div>
          ) : null}

          <div className={st.seedBox}>
            <textarea
              ref={seedInputRef}
              className={st.seedTextarea}
              rows={4}
              value={idea}
              onChange={e => setIdea(e.target.value)}
              placeholder="Ex.: Quero explicar como usar O Bem-Amado e o conceito de Homem Cordial na prova da UERJ…"
              aria-label="Ideia para o post"
            />

            {urlOpen ? (
              <div className={st.seedLink}>
                <input
                  className={styles.input}
                  value={newsUrl}
                  onChange={e => setNewsUrl(e.target.value)}
                  placeholder="Cole aqui o link da notícia (https://...)"
                  aria-label="Link da notícia"
                  type="url"
                />
                <button type="button" className={styles.button} onClick={handleFetchUrl}>
                  Ler link
                </button>
              </div>
            ) : null}

            <div className={st.seedActionsBar}>
              <div className={st.formatCardsRow}>
                <button type="button" className={st.softChip} aria-pressed={recording} onClick={toggleVoiceSeed}>
                  {recording ? (
                    <>
                      <span className={st.recDot} /> Parar ({recSeconds}s)
                    </>
                  ) : (
                    <>
                      <MicIcon /> Voz
                    </>
                  )}
                </button>
                <button type="button" className={st.softChip} onClick={() => photoInputRef.current?.click()}>
                  <ImageIcon /> Foto de redação
                </button>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={e => {
                    void handleEssayPhoto(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <button type="button" className={st.softChip} aria-pressed={urlOpen} onClick={() => setUrlOpen(v => !v)}>
                  <LinkIcon /> Link
                </button>
                <button type="button" className={st.softChip} onClick={() => docInputRef.current?.click()}>
                  📄 DOCX / PPTX
                </button>
                <input
                  ref={docInputRef}
                  type="file"
                  accept=".docx,.pptx,.txt,.md,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain,text/markdown"
                  hidden
                  onChange={e => {
                    void handleRepertoireFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </div>
            </div>
          </div>

          <div style={{ display: "grid", gap: 10 }}>
            <label className={styles.field}>
              <span className={styles.label}>Tipo de aula / estrutura</span>
              <select
                className={styles.select}
                value={preset}
                onChange={e => setPreset(e.target.value as TemplatePreset)}
                aria-label="Tipo de aula"
              >
                {PRESET_FRIENDLY.map(p => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>

            <div className={styles.field}>
              <span className={styles.label}>Formato(s) para gerar</span>
              <div className={st.formatCardsRow}>
                {(["carousel", "single", "story"] as StudioOutputKind[]).map(out => {
                  const active = outputs.includes(out);
                  return (
                    <button
                      key={out}
                      type="button"
                      className={st.softChip}
                      style={{ borderRadius: 999 }}
                      aria-pressed={active}
                      onClick={() => toggleOutput(out)}
                    >
                      {OUTPUT_LABELS[out]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 4 }}>
            <button type="button" className={styles.button} onClick={closeAiModal}>
              Cancelar
            </button>
            <button
              type="button"
              className={`${styles.button} ${styles.primary}`}
              disabled={!aiProvider}
              onClick={handleGenerate}
            >
              <SparkIcon />Criar post
            </button>
          </div>
        </div>
      </dialog>

      <BusyOverlay label={busyLabel} />
      <Toast toast={toast} onClose={clear} />
    </AdminShell>
  );
}
