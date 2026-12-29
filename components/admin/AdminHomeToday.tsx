"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { brandLook, brandStyle, templateForBrand } from "@/lib/social/brandLook";
import { blankSlide, DEFAULT_PALETTE_ID, type StyleFamily } from "@/lib/social/canvas";
import { familyTemplates, packName, templateWithTitle } from "@/lib/social/familyPreview";
import { rankPacks } from "@/lib/social/nicheRanking";
import { nicheLook, nicheStyle, templateForNiche } from "@/lib/social/niches";
import { postFromTemplate } from "@/lib/social/postFromTemplate";
import type { TemplateFormatKind } from "@/lib/social/starterTemplates";
import { DEFAULT_SOCIAL_THEME, NEUTRAL_SOCIAL_THEME } from "@/lib/social/presets";
import type { CalendarPost } from "@/lib/social/calendar";
import type { SocialPost, SocialTheme } from "@/lib/social/types";
import AdminShell from "./AdminShell";
import { BrandSwitch } from "./brand/BrandSwitch";
import BusyOverlay from "./BusyOverlay";
import { api, Toast, useToast } from "./client";
import { ImagesIcon, PlusIcon, SparkIcon } from "./icons";
import Skeleton from "./Skeleton";
import NichePicker from "./studio/NichePicker";
import { summarizePost, type PostSummary } from "@/lib/social/postSummary";
import { PostThumb, TemplateThumb } from "./studio/SlideThumb";
import { useNiche } from "./studio/useNiche";
import styles from "./admin.module.css";
import h from "./adminHome.module.css";

type ZernioAccountsStatus = { configured?: boolean; accounts?: Array<{ id: string; username?: string }> };

const FORMATS: Array<{ id: TemplateFormatKind; label: string }> = [
  { id: "carousel", label: "Carrossel" },
  { id: "single", label: "Post único" },
  { id: "story", label: "Story" },
];

const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const newPostId = () => `studio_${Date.now().toString(36)}`;

async function savePost(post: SocialPost) {
  const res = await fetch("/api/social/posts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ post }),
  });
  if (!res.ok) throw new Error("Não foi possível salvar o post.");
}

/**
 * Início: o lugar de criar. Uma pergunta, um campo para a ideia, o formato e o estilo
 * (as miniaturas já mostram a ideia escrita em cada estilo), e logo abaixo a semana do feed
 * e os posts para continuar.
 */
