"use client";

import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { applyLayout, CANVAS_SIZE, canvasFromCompiled, paletteById, type CanvasSlide, type StudioCanvas } from "@/lib/social/canvas";
import { compileDocToSlides } from "@/lib/social/compileDoc";
import { templateWithTitle } from "@/lib/social/familyPreview";
import { templateForBrand } from "@/lib/social/brandLook";
import { nicheById, templateForNiche, type NicheKit } from "@/lib/social/niches";
import type { StarterTemplate } from "@/lib/social/starterTemplates";
import type { StudioAspect } from "@/lib/social/studioTypes";
import { ORIGINAL_NICHE, postCoverUrl, templateCoverUrl } from "@/lib/social/coverArt";
import type { PostSummary } from "@/lib/social/postSummary";
import type { SocialTheme } from "@/lib/social/types";
import CanvasSlideView from "@/components/social/CanvasSlideView";
import { ensureWebFaces, webFacesSettled, type WebFontFace } from "@/components/social/webFontLoader";
import { takeTurn } from "./drawQueue";
import st from "./slideThumb.module.css";

/** Quanto antes de aparecer a arte começa a ser desenhada, para a rolagem não mostrar quadros vazios. */
const NEAR = "1200px";

export function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight) return node;
  }
  return null;
}

/**
 * Vira true quando o elemento está perto da tela e chega a vez dele na fila, e continua true.
 * Quem sai de perto antes da vez (rolagem rápida) deixa a fila sem ser desenhado.
 */
function useNearViewport(ref: RefObject<HTMLElement | null>, enabled = true): boolean {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near || !enabled) return;
    let leave: (() => void) | undefined;
    // A margem só vale para o `root`, e o admin rola dentro de uma área própria, não na página.
    const io = new IntersectionObserver(entries => {
      const inside = entries[entries.length - 1]!.isIntersecting;
      if (inside) leave ??= takeTurn(el, () => setNear(true));
      else {
        leave?.();
        leave = undefined;
      }
    }, { root: scrollParent(el), rootMargin: NEAR });
    io.observe(el);
    return () => {
      io.disconnect();
      leave?.();
    };
  }, [ref, near, enabled]);
  return near;
}

/**
 * Caixa de tamanho já definido cujo conteúdo só é desenhado perto da tela. Cada arte traz
 * centenas de elementos, fotos e fontes; desenhar todas de uma vez travava as listas.
 */
export function LazyArt({ className, style, children }: { className?: string; style?: CSSProperties; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const near = useNearViewport(box);
  return <div ref={box} className={`${st.lazy} ${className ?? ""}`} style={style}>{near ? children : null}</div>;
}

type SlideArtProps = {
  slide: CanvasSlide;
  total: number;
  aspect: StudioAspect;
  paletteId: string;
  theme: SocialTheme;
  index?: number;
};

/** Sem resposta do Google Fonts nesse tempo, a arte aparece com a fonte reserva e troca depois. */
const FONT_WAIT = 1200;

/** Uma página parada, em 1080 px. Espera as fontes que usa para ser montada uma vez só, e na sua vez. */
export const SlideArt = memo(function SlideArt({ slide, total, aspect, paletteId, theme, index = 0 }: SlideArtProps) {
  const holder = useRef<HTMLDivElement>(null);
  const faces = useMemo<WebFontFace[]>(() => slide.elements.flatMap(el =>
    el.type === "text" && el.webFont ? [{ family: el.webFont, styles: el.webFontStyles, weight: el.weight, italic: el.italic }] : []), [slide]);
  const [drawn, setDrawn] = useState(() => webFacesSettled(faces));
  // Muda quando as fontes chegam depois da arte, para os títulos serem medidos de novo.
  const [, remeasure] = useState(0);

  useEffect(() => {
    if (webFacesSettled(faces)) {
      if (drawn) return;
      return takeTurn(holder.current, () => setDrawn(true));
    }
    let alive = true;
    let leave: (() => void) | undefined;
    const draw = () => {
      if (alive) leave ??= takeTurn(holder.current, () => setDrawn(true));
    };
    const timer = setTimeout(draw, FONT_WAIT);
    void ensureWebFaces(faces).then(() => {
      if (!alive) return;
      draw();
      remeasure(n => n + 1);
    });
    return () => {
      alive = false;
      clearTimeout(timer);
      leave?.();
    };
  }, [faces, drawn]);

  if (!drawn) return <div ref={holder} className={st.holder}><span className={st.loading} /></div>;
  return (
    <CanvasSlideView
      slide={slide}
      index={index}
      total={total}
      handle={theme.handle}
      palette={paletteById(paletteId, theme)}
      aspect={aspect}
      theme={theme}
      still
    />
  );
});

/** Falhas seguidas do gerador de capas: depois de algumas, as telas param de pedir e desenham ao vivo. */
let failures = 0;
const FAILURE_LIMIT = 3;
/** Imagem que não chega nesse tempo dá lugar à arte viva: numa rede ruim o cartão não fica vazio. */
const COVER_WAIT = 6000;

/**
 * A capa pronta, buscada ao chegar perto da tela. `loading="lazy"` não serve aqui: ele não antecipa nada
 * dentro de uma área com rolagem própria nem dentro de `content-visibility`. Tudo direto no elemento,
 * porque um estado do React por imagem travava a rolagem com centenas delas.
 */
function CoverImage({ src, onMissing }: { src: string; onMissing: () => void }) {
  const ref = useRef<HTMLImageElement>(null);
  const missing = useRef(onMissing);
  useEffect(() => { missing.current = onMissing; });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const img = ref.current;
    // O que está dentro de um cartão com `content-visibility` nunca conta como visível: observa o cartão.
    const host = img?.closest<HTMLElement>("[data-cover-host]") ?? img?.parentElement;
    if (!img || !host) return;
    const io = new IntersectionObserver(entries => {
      if (entries[entries.length - 1]!.isIntersecting) {
        if (!img.hasAttribute("src")) {
          img.src = src;
          timer = setTimeout(() => { if (img.dataset.loaded === undefined) missing.current(); }, COVER_WAIT);
        }
      } else if (!img.complete) {
        clearTimeout(timer);
        img.removeAttribute("src"); // passou direto: libera a vez para as capas que estão na tela
      }
      if (img.dataset.loaded !== undefined) io.disconnect();
    }, { root: scrollParent(host), rootMargin: NEAR });
    io.observe(host);
    return () => {
      io.disconnect();
      clearTimeout(timer);
    };
  }, [src]);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- já vem no tamanho certo e em WebP; o otimizador só faria outra viagem
    <img
      ref={ref}
      alt=""
      decoding="async"
      draggable={false}
      className={st.image}
      onLoad={event => {
        failures = 0;
        // 1 px é a resposta para "esta capa ainda não foi gerada" (`/api/capas`): fica para a próxima visita.
        if (event.currentTarget.naturalWidth <= 1) onMissing();
        else event.currentTarget.dataset.loaded = "";
      }}
      onError={() => { failures++; onMissing(); }}
    />
  );
}

/** Fotos da arte viva que demoram mais que isso deixam de segurar a animação de carregamento. */
const PHOTO_WAIT = 10_000;

/** Vira true quando a arte viva já foi desenhada e as fotos dela chegaram. `subject` muda quando ela passa a ser outra. */
function useArtLoaded(art: RefObject<HTMLElement | null>, drawing: boolean, subject: string): boolean {
  const [loadedSubject, setLoadedSubject] = useState<string | null>(null);
  const loaded = loadedSubject === subject;
  useEffect(() => {
    if (!drawing || loaded) return;
    const started = performance.now();
    const timer = setInterval(() => {
      const drawn = art.current?.querySelector(`:scope > :not(.${st.holder}) *`);
      const photos = [...(art.current?.querySelectorAll("img") ?? [])];
      if (drawn && (photos.every(img => img.complete) || performance.now() - started > PHOTO_WAIT)) setLoadedSubject(subject);
    }, 200);
    return () => clearInterval(timer);
  }, [art, drawing, loaded, subject]);
  return loaded;
}

/**
 * Quadro na largura de quem o contém, preenchido só perto da tela. Com `image`, mostra a capa pronta,
 * e a arte viva (`children`, em 1080 px reduzida por escala) entra com `live` ou quando a imagem não vem.
 */