export default function AdminHomeToday() {
  const router = useRouter();
  const [posts, setPosts] = useState<PostSummary[] | null>(null);
  const [theme, setTheme] = useState<SocialTheme>(DEFAULT_SOCIAL_THEME);
  const [brandReady, setBrandReady] = useState(false);
  const [calendarPosts, setCalendarPosts] = useState<CalendarPost[]>([]);
  const [aiProvider, setAiProvider] = useState<string | null>(null);
  const [zernio, setZernio] = useState<ZernioAccountsStatus | null>(null);
  const [idea, setIdea] = useState("");
  const [format, setFormat] = useState<TemplateFormatKind>("carousel");
  const [chosen, setFamily] = useState<StyleFamily | null>(null);
  const niche = useNiche(theme.handle, theme.niche);
  /** Os estilos que combinam com o nicho vêm na frente. */
  const families = useMemo(() => { const { best, others } = rankPacks(niche.kit); return [...best, ...others]; }, [niche.kit]);
  /** Sem escolha da pessoa, vale o estilo mais indicado para o nicho. */
  const family = chosen ?? rankPacks(niche.kit).best[0] ?? "ensaio";
  const [busy, setBusy] = useState("");
  const { toast, show, clear } = useToast();

  useEffect(() => {
    api<{ posts: PostSummary[]; total: number; theme?: SocialTheme; aiProvider: string | null }>("/api/social/posts?view=list")
      .then(data => {
        setPosts(Array.isArray(data.posts) ? data.posts : []);
        // Espaço novo, sem marca e sem nenhum post: começa pelas boas-vindas.
        if (data.theme && data.theme.brandName === NEUTRAL_SOCIAL_THEME.brandName && !data.theme.welcomedAt && !data.total) {
          router.replace("/admin/boas-vindas");
          return;
        }
        if (data.theme) {
          setTheme(data.theme);
          setBrandReady(data.theme.useInPosts === true);
        }
        setAiProvider(data.aiProvider);
      })
      .catch(err => {
        show(err);
        setPosts([]);
      });
    api<{ posts: CalendarPost[] }>("/api/social/calendar")
      .then(data => { if (Array.isArray(data.posts)) setCalendarPosts(data.posts); })
      .catch(() => {});
    fetch("/api/social/zernio/accounts", { cache: "no-store" })
      .then(r => (r.ok ? r.json() : null))
      .then(data => { if (data) setZernio(data as ZernioAccountsStatus); })
      .catch(() => {});
  }, [router, show]);

  const todayLabel = useMemo(() => {
    try {
      return new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
    } catch {
      return "";
    }
  }, []);

  const week = useMemo(() => {
    const byId = new Map((posts ?? []).map(p => [p.id, p]));
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const iso = isoDay(d);
      const planned = calendarPosts.find(p => p.plannedDate === iso);
      const weekday = d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
      return {
        iso,
        label: i === 0 ? "Hoje" : `${weekday} ${d.getDate()}`,
        planned,
        post: planned ? byId.get(planned.id) : undefined,
      };
    });
  }, [calendarPosts, posts]);

  const unscheduled = calendarPosts.filter(p => !p.plannedDate).length;
  const recent = useMemo(
    () => [...(posts ?? [])].sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "")).slice(0, 4),
    [posts],
  );
  const instagramReady = (zernio?.accounts?.length ?? 0) > 0;
  const text = idea.trim();
  const familyName = packName(family);
  // As miniaturas redesenham uma arte por pacote; acompanham a digitação sem travar o campo.
  const previewTitle = useDeferredValue(text);

  async function keepIdea() {
    if (text.length < 3 || busy) return;
    setBusy("Guardando a ideia…");
    try {
      const now = new Date().toISOString();
      const slide = blankSlide("carousel");
      const post: SocialPost = {
        id: newPostId(),
        title: text.slice(0, 80),
        format: "studio_doc",
        status: "draft_ai",
        slides: [],
        studioDoc: {
          artDirection: "editorial",
          aspect: "carousel",
          blocks: [{ type: "socialCover", props: { eyebrow: "IDEIA RÁPIDA", title: text, subtitle: "Rascunho capturado no Início", cta: "" } }],
          canvas: { version: 1, paletteId: DEFAULT_PALETTE_ID, slides: [{ ...slide, content: { kind: "free", title: text }, elements: [] }] },
        },
        caption: text,
        createdAt: now,
        updatedAt: now,
      };
      await savePost(post);
      setIdea("");
      const card = summarizePost(post);
      if (card) setPosts(prev => [card, ...(prev ?? [])]);
      show("Ideia guardada nos seus posts.", "good");
    } catch (err) {
      show(err);
    } finally {
      setBusy("");
    }
  }

  /** Com IA: o texto é escrito a partir da ideia, já no estilo escolhido. Sem IA: o primeiro modelo do estilo com a ideia como título. */
  async function createInStyle() {
    if (text.length < 3 || busy) return;
    setBusy(`Montando o post no estilo ${familyName}…`);
    try {
      if (aiProvider && text.length >= 8) {
        const res = await fetch("/api/social/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "studio_doc", idea: text, output: format, styleFamily: family, save: true, look: brandLook(nicheLook(niche.kit, family), theme), paletteId: brandStyle(theme)?.paletteId ?? (niche.kit ? nicheStyle(niche.kit, family)?.paletteId : undefined) }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Não foi possível criar o post.");
        router.push(String(data.editUrl || `/admin/estudio/${encodeURIComponent(data.post.id)}`));
        return;
      }
      const base = familyTemplates(family, format)[0];
      if (!base) throw new Error("Esse estilo ainda não tem modelos.");
      const template = templateForBrand(templateWithTitle(templateForNiche(base, niche.kit), text), theme);
      const post = postFromTemplate(template, text, text);
      await savePost(post);
      router.push(`/admin/estudio/${encodeURIComponent(post.id)}`);
    } catch (err) {
      show(err);
      setBusy("");
    }
  }

  return (
    <AdminShell
      crumbs={[{ label: "Início" }]}
      actions={
        <Link href="/admin/modelos" className={styles.button}>
          <ImagesIcon />Modelos
        </Link>
      }
    >
      <div className={styles.sheet}>
        <div className={`${styles.page} ${h.page}`} data-wide>
          {!aiProvider && posts ? (
            <p className={h.notice}>
              <span>Sem chave de IA, o Criar monta o post com um modelo do estilo escolhido e a sua ideia como título.</span>
              <Link href="/admin/chaves/ia">Conectar IA</Link>
            </p>
          ) : zernio && !instagramReady ? (
            <p className={h.notice}>
              <span>O Instagram ainda não está conectado, então os posts ficam só para baixar.</span>
              <Link href="/admin/integracoes/zernio">Conectar Instagram</Link>
            </p>
          ) : null}

          <header className={h.header}>
            <p className={h.date}>{todayLabel}</p>
            <h1 className={h.question}>Sobre o que é o <em>post</em> de hoje?</h1>
          </header>

          <form className={h.composer} onSubmit={event => { event.preventDefault(); void createInStyle(); }}>
            <label htmlFor="home-idea" className={h.srOnly}>Ideia do post</label>
            <textarea
              id="home-idea"
              className={h.ideaField}
              rows={3}
              value={idea}
              onChange={event => setIdea(event.target.value)}
              onKeyDown={event => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault();
                  void createInStyle();
                }
              }}
              placeholder={`Escreva a ideia ou cole o trecho de uma notícia. Ex.: ${niche.kit ? niche.kit.covers[0]?.[0] : "erro de crase que derruba a nota na competência 1"}`}
            />
            <div className={h.composerBar}>
              <div className={h.segmented} role="radiogroup" aria-label="Formato">
                {FORMATS.map(f => (
                  <button key={f.id} type="button" role="radio" aria-checked={format === f.id} onClick={() => setFormat(f.id)}>{f.label}</button>
                ))}
              </div>
              <Link href="/admin/estudio?criar=ia" className={h.moreWays}>Começar por foto, áudio ou link</Link>
              <span className={h.spacer} />
              <button type="button" className={styles.button} disabled={Boolean(busy) || text.length < 3} onClick={() => void keepIdea()}>
                <PlusIcon />Guardar a ideia
              </button>
              <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={Boolean(busy) || text.length < 3}>
                <SparkIcon />Criar no estilo {familyName}
              </button>
            </div>

            <fieldset className={h.styles}>
              <legend>Escolha o jeito. Dá para trocar depois sem perder o texto.</legend>
              <div className={h.styleTools}><NichePicker niche={niche} onError={show} /><BrandSwitch theme={theme} ready={brandReady} onChange={setTheme} /></div>
              <div className={h.styleGrid}>
                {families.map(id => {
                  const template = familyTemplates(id, format === "story" ? "story" : "carousel")[0];
                  return (
                    <button key={id} type="button" className={h.styleOption} aria-pressed={family === id} onClick={() => setFamily(id)}>
                      <span className={h.styleArt}>{template ? <TemplateThumb template={template} theme={theme} title={previewTitle || undefined} niche={niche.kit} wait={!posts} /> : null}</span>
                      <span className={h.styleName}>{packName(id)}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </form>

          <div className={h.columns}>
            <section className={h.block} aria-labelledby="home-week-title">
              <div className={h.blockHead}>
                <h2 id="home-week-title">Esta semana no feed</h2>
                <Link href="/admin/calendario">Abrir calendário</Link>
              </div>
              <ol className={h.week}>
                {week.map(day => (
                  <li key={day.iso} className={h.day}>
                    <span className={h.dayLabel} data-today={day.label === "Hoje" || undefined}>{day.label}</span>
                    {day.post ? (
                      <Link href={`/admin/estudio/${encodeURIComponent(day.post.id)}`} className={h.dayPost} aria-label={`${day.label}: ${day.post.title}`}>
                        <PostThumb post={day.post} theme={theme} />
                      </Link>
                    ) : day.planned ? (
                      <Link href={`/admin/estudio/${encodeURIComponent(day.planned.id)}`} className={h.dayText}>{day.planned.title}</Link>
                    ) : (
                      <Link href="/admin/calendario" className={h.dayEmpty} aria-label={`Planejar um post para ${day.label}`}>+</Link>
                    )}
                  </li>
                ))}
              </ol>
              <p className={h.note}>
                {unscheduled ? `${unscheduled} ${unscheduled === 1 ? "post está" : "posts estão"} sem data. Dê uma data no calendário para aparecer aqui.` : "Os posts com data aparecem aqui."}
              </p>
            </section>

            <section className={h.block} aria-labelledby="home-recent-title">
              <div className={h.blockHead}>
                <h2 id="home-recent-title">Continuar de onde parou</h2>
                <Link href="/admin/estudio">Todos os posts{posts ? ` (${posts.length})` : ""}</Link>
              </div>
              {!posts ? (
                <Skeleton kind="rows" count={3} label="Carregando posts recentes" />
              ) : recent.length === 0 ? (
                <p className={h.note}>Nenhum post ainda. Escreva uma ideia acima e escolha um estilo.</p>
              ) : (
                <ul className={h.recent}>
                  {recent.map(post => {
                    const count = post.pageCount;
                    const kind = post.aspect === "story" ? "Story" : count === 1 ? "Post único" : "Carrossel";
                    return (
                      <li key={post.id}>
                        <Link href={`/admin/estudio/${encodeURIComponent(post.id)}`} className={h.recentRow}>
                          <span className={h.recentArt}><PostThumb post={post} theme={theme} /></span>
                          <span className={h.recentText}>
                            <strong>{post.title}</strong>
                            <span>{kind}{count > 1 ? ` · ${count} páginas` : ""}</span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>
      <BusyOverlay label={busy} />
      <Toast toast={toast} onClose={clear} />
    </AdminShell>
  );
}