function ScaledFrame({ aspect, image, color, live = false, wait = false, children }: {
  aspect: StudioAspect;
  image?: string;
  /** Cor da arte, que segura o lugar enquanto a capa não chega. */
  color?: string;
  live?: boolean;
  /** Ainda não se sabe o que mostrar, mas vem alguma coisa. */
  wait?: boolean;
  children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLDivElement>(null);
  const [missing, setMissing] = useState("");
  const [giveUp] = useState(() => failures >= FAILURE_LIMIT);
  const showImage = Boolean(image) && missing !== image && !giveUp;
  const needsArt = live || !showImage;
  const drawing = useNearViewport(box, needsArt) && needsArt;

  const [width, setWidth] = useState(0);
  const { width: W, height: H } = CANVAS_SIZE[aspect];
  const artLoaded = useArtLoaded(art, drawing && width > 0, image ?? "");
  const loading = wait || (Boolean(children) && !(needsArt && artLoaded));

  useEffect(() => {
    const el = box.current;
    if (!el || !drawing) return;
    // O observador entrega o tamanho já calculado; ler `clientWidth` aqui forçaria um layout por capa.
    const ro = new ResizeObserver(entries => setWidth(entries[entries.length - 1]!.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [drawing]);

  return (
    <div ref={box} className={st.frame} style={{ aspectRatio: `${W} / ${H}`, backgroundColor: color }} aria-hidden>
      {image && showImage ? (
        <CoverImage key={image} src={image} onMissing={() => setMissing(image)} />
      ) : null}
      {drawing && width ? (
        <div ref={art} style={{ position: "absolute", top: 0, left: 0, width: W, height: H, transformOrigin: "top left", transform: `scale(${width / W})` }}>
          {children}
        </div>
      ) : null}
      {loading ? <span className={st.loading} /> : null}
    </div>
  );
}

const artColor = (paletteId: string, theme: SocialTheme) => paletteById(paletteId, theme).background;

type TemplateThumbProps = {
  template: StarterTemplate;
  theme: SocialTheme;
  title?: string;
  niche?: NicheKit | null;
  /** A marca ainda não chegou: segura a capa para não pedir uma imagem que vai mudar em seguida. */
  wait?: boolean;
  /** A marca está sendo editada e ainda não foi salva: o servidor não a conhece, então desenha ao vivo. */
  draft?: boolean;
};

/** O valor mais novo, adotado quando chega a vez de cada capa: digitar um título não redesenha todas de uma vez. */
function useValueInTurn<T>(value: T, ref: RefObject<HTMLElement | null>): T {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (Object.is(shown, value)) return;
    return takeTurn(ref.current, () => setShown(value));
  }, [ref, shown, value]);
  return shown;
}

function TemplateArt({ template: base, theme, title: nextTitle, niche }: TemplateThumbProps) {
  const anchor = useRef<HTMLSpanElement>(null);
  const title = useValueInTurn(nextTitle, anchor);
  const template = useMemo(() => templateForBrand(templateForNiche(base, niche), theme), [base, niche, theme]);
  const canvas = useMemo<StudioCanvas>(() => {
    const t = title ? templateWithTitle(template, title) : template;
    return canvasFromCompiled(compileDocToSlides(t.blocks), t.aspect || "carousel", t.paletteId, 0, t.family, t.layouts, t.look);
  }, [template, title]);
  const first = canvas.slides[0];
  if (!first) return null;
  return (
    <>
      <span ref={anchor} style={{ position: "absolute", inset: 0 }} />
      <SlideArt slide={first} total={canvas.slides.length} aspect={template.aspect || "carousel"} paletteId={template.paletteId} theme={theme} />
    </>
  );
}

/** A capa de um modelo, opcionalmente no nicho e com o título de quem escolhe. Só para olhar: não recebe cliques. */
export const TemplateThumb = memo(function TemplateThumb(props: TemplateThumbProps) {
  const { template, theme, title, niche, wait, draft } = props;
  const aspect = template.aspect || "carousel";
  if (wait) return <ScaledFrame aspect={aspect} wait />;
  // Nicho criado com IA só existe no navegador de quem criou: não há imagem pronta para ele.
  const known = !draft && (!niche || nicheById(niche.id) === niche);
  const image = known ? templateCoverUrl(template.id, niche?.id ?? ORIGINAL_NICHE, theme) : undefined;
  return <ScaledFrame aspect={aspect} image={image} color={artColor(template.paletteId, theme)} live={Boolean(title)}><TemplateArt {...props} /></ScaledFrame>;
});

/** A primeira página de um post salvo; sem arte, um quadro vazio do mesmo tamanho. */
export const PostThumb = memo(function PostThumb({ post, theme }: { post: PostSummary; theme: SocialTheme }) {
  return (
    <ScaledFrame aspect={post.aspect} color={artColor(post.paletteId, theme)} image={post.cover ? postCoverUrl(post, theme) : undefined}>
      {post.cover ? <SlideArt slide={post.cover} total={post.pageCount} aspect={post.aspect} paletteId={post.paletteId} theme={theme} /> : null}
    </ScaledFrame>
  );
});

/** Só muda depois de `ms` parado: enquanto a pessoa arrasta ou digita, as miniaturas esperam. */
function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    if (Object.is(settled, value)) return;
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [ms, settled, value]);
  return settled;
}

type LayoutThumbProps = SlideArtProps & { layoutId: string };

function LayoutArt({ layoutId, slide, ...rest }: LayoutThumbProps) {
  const settled = useSettled(slide, 300);
  const preview = useMemo(() => ({ ...applyLayout(settled, layoutId, rest.aspect), id: `preview_${layoutId}` }), [settled, layoutId, rest.aspect]);
  return <SlideArt slide={preview} {...rest} />;
}

/** A página atual noutro layout, para a lista do editor: são dezenas, e só as visíveis são calculadas. */
export function LayoutThumb({ width, ...props }: LayoutThumbProps & { width: number }) {
  const { width: W, height: H } = CANVAS_SIZE[props.aspect];
  const scale = width / W;
  return (
    <LazyArt style={{ width, height: Math.round(H * scale), borderRadius: 8, overflow: "hidden", pointerEvents: "none" }}>
      <div style={{ width: W, height: H, transformOrigin: "top left", transform: `scale(${scale})` }}>
        <LayoutArt {...props} />
      </div>
    </LazyArt>
  );
}
