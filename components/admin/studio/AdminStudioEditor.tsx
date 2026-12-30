"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { companion } from "@/lib/social/visitors";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { domToJpeg, domToPng } from "modern-screenshot";
import JSZip from "jszip";
import type { MediaFile } from "@/lib/admin/caseStore";
import {
  applyFamilyToCanvas,
  applyLayout,
  applyStyleMark,
  FONT_STACK,
  blankSlide,
  blocksFromCanvas,
  BRAND_PALETTE_ID,
  CANVAS_PALETTES,
  CANVAS_SIZE,
  applyLookToCanvas,
  canvasUsesObjects,
  canvasFromCompiled,
  lookOf,
  cloneSlide,
  contrastRatio,
  DEFAULT_PALETTE_ID,
  ELEMENT_PRESETS,
  iconEl,
  imageEl,
  layoutById,
  layoutFamilyOf,
  isSlicedHeadline,
  renderFont,
  layoutsFor,
  markEditedElements,
  paletteById,
  readCanvas,
  reflowCanvas,
  rebuildSlide,
  remixLayoutId,
  resliceRole,
  resolveColor,
  stripMarks,
  STYLE_FAMILIES,
  syncContent,
  textEl,
  type CanvasColor,
  type CanvasElement,
  type CanvasFont,
  type CanvasSlide,
  type CanvasTexture,
  type StudioCanvas,
  type SlideLook,
  type StyleFamily,
} from "@/lib/social/canvas";
import { compileDocToSlides, compileSlidesToReel } from "@/lib/social/compileDoc";
import { changeCharacter, personOf, sameCharacterEverywhere } from "@/lib/social/characters";
import { continueOnNextPage, placeCutoutInFront, syncRuns } from "@/lib/social/pageContinuity";
import { applyBackgroundCutout, restoreBackgroundOriginal } from "@/lib/social/backgroundCutout";
import {
  multiSelectable, reorderSelectedElements, scaleSelectedElements,
  type LayerMove,
} from "@/lib/social/multiSelection";
import {
  alignSelectedElements, distributeSelectedElements, duplicateSelectedElements, expandGroupSelection,
  groupElements, HISTORY_LIMIT, nudgeSelectedElements, pasteElements, shouldCoalesce, toggleInSelection,
  toggleLockElements, ungroupElements, type AlignMode, type HistoryMark,
} from "@/lib/social/composition";
import { CompositionBar } from "./CompositionBar";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import { placePiece, type LibraryObject } from "@/lib/social/objectLibrary";
import { addSections, type AddItem } from "@/lib/social/addCatalog";
import { studioResourceUrl, type StudioResource } from "@/lib/social/resources";
import type { VectorAsset } from "@/lib/social/vectorCatalog";
import {
  ASPECT_DIMENSIONS,
  readAspect,
  STARTER_STUDIO_DOC,
  STUDIO_ASPECTS,
  type StudioAspect,
  type StudioBlockJson,
  type StudioDocumentData,
} from "@/lib/social/studioTypes";
import { reviewStudioCanvas } from "@/lib/social/studioReview";
import type { PostVersionSnapshot } from "@/lib/social/versions";
import { copyStudioPost } from "@/lib/social/copyPost";
import { clipboardTextFor, pasteAction, pastedTextElement, photoBox, photoDropTarget } from "@/lib/social/externalPaste";
import { pdfFromJpegs } from "@/lib/social/imagePdf";
import { slideAiActions } from "@/lib/social/slideAiActions";
import type { SocialPost, SocialStatus, SocialTheme } from "@/lib/social/types";
import { LayoutThumb, SlideArt } from "./SlideThumb";
import CanvasSlideView, { type TextSelectionRange } from "@/components/social/CanvasSlideView";
import AdminShell from "../AdminShell";
import BusyOverlay from "../BusyOverlay";
import { api, Toast, useToast } from "../client";
import type { GoogleCalendarSyncResult } from "@/lib/social/googleCalendar/sync";
import { googleSyncTrashWarning } from "./googleSyncFeedback";
import CreatorFeedbackDialog from "../CreatorFeedbackDialog";
import { CropProvider, useCropper } from "../CropDialog";
import { activeEffectGroups, textFontWeights, TextStyleInspector } from "./inspector/TextStyleInspector";
import { IconButton } from "./inspector/IconButton";
import { hasEmphasis, removeBoldEmphasis, toggleEmphasis, type EmphasisMarker, type TextRange } from "@/lib/social/textEmphasis";
import { GoogleFontPicker } from "./inspector/GoogleFontPicker";
import { ensureGlyphs } from "@/components/social/glyphLoader";
import { ensureWebFont } from "@/components/social/webFontLoader";
import { canvasFontFor, nearestWeight, webFontWeights } from "@/lib/social/webFonts";
import { SlicedHeadlineField, type SlicedHeadlineHandle } from "./SlicedHeadlineField";
import { ColorField } from "./inspector/ColorField";
import { ImageStyleInspector } from "./inspector/ImageStyleInspector";
import { PostFonts, PostObjects, typeSetLabel } from "./LookPanel";
import { PhotoColors } from "./PhotoColors";
import { themeFonts } from "@/lib/social/brandLook";
import { brandTypeSetId } from "@/lib/social/typeSets";
import { EchoField } from "./inspector/EchoField";
import { ShapeStyleInspector, Slider } from "./inspector/ShapeStyleInspector";
import { CharacterInspector } from "./inspector/CharacterInspector";
import { GroupColors } from "./inspector/GroupColors";
import { PathStyleInspector } from "./inspector/PathStyleInspector";
import { DEFAULT_PEN, PenToolbar, penMode, type PenSettings } from "./PenToolbar";
import { frameRatio } from "@/lib/social/imageFrame";

import { move } from "../Fields";
import {
  ArrowIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  DownIcon,
  BaselineIcon,
  BoldIcon,
  ChevronDownIcon,
  HighlighterIcon,
  ItalicIcon,
  MoreIcon,
  PenLineIcon,
  PlusIcon,
  RedoIcon,
  SparkIcon,
  TrashIcon,
  UndoIcon,
  UpIcon,
} from "../icons";
import { MediaProvider, useMediaPicker } from "../MediaPicker";
import MuapiGeneratorDialog from "../MuapiGeneratorDialog";
import Skeleton from "../Skeleton";
import FormatVersionsDialog from "./FormatVersionsDialog";
import ZernioScheduleDialog from "./ZernioScheduleDialog";
import { captionLength, MAX_CAPTION_LENGTH } from "@/lib/social/zernio/contracts";
import { fitBlobsToBudget, ZERNIO_JPEG_QUALITY } from "@/lib/social/zernio/payload";
import { useLeaveGuard } from "../useLeaveGuard";
import styles from "../admin.module.css";
import st from "./studioEditor.module.css";
import AddPanel, { ADD_SEARCH_ID, AddSections, type AddView } from "./AddPanel";
import { hugBoxes, photosTogether } from "@/lib/social/hug";
import { followPhoto, swapPhoto, traceOver } from "@/lib/social/photoTrace";
import { pathStrokes, strokesD } from "@/lib/social/pathPoints";
import { moveSketchEdits } from "@/lib/social/sketch";
import type { FineEdit } from "@/components/social/FineEdit";
import { tracePhoto } from "./tracePhoto";
import EditorBackgroundRemoval from "./EditorBackgroundRemoval";

const SocialDocEditor = dynamic(() => import("./SocialDocEditor"), {
  ssr: false,
  loading: () => <Skeleton kind="text" label="Abrindo texto completo" />,
});

/** O que o desfazer guarda: a arte e o formato, porque trocar o formato remonta a arte. */
type HistoryEntry = { canvas: StudioCanvas; aspect: StudioAspect };

type DockTool = "adicionar" | "modelos" | "texto" | "fontes" | "cores" | "camadas" | "ia";
type ExportFormat = "png" | "jpg" | "pdf";
/** "post" é a folha do celular com páginas, roteiro e legenda; no computador isso mora no rodapé. */
type StudioPanel = DockTool | "propriedades" | "mais" | "post";
type PostTab = "paginas" | "roteiro" | "legenda";
type TextTab = "texto" | "caixa" | "efeitos";
const TEXT_TABS: Array<{ id: TextTab; label: string }> = [
  { id: "texto", label: "Texto" },
  { id: "caixa", label: "Caixa" },
  { id: "efeitos", label: "Efeitos" },
];
const WORD_MARKS: Array<{ marker: EmphasisMarker; label: string; icon: ReactNode }> = [
  { marker: "*", label: "Negrito na palavra", icon: <BoldIcon /> },
  { marker: "_", label: "Itálico na palavra", icon: <ItalicIcon /> },
  { marker: "==", label: "Grifar palavra selecionada", icon: <HighlighterIcon /> },
];
const POST_TABS: Array<{ id: PostTab; label: string }> = [
  { id: "paginas", label: "Páginas" },
  { id: "roteiro", label: "Roteiro" },
  { id: "legenda", label: "Legenda" },
];
type EditorMenu = "file" | "format" | "download" | "page";
const compactEditor = "(max-width: 700px), (max-width: 950px) and (max-height: 540px) and (pointer: coarse)";
const inspectorRail = "(min-width: 1024px)";
const extraMobileTools = new Set<DockTool>(["fontes", "ia"]);

const STICKER_EMOJIS = ["✍️", "💡", "📌", "🎯", "📚", "❤️", "⭐", "🤔"];

const EXPORT_FORMATS: Array<{ id: ExportFormat; label: string; hint: string }> = [
  { id: "png", label: "PNG", hint: "Melhor qualidade, ideal para o Instagram" },
  { id: "jpg", label: "JPG", hint: "Arquivos mais leves, bons para enviar por mensagem" },
  { id: "pdf", label: "PDF", hint: "Um arquivo só, bom para aprovação e para o LinkedIn" },
];

/** Tipo usado ao arrastar uma foto do painel para a arte. */
const PHOTO_DRAG_TYPE = "application/x-izibizi-photo";

const TEXTURES: Array<{ id: CanvasTexture; label: string }> = [
  { id: "paper", label: "Papel suave" },
  { id: "lines", label: "Folha de caderno" },
  { id: "grid", label: "Quadriculado" },
  { id: "dots", label: "Pontilhado" },
  { id: "grain", label: "Grão de impressão" },
  { id: "halftone", label: "Retícula" },
  { id: "plastic", label: "Plástico amassado" },
  { id: "gingham", label: "Xadrez" },
  { id: "weave", label: "Trama" },
  { id: "scan", label: "Varredura" },
  { id: "stripes", label: "Listras" },
  { id: "pixels", label: "Mosaico" },
  { id: "none", label: "Liso" },
];

const BG_SWATCHES: Array<{ id: CanvasColor; label: string }> = [
  { id: "background", label: "Fundo claro" },
  { id: "surface", label: "Branco" },
  { id: "accent", label: "Cor forte" },
  { id: "primary", label: "Escuro" },
  { id: "accentSoft", label: "Suave" },
];

/** Nome amigável do papel do elemento no seletor "Elemento da página". */
const ROLE_LABELS: Partial<Record<string, string>> = {
  eyebrow: "Etiqueta",
  title: "Título",
  subtitle: "Subtítulo",
  body: "Texto",
  wrongLabel: "Rótulo do erro",
  wrong: "Erro",
  rightLabel: "Rótulo do acerto",
  right: "Acerto",
  note: "Nota",
  quote: "Citação",
  author: "Autor",
  step: "Número",
  items: "Lista",
  cta: "Chamada",
  image: "Foto",
};

const TEXT_COLORS: Array<{ id: CanvasColor; label: string }> = [
  { id: "contrast", label: "Automático" },
  { id: "primary", label: "Principal" },
  { id: "accent", label: "Destaque" },
  { id: "note", label: "Mostarda" },
  { id: "white", label: "Branco" },
  { id: "black", label: "Preto" },
];

/* ---------- Ícones simples e amigáveis da barra esquerda ---------- */
const DockIcon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

const DOCK_ITEMS: Array<{ id: DockTool; label: string; title: string; icon: ReactNode }> = [
  {
    id: "adicionar",
    label: "Adicionar",
    title: "Adicionar à página",
    icon: (
      <DockIcon>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 8v8M8 12h8" />
      </DockIcon>
    ),
  },
  {
    id: "modelos",
    label: "Modelos",
    title: "Modelos da página",
    icon: (
      <DockIcon>
        <rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2" />
        <rect x="13" y="3.5" width="7.5" height="7.5" rx="2" />
        <rect x="3.5" y="13" width="7.5" height="7.5" rx="2" />
        <rect x="13" y="13" width="7.5" height="7.5" rx="2" />
      </DockIcon>
    ),
  },
  {
    id: "texto",
    label: "Texto",
    title: "Adicionar e ajustar texto",
    icon: (
      <DockIcon>
        <path d="M5 6h14M12 6v13M9 19h6" />
      </DockIcon>
    ),
  },
  {
    id: "fontes",
    label: "Fontes",
    title: "Fontes do post",
    icon: (
      <DockIcon>
        <path d="M3 18 8 6l5 12M4.8 14h6.4" />
        <circle cx="17.5" cy="15" r="3" />
        <path d="M20.5 12v6" />
      </DockIcon>
    ),
  },
  {
    id: "cores",
    label: "Cores",
    title: "Cores",
    icon: (
      <DockIcon>
        <circle cx="12" cy="12" r="8.5" />
        <circle cx="9" cy="10" r="1.3" fill="currentColor" />
        <circle cx="13" cy="8.5" r="1.3" fill="currentColor" />
        <circle cx="15.5" cy="12" r="1.3" fill="currentColor" />
      </DockIcon>
    ),
  },
  {
    id: "camadas",
    label: "Camadas",
    title: "Camadas e seleção múltipla",
    icon: (
      <DockIcon>
        <path d="m12 2 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 17l9 5 9-5" />
      </DockIcon>
    ),
  },
  {
    id: "ia",
    label: "Ajuda IA",
    title: "Pedir ajuda para a IA",
    icon: (
      <DockIcon>
        <path d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
        <path d="M18 16v4M16 18h4" />
      </DockIcon>
    ),
  },
];

/** Lê o tamanho original da foto; sem conseguir abrir, assume um quadrado. */
function withPhotoSize(url: string): Promise<{ url: string; width: number; height: number }> {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve({ url, width: img.naturalWidth || 1, height: img.naturalHeight || 1 });
    img.onerror = () => resolve({ url, width: 1, height: 1 });
    img.src = url;
  });
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "texto-em-ciclo"
  );
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ensureCanvas(doc: StudioDocumentData): StudioCanvas {
  const existing = readCanvas(doc.canvas);
  if (existing && existing.slides.length > 0) return existing;
  const compiled = compileDocToSlides(doc.blocks?.length ? doc.blocks : STARTER_STUDIO_DOC.blocks);
  return canvasFromCompiled(
    compiled.length ? compiled : compileDocToSlides(STARTER_STUDIO_DOC.blocks),
    readAspect(doc.aspect),
    DEFAULT_PALETTE_ID,
  );
}

/** O texto das páginas, para saber se o roteiro aberto ainda conta a mesma coisa. */
function canvasText(canvas: StudioCanvas): string {
  return JSON.stringify(canvas.slides.map(slide => slide.content));
}

function slideSummary(slide: CanvasSlide): { heading: string; detail: string } {
  const c = syncContent(slide).content;
  const heading = stripMarks(c.title || c.quote || c.eyebrow || "Página sem título");
  const detail = stripMarks(
    [c.subtitle, c.body, c.wrong ? `❌ ${c.wrong}` : "", c.right ? `✔️ ${c.right}` : "", c.items, c.cta]
      .filter(Boolean)
      .join(" · "),
  );
  return { heading, detail };
}

function StudioInner({
  post,
  setPost,
  savedRevision,
  setSavedRevision,
  theme,
}: {
  post: SocialPost;
  setPost: React.Dispatch<React.SetStateAction<SocialPost | null>>;
  savedRevision: string;
  setSavedRevision: (rev: string) => void;
  theme: SocialTheme;
}) {
  const router = useRouter();
  const pickMedia = useMediaPicker();
  const cropImage = useCropper();
  const { toast, show, clear } = useToast();

  const stageRef = useRef<HTMLDivElement>(null);
  const exportRefs = useRef<Array<HTMLDivElement | null>>([]);
    const pageOptionsButtonRef = useRef<HTMLButtonElement>(null);
  const layersButtonRef = useRef<HTMLButtonElement>(null);
  const moreToolsButtonRef = useRef<HTMLButtonElement>(null);
  const fileButtonRef = useRef<HTMLButtonElement>(null);
  const formatButtonRef = useRef<HTMLButtonElement>(null);
  const downloadButtonRef = useRef<HTMLButtonElement>(null);
  const panelHeadingRef = useRef<HTMLHeadingElement>(null);
  const panelOpenerRef = useRef<HTMLButtonElement | null>(null);
  const focusPanelRef = useRef(false);
  const inspectorTextChanged = useRef(false);
  /** Texto do elemento quando a edição direto na arte começou (para saber se mudou). */
  const editStartText = useRef<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const gestureRef = useRef<{
    startX: number;
    startY: number;
    pinchDist: number | null;
    pinchStartZoom: number;
  }>({ startX: 0, startY: 0, pinchDist: null, pinchStartZoom: 1 });

  const editVersionRef = useRef(0);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [exportMounted, setExportMounted] = useState(false);
  const [postUnavailable, setPostUnavailable] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");
  const [savedSnapshot, setSavedSnapshot] = useState<SocialPost>(post);
  const markDirty = useCallback(() => {
    editVersionRef.current += 1;
    setSaveError("");
    setDirty(true);
  }, []);

  // Active tool & panels
  const [activeTool, setActiveTool] = useState<StudioPanel>("modelos");
  const [addView, setAddView] = useState<AddView>("inicio");
  const [exportFormat, setExportFormat] = useState<ExportFormat>("png");
  const [modelFamily, setModelFamily] = useState<StyleFamily | "all">("all");
  // Telas largas: os ajustes da seleção ficam numa coluna fixa à direita da arte, e o painel da esquerda só abre quando se pede uma ferramenta.
  const [railInspector, setRailInspector] = useState(() => typeof window !== "undefined" && window.matchMedia(inspectorRail).matches);
  const [panelOpen, setPanelOpen] = useState(() => typeof window !== "undefined" && !window.matchMedia(compactEditor).matches && !window.matchMedia(inspectorRail).matches);
  useEffect(() => {
    const rail = window.matchMedia(inspectorRail);
    const sync = () => setRailInspector(rail.matches);
    sync();
    rail.addEventListener("change", sync);
    return () => rail.removeEventListener("change", sync);
  }, []);
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [postTab, setPostTab] = useState<PostTab>("paginas");
  const [drawerTall, setDrawerTall] = useState(false);
  const [compactView, setCompactView] = useState(() => typeof window !== "undefined" && window.matchMedia(compactEditor).matches);
  const [colorScope, setColorScope] = useState<"post" | "page">("post");
  const [modelTab, setModelTab] = useState<"modelos" | "objetos">("modelos");
  const [roteiroRevision, setRoteiroRevision] = useState(0);
  /** Texto das páginas quando o roteiro foi carregado. */
  const scriptTextRef = useRef("");
  const [pendingBlocks, setPendingBlocks] = useState<StudioBlockJson[] | null>(null);
  const [openMenu, setOpenMenu] = useState<EditorMenu | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [zernioOpen, setZernioOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [formatsOpen, setFormatsOpen] = useState(false);
  const [versions, setVersions] = useState<PostVersionSnapshot[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);

  // Canvas selection & zoom
  const [selectedSlideIdx, setSelectedSlideIdx] = useState(0);
  const [selectedElementIds, setSelectedElementIds] = useState<string[]>([]);
  const selectedElementId = selectedElementIds.length === 1 ? selectedElementIds[0]! : null;
  // Legacy single-element controls and the inspector keep using the same setter.
  const setSelectedElementId = useCallback((id: string | null) => setSelectedElementIds(id ? [id] : []), [setSelectedElementIds]);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  // Caneta de desenho livre (modo próprio: arrastar na arte desenha em vez de mover).
  const [drawing, setDrawing] = useState(false);
  // Ajuste fino: letra a letra ou ponto a ponto, no elemento escolhido.
  const [fineEdit, setFineEdit] = useState<FineEdit | null>(null);
  const fine = fineEdit && fineEdit.id === selectedElementId ? fineEdit : null;
  const pickFine = (id: string) => (pick: string | null | undefined) => setFineEdit(pick === undefined ? null : { id, pick });
  const [pen, setPen] = useState<PenSettings>(DEFAULT_PEN);
  const lastDrawnIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!drawing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setDrawing(false);
      if (lastDrawnIdRef.current) setSelectedElementIds([lastDrawnIdRef.current]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawing]);
  const [editingElementId, setEditingElementId] = useState<string | null>(null);
  const [inspectorEditing, setInspectorEditing] = useState(false);
  const [wordColorOpen, setWordColorOpen] = useState(false);
  /** Aba do painel de texto; volta para "Texto" a cada novo elemento selecionado. */
  const [textTabFor, setTextTabFor] = useState<{ id: string; tab: TextTab } | null>(null);
  /** Manchete dividida: elemento cuja edição de linha isolada está aberta. */
  const [lineEditFor, setLineEditFor] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState<{ key: string; text: string; range: TextRange | null } | null>(null);
  /** Campo onde a ênfase na palavra age: o título inteiro ou a linha. */
  const [emphasisOn, setEmphasisOn] = useState<"title" | "line">("title");
  const slicedFieldRef = useRef<SlicedHeadlineHandle>(null);
  const [selectionRange, setSelectionRange] = useState<TextSelectionRange | null>(null);
  const [stageFitWidth, setStageFitWidth] = useState(400);
  const [zoom, setZoom] = useState(1);

  // Undo / Redo stacks
  const [past, setPast] = useState<HistoryEntry[]>([]);
  const [future, setFuture] = useState<HistoryEntry[]>([]);

  // Media library inside "Fotos" tab + AI state
  const [mediaFiles, setMediaFiles] = useState<MediaFile[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const artFrameRef = useRef<HTMLDivElement>(null);
  /** Arrastando uma foto sobre a arte: id da foto que será trocada, ou "page" para entrar na página. */
  const [dropOver, setDropOver] = useState<string | null>(null);
  const [muapiTarget, setMuapiTarget] = useState<{ mode: "element"; elementId: string } | { mode: "new"; object?: boolean } | null>(null);
  const [cutoutTarget, setCutoutTarget] = useState<{ elementId: string; source: string; slideId: string; inFront?: boolean } | null>(null);
  const [customAiPrompt, setCustomAiPrompt] = useState("");
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);

  useEffect(() => {
    if (!panelOpen || !focusPanelRef.current) return;
    focusPanelRef.current = false;
    panelHeadingRef.current?.focus();
  }, [panelOpen, activeTool]);

  useEffect(() => {
    const compact = window.matchMedia(compactEditor);
    const onLayoutChange = () => {
      setCompactView(compact.matches);
      if (compact.matches) return;
      setOpenMenu(menu => menu === "page" ? null : menu);
      setSheetExpanded(false);
      if (activeTool === "mais" || activeTool === "propriedades" || activeTool === "post") {
        setInspectorEditing(false);
        setPanelOpen(false);
      }
    };
    compact.addEventListener("change", onLayoutChange);
    return () => compact.removeEventListener("change", onLayoutChange);
  }, [activeTool]);

  const studioDoc: StudioDocumentData = useMemo(
    () => post.studioDoc ?? STARTER_STUDIO_DOC,
    [post.studioDoc],
  );
  const aspect = readAspect(studioDoc.aspect);
  const canvas: StudioCanvas = useMemo(() => ensureCanvas(studioDoc), [studioDoc]);
  const palette = useMemo(() => paletteById(canvas.paletteId, theme), [canvas.paletteId, theme]);
  const slides = canvas.slides;
  const safeIdx = Math.min(selectedSlideIdx, Math.max(0, slides.length - 1));
  const activeSlide = slides[safeIdx] ?? slides[0]!;
  const blankCanvas = activeSlide.elements.length === 0;
  const selectedElement = activeSlide?.elements.find(e => e.id === selectedElementId) ?? null;

  const { width: W, height: H } = CANVAS_SIZE[aspect];

  // Fit the single centered slide cleanly inside `.stageArea`
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const compact = window.matchMedia(compactEditor);
    const measure = () => {
      const availW = Math.max(1, el.clientWidth - 24);
      const actions = el.querySelector<HTMLElement>(`.${st.stageActions}`);
      const emptyAction = el.querySelector<HTMLElement>(`.${st.emptyCanvasAction}`);
      const availH = Math.max(120, el.clientHeight - (compact.matches ? 16 + (emptyAction?.offsetHeight ?? 0) : (actions?.offsetHeight ?? 44) + 48));
      const byH = availH * (W / H);
      setStageFitWidth(Math.round(Math.min(availW, byH, 540)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const actions = el.querySelector<HTMLElement>(`.${st.stageActions}`);
    if (actions) ro.observe(actions);
    return () => ro.disconnect();
  }, [W, H, blankCanvas]);

  // Load saved photos when opening the "Adicionar" tool
  const loadPhotos = useCallback(() => {
    if (activeTool !== "adicionar") return;
    api<{ items?: MediaFile[] }>("/api/social/media")
      .then(d => setMediaFiles(d.items ?? []))
      .catch(() => {});
  }, [activeTool]);

  useEffect(() => {
    loadPhotos();
  }, [loadPhotos]);

  // Aviso deixado por quem criou o post (a IA não conseguiu fazer uma das imagens, por exemplo).
  useEffect(() => {
    const key = `estudio-aviso:${post.id}`;
    const notice = sessionStorage.getItem(key);
    if (!notice) return;
    sessionStorage.removeItem(key);
    show(notice);
  }, [post.id, show]);

  useEffect(() => {
    if (!openMenu) return;
    const inside = (node: EventTarget | null) => node instanceof Element && Boolean(node.closest(`[data-menu="${openMenu}"]`));
    const opener = { page: pageOptionsButtonRef, download: downloadButtonRef, format: formatButtonRef, file: fileButtonRef }[openMenu];
    const onPointer = (e: PointerEvent) => {
      if (!inside(e.target)) setOpenMenu(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || !inside(document.activeElement)) return;
      event.preventDefault();
      setOpenMenu(null);
      opener.current?.focus();
    };
    // Sair do menu com Tab também fecha.
    const onFocus = (e: FocusEvent) => {
      if (!inside(e.target)) setOpenMenu(null);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocus);
    };
  }, [openMenu]);

  useEffect(() => {
    if (!recording) return;
    const t = window.setInterval(() => setRecSeconds(s => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [recording]);

  const artWidth = Math.round(stageFitWidth * zoom);
  const scale = artWidth / W;

  // Desfazer agrupado: um gesto (arrastar um controle, segurar uma seta) vira um passo só.
  const historyMarkRef = useRef<HistoryMark | null>(null);
  const historyGestureRef = useRef({ id: 0, held: false });
  useEffect(() => {
    const down = () => { historyGestureRef.current = { id: historyGestureRef.current.id + 1, held: true }; };
    const up = () => { historyGestureRef.current = { ...historyGestureRef.current, held: false }; };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
    };
  }, []);

  const commitCanvas = useCallback(
    (nextCanvas: StudioCanvas, { recordHistory = true, syncBlocks = true, coalesceKey, nextAspect }: { nextAspect?: StudioAspect; recordHistory?: boolean; syncBlocks?: boolean; coalesceKey?: string } = {}) => {
      if (recordHistory) {
        const now = Date.now();
        const gesture = historyGestureRef.current;
        const merge = shouldCoalesce(historyMarkRef.current, coalesceKey, now, gesture.id, gesture.held);
        historyMarkRef.current = coalesceKey ? { key: coalesceKey, at: now, gesture: gesture.id } : null;
        if (!merge) {
          setPast(prev => [...prev.slice(-(HISTORY_LIMIT - 1)), { canvas, aspect }]);
          setFuture([]);
        }
      }
      setPost(prev => {
        if (!prev) return prev;
        const baseDoc = prev.studioDoc ?? STARTER_STUDIO_DOC;
        return {
          ...prev,
          studioDoc: {
            ...baseDoc,
            ...(nextAspect ? { aspect: nextAspect } : {}),
            canvas: nextCanvas,
            blocks: syncBlocks ? blocksFromCanvas(nextCanvas) : baseDoc.blocks,
          },
        };
      });
      markDirty();
    },
    [canvas, aspect, markDirty, setPost],
  );

  const updateSlideAt = useCallback(
    (idx: number, updater: (slide: CanvasSlide) => CanvasSlide, recordHistory = true, coalesceKey?: string, markEdits = true) => {
      // Estilo/posição/foto mexidos pelo usuário ficam marcados (`edited`) para sobreviver à troca de layout.
      const nextSlides = slides.map((s, i) => {
        if (i !== idx) return s;
        const moved = updater(s), elements = followPhoto(s.elements, moved.elements);
        const next = elements === moved.elements ? moved : { ...moved, elements };
        return syncContent(markEdits ? markEditedElements(s, next) : next);
      });
      commitCanvas({ ...canvas, slides: slides[idx] ? syncRuns(nextSlides, idx, slides[idx]) : nextSlides }, { recordHistory, coalesceKey });
    },
    [canvas, commitCanvas, slides],
  );

  const handleUndo = useCallback(() => {
    const prev = past.at(-1);
    if (!prev) return;
    historyMarkRef.current = null;
    setPast(p => p.slice(0, -1));
    setFuture(f => [{ canvas, aspect }, ...f.slice(0, HISTORY_LIMIT - 1)]);
    commitCanvas(prev.canvas, { recordHistory: false, nextAspect: prev.aspect });
  }, [past, canvas, aspect, commitCanvas]);

  const handleRedo = useCallback(() => {
    const next = future[0];
    if (!next) return;
    historyMarkRef.current = null;
    setFuture(f => f.slice(1));
    setPast(p => [...p.slice(-(HISTORY_LIMIT - 1)), { canvas, aspect }]);
    commitCanvas(next.canvas, { recordHistory: false, nextAspect: next.aspect });
  }, [future, canvas, aspect, commitCanvas]);

  /** Patch genérico de um elemento da página ativa (usado pelos inspectors em ./inspector). */
  const patchSelectedElement = useCallback(
    (elementId: string, changes: Partial<CanvasElement>, recordHistory = true) => {
      updateSlideAt(safeIdx, s => ({
        ...s,
        elements: s.elements.map(el => (el.id === elementId ? withLetters(el, { ...el, ...changes } as CanvasElement) : el)),
      }), recordHistory, `patch:${safeIdx}:${elementId}:${Object.keys(changes).sort().join(",")}`);
    },
    [safeIdx, updateSlideAt],
  );

  /** Manchete fatiada em linhas: depois de editar uma parte, refaz a quebra das linhas do título inteiro. */
  const resliceAfterEdit = useCallback(
    (elementId: string | null) => {
      const el = elementId ? activeSlide?.elements.find(e => e.id === elementId) : undefined;
      if (!el || el.type !== "text" || !activeSlide || !isSlicedHeadline(activeSlide, el.role)) return;
      const role = el.role;
      updateSlideAt(safeIdx, s => resliceRole(s, role, aspect), false, undefined, false);
    },
    [activeSlide, aspect, safeIdx, updateSlideAt],
  );

  const removeSelectedElement = useCallback(() => {
    const selection = new Set(selectedElementIds);
    if (!activeSlide.elements.some(el => selection.has(el.id))) return;
    // Travados só saem depois de destravar.
    for (const el of activeSlide.elements) if (el.locked) selection.delete(el.id);
    if (!selection.size) {
      show("Este elemento está travado. Destrave para excluir.");
      return;
    }
    updateSlideAt(safeIdx, slide => ({
      ...slide,
      elements: slide.elements.filter(el => !selection.has(el.id)),
    }));
    setSelectedElementIds([]);
    setEditingElementId(null);
  }, [activeSlide, safeIdx, selectedElementIds, updateSlideAt, setSelectedElementIds, setEditingElementId, show]);

  /* ---------- Composição: duplicar, copiar/colar, setas, travar, agrupar, alinhar ---------- */
  /** `text` é o que foi para a área de transferência do sistema; null quando o navegador não deixou escrever. */
  const clipboardRef = useRef<{ elements: CanvasElement[]; pastes: number; text: string | null } | null>(null);

  const duplicateSelection = useCallback(() => {
    if (!selectedElementIds.length) return;
    const { elements, newIds } = duplicateSelectedElements(activeSlide.elements, selectedElementIds, aspect);
    if (!newIds.length) return;
    updateSlideAt(safeIdx, slide => ({ ...slide, elements }));
    setSelectedElementIds(newIds);
    setEditingElementId(null);
  }, [activeSlide, aspect, safeIdx, selectedElementIds, updateSlideAt]);

  const copySelection = useCallback(() => {
    const chosen = new Set(expandGroupSelection(activeSlide.elements, selectedElementIds));
    const elements = activeSlide.elements.filter(el => chosen.has(el.id) && multiSelectable(el));
    if (!elements.length) return false;
    const clip = { elements: structuredClone(elements), pastes: 0, text: null as string | null };
    clipboardRef.current = clip;
    // Marca a área de transferência do sistema: ao colar, dá para saber se a cópia mais recente é esta.
    const text = clipboardTextFor(elements);
    navigator.clipboard?.writeText(text).then(() => { clip.text = text; }).catch(() => {});
    show(elements.length > 1 ? `${elements.length} elementos copiados.` : "Elemento copiado.", "good");
    return true;
  }, [activeSlide, selectedElementIds, show]);

  const pasteClipboard = useCallback(() => {
    const clip = clipboardRef.current;
    if (!clip?.elements.length) return false;
    clip.pastes += 1;
    const { elements, newIds } = pasteElements(activeSlide.elements, clip.elements, aspect, 24 * clip.pastes);
    updateSlideAt(safeIdx, slide => ({ ...slide, elements }));
    setSelectedElementIds(newIds);
    setEditingElementId(null);
    return true;
  }, [activeSlide, aspect, safeIdx, updateSlideAt]);

  const nudgeSelection = useCallback((dx: number, dy: number) => {
    const next = nudgeSelectedElements(activeSlide.elements, selectedElementIds, dx, dy, aspect);
    if (next === activeSlide.elements) return;
    updateSlideAt(safeIdx, slide => ({ ...slide, elements: next }), true, `nudge:${safeIdx}:${selectedElementIds.join(",")}`);
  }, [activeSlide, aspect, safeIdx, selectedElementIds, updateSlideAt]);

  const applyComposition = useCallback((transform: (elements: CanvasElement[]) => CanvasElement[]) => {
    const next = transform(activeSlide.elements);
    if (next === activeSlide.elements) return;
    updateSlideAt(safeIdx, slide => ({ ...slide, elements: next }));
  }, [activeSlide, safeIdx, updateSlideAt]);

  const toggleLockSelection = useCallback(() => {
    applyComposition(els => toggleLockElements(els, selectedElementIds));
  }, [applyComposition, selectedElementIds]);

  const groupSelection = useCallback(() => {
    applyComposition(els => groupElements(els, selectedElementIds));
  }, [applyComposition, selectedElementIds]);

  const ungroupSelection = useCallback(() => {
    applyComposition(els => ungroupElements(els, selectedElementIds));
  }, [applyComposition, selectedElementIds]);

  const alignSelection = useCallback((mode: AlignMode) => {
    applyComposition(els => alignSelectedElements(els, selectedElementIds, mode, aspect));
  }, [applyComposition, aspect, selectedElementIds]);

  const distributeSelection = useCallback((axis: "horizontal" | "vertical") => {
    applyComposition(els => distributeSelectedElements(els, selectedElementIds, axis));
  }, [applyComposition, selectedElementIds]);

  /** Abre o painel Adicionar na busca (tecla `/`); atualizado a cada render. */
  const openAddRef = useRef<() => void>(() => {});

  // Canvas shortcuts should leave text editing to the focused editor.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (editingElementId || e.defaultPrevented || (e.target as HTMLElement | null)?.closest("dialog[open]")) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target as HTMLElement | null)?.isContentEditable) {
        return;
      }
      if (!e.altKey && !e.repeat && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        if (e.shiftKey ? future.length : past.length) {
          e.preventDefault();
          if (e.shiftKey) handleRedo();
          else handleUndo();
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        setSelectedElementIds(activeSlide.elements.filter(multiSelectable).map(el => el.id));
        setEditingElementId(null);
        return;
      }
      const mod = (e.metaKey || e.ctrlKey) && !e.altKey;
      const key = e.key.toLowerCase();
      if (mod && key === "d" && selectedElementIds.length) {
        e.preventDefault();
        if (!e.repeat) duplicateSelection();
        return;
      }
      if (mod && key === "c" && selectedElementIds.length && !window.getSelection()?.toString()) {
        if (copySelection()) e.preventDefault();
        return;
      }
      if (!mod && !e.altKey && e.key === "/") {
        e.preventDefault();
        openAddRef.current();
        return;
      }
      if (mod && key === "g" && selectedElementIds.length && !e.repeat) {
        e.preventDefault();
        if (e.shiftKey) ungroupSelection();
        else groupSelection();
        return;
      }
      if (!mod && !e.altKey && selectedElementIds.length && e.key.startsWith("Arrow")) {
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        if (dx || dy) {
          e.preventDefault();
          nudgeSelection(dx, dy);
          return;
        }
      }
      if (e.key === "Escape" && selectedElementIds.length) {
        e.preventDefault();
        setSelectedElementIds([]);
        setMultiSelectMode(false);
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && selectedElementIds.length) {
        e.preventDefault();
        removeSelectedElement();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    editingElementId, selectedElementIds, activeSlide, removeSelectedElement, past, future, handleUndo, handleRedo,
    duplicateSelection, copySelection, groupSelection, ungroupSelection, nudgeSelection,
  ]);

  const save = useCallback(
    async (override?: SocialPost, silent = false): Promise<boolean> => {
      const target = override ?? post;
      const versionAtStart = editVersionRef.current;
      const currentCanvas = ensureCanvas(target.studioDoc ?? STARTER_STUDIO_DOC);
      const syncedCanvas: StudioCanvas = {
        ...currentCanvas,
        slides: currentCanvas.slides.map(syncContent),
      };
      const payload: SocialPost = {
        ...target,
        format: "studio_doc",
        studioDoc: {
          ...(target.studioDoc ?? STARTER_STUDIO_DOC),
          canvas: syncedCanvas,
          blocks: pendingBlocks ?? blocksFromCanvas(syncedCanvas),
        },
      };
      setSaving(true);
      setSaveError("");
      try {
        const data = await api<{ post: SocialPost }>("/api/social/posts", {
          method: "POST",
          body: { action: "update_post", post: payload },
        });
        const saved = data.post;
        setSavedSnapshot(saved);
        setSavedRevision(saved.updatedAt);
        // Only apply server copy and clear dirty if the user did not make newer edits while saving
        if (editVersionRef.current === versionAtStart) {
          setPost(saved);
          setDirty(false);
        }
        if (!silent) show("Alterações salvas!", "good");
        return true;
      } catch (err) {
        const unavailable = (err as { status?: number }).status === 409;
        if (unavailable) setPostUnavailable(true);
        const message = err instanceof Error ? err.message : "Não foi possível salvar as alterações.";
        setSaveError(message);
        if (!silent || unavailable) show(err);
        return false;
      } finally {
        setSaving(false);
      }
    },
    [pendingBlocks, post, setPost, setSavedRevision, show],
  );

  // Quiet auto-save after 1.6s of inactivity; pauses on error until the user edits or retries
  useEffect(() => {
    if (!dirty || saving || saveError || editingElementId || inspectorEditing || postUnavailable || busyLabel) return;
    const timer = window.setTimeout(() => {
      void save(undefined, true);
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [busyLabel, dirty, editingElementId, inspectorEditing, post, postUnavailable, save, saveError, saving]);

  const leaveGuard = useLeaveGuard<SocialPost>({
    id: `studio:${post.id}`,
    dirty,
    value: post,
    base: savedRevision,
    restore: "offer",
    onRestore: restored => {
      setPost(restored);
      setPendingBlocks(null);
      setRoteiroRevision(r => r + 1);
      markDirty();
    },
    onDiscard: () => {
      setPost(savedSnapshot);
      setPendingBlocks(null);
      setRoteiroRevision(r => r + 1);
      setSaveError("");
      setDirty(false);
    },
    onSave: () => save(),
  });

  function closePanel() {
    setInspectorEditing(false);
    setPanelOpen(false);
    setSheetExpanded(false);
    requestAnimationFrame(() => {
      const opener = panelOpenerRef.current;
      if (opener?.getClientRects().length) opener.focus();
      else if (window.matchMedia(compactEditor).matches) layersButtonRef.current?.focus();
    });
  }

  function closeCompactPanel() {
    if (window.matchMedia(compactEditor).matches) closePanel();
  }

  function selectTool(tool: StudioPanel, opener: HTMLButtonElement, toggle = true) {
    panelOpenerRef.current = opener;
    if (activeTool === tool && panelOpen) {
      if (toggle) closePanel();
      else panelHeadingRef.current?.focus();
      return;
    }
    setSheetExpanded(false);
    focusPanelRef.current = true;
    setActiveTool(tool);
    setPanelOpen(true);
  }

  /** Recarrega o roteiro a partir do que está nas páginas, deixando de lado o texto que não foi aplicado. */
  function reloadScript() {
    scriptTextRef.current = canvasText(canvas);
    setPendingBlocks(null);
    setPost(prev =>
      prev
        ? {
            ...prev,
            studioDoc: {
              ...(prev.studioDoc ?? STARTER_STUDIO_DOC),
              canvas,
              blocks: blocksFromCanvas(canvas),
            },
          }
        : prev,
    );
    setRoteiroRevision(r => r + 1);
  }

  // Desfazer, ou mudar um texto na arte, com o roteiro aberto: o roteiro acompanha, a não ser que haja texto por aplicar.
  const reloadScriptRef = useRef(reloadScript);
  useEffect(() => { reloadScriptRef.current = reloadScript; });
  useEffect(() => {
    if (postTab !== "roteiro" || pendingBlocks) return;
    const timer = window.setTimeout(() => {
      if (scriptTextRef.current !== canvasText(canvas)) reloadScriptRef.current();
    }, 400);
    return () => window.clearTimeout(timer);
  }, [postTab, pendingBlocks, canvas]);

  /** Páginas, roteiro e legenda: no rodapé do computador, numa folha no celular. */
  function openPost(tab: PostTab, opener?: HTMLButtonElement) {
    // Texto escrito e ainda não aplicado continua lá quando se volta ao roteiro.
    if (tab === "roteiro" && (postTab !== "roteiro" || (compactView && !panelOpen)) && !pendingBlocks) reloadScript();
    setPostTab(tab);
    if (!compactView) return;
    if (opener) panelOpenerRef.current = opener;
    if (activeTool === "post" && panelOpen) return;
    setSheetExpanded(false);
    focusPanelRef.current = true;
    setActiveTool("post");
    setPanelOpen(true);
  }

  /** Painel Adicionar, já na categoria pedida e com o cursor na busca (no celular o teclado não sobe sozinho). */
  function openAdd(view?: AddView, opener?: HTMLButtonElement) {
    if (view) setAddView(view);
    if (opener) panelOpenerRef.current = opener;
    if (activeTool !== "adicionar" || !panelOpen) {
      setSheetExpanded(false);
      setActiveTool("adicionar");
      setPanelOpen(true);
    }
    if (window.matchMedia("(pointer: coarse)").matches) return;
    requestAnimationFrame(() => document.getElementById(ADD_SEARCH_ID)?.focus());
  }
  useEffect(() => { openAddRef.current = () => openAdd(); });

  function handleAspectChange(nextAspect: StudioAspect) {
    if (nextAspect === aspect) return;
    historyMarkRef.current = null;
    setPast(p => [...p.slice(-(HISTORY_LIMIT - 1)), { canvas, aspect }]);
    setFuture([]);
    const reflowed = reflowCanvas(canvas, aspect, nextAspect);
    setPost(prev =>
      prev
        ? {
            ...prev,
            studioDoc: {
              ...(prev.studioDoc ?? STARTER_STUDIO_DOC),
              aspect: nextAspect,
              canvas: reflowed,
            },
          }
        : prev,
    );
    markDirty();
  }

  /**
   * Ênfase na palavra do painel de texto (negrito, itálico, grifo, cursiva, cor): age na seleção do
   * campo em uso, ou na última palavra. Em manchete dividida, o padrão é o título inteiro.
   */
  function emphasize(edit: (text: string, range: TextRange | null) => string) {
    if (selectedElement?.type !== "text") return;
    const sliced = isSlicedHeadline(activeSlide, selectedElement.role);
    if (sliced && (emphasisOn === "title" || lineEditFor !== selectedElement.id) && slicedFieldRef.current) {
      slicedFieldRef.current.apply(edit);
      return;
    }
    const target = selectedElement;
    const range = selectionRange && selectionRange.elementId === target.id ? selectionRange : null;
    const nextText = edit(target.text, range);
    if (nextText === target.text) return;
    updateSlideAt(safeIdx, s => ({
      ...s,
      elements: s.elements.map(e => (e.id === target.id && e.type === "text" ? withLetters(e, { ...e, text: nextText }) : e)),
    }));
    // A seleção antiga não vale mais depois de mexer no texto.
    setSelectionRange(null);
  }

  /** Amostras (uma vez por formato) para as miniaturas do painel "Elementos". */
  const elementSamples = useMemo(
    () => new Map(ELEMENT_PRESETS.map(p => [p.id, { label: p.label, el: p.make(aspect), all: p.all?.(aspect) }] as const)),
    [aspect],
  );
  const elementThumbBg = resolveColor(activeSlide.background, palette);

  function addPresetElement(presetId: string) {
    const preset = ELEMENT_PRESETS.find(p => p.id === presetId);
    if (preset?.all) {
      const made = preset.all(aspect);
      updateSlideAt(safeIdx, s => ({ ...s, elements: [...s.elements, ...made] }));
      setSelectedElementIds(made.map(el => el.id));
      closeCompactPanel();
    } else if (preset) addMadeElement(preset.make(aspect));
  }

  function addMadeElement(made: CanvasElement) {
    if (made.type === "image" && !made.src) {
      // Foto pronta (imagem, círculo, arco, celular…): escolhe a foto antes de colocar na página.
      void (async () => {
        const url = await pickMedia("");
        if (url === null) return;
        const withPhoto = { ...made, src: url };
        updateSlideAt(safeIdx, s => ({ ...s, elements: [...s.elements, withPhoto] }));
        setSelectedElementId(withPhoto.id);
        closeCompactPanel();
      })();
      return;
    }
    updateSlideAt(safeIdx, s => ({ ...s, elements: [...s.elements, made] }));
    setSelectedElementId(made.id);
    closeCompactPanel();
  }

  /** Contorno riscado sobre a foto: vira traços comuns, logo acima dela. */
  async function outlinePhoto(img: Extract<CanvasElement, { type: "image" }>) {
    setBusyLabel("Achando o contorno da foto…");
    try {
      const { r, groups } = await tracePhoto(img.src);
      const stamp = Date.now().toString(36);
      const made = traceOver(img, r, groups, { color: "pop", strokeWidth: 9, tip: "giz", shade: 40 }, i => `t_${stamp}_${i}`).map(el => ({ ...el, role: "free" as const }));
      if (!made.length) throw new Error("O contorno ficou fora do enquadramento desta foto.");
      updateSlideAt(safeIdx, s => {
        const at = s.elements.findIndex(el => el.id === img.id);
        return at < 0 ? s : { ...s, elements: [...s.elements.slice(0, at + 1), ...made, ...s.elements.slice(at + 1)] };
      });
      setSelectedElementIds([made[0]!.id]);
      show(made.length > 1 ? `${made.length} contornos criados. Apague os que não quiser.` : "Contorno criado. Troque a cor, a ponta ou edite os pontos.", "good");
    } catch (cause) {
      show(cause instanceof Error ? cause.message : "Não consegui achar o contorno desta foto.");
    } finally {
      setBusyLabel("");
    }
  }

  /** Um risco só em volta da foto e das que encostam nela, por cima de todas. */
  function hugPhotos(img: Extract<CanvasElement, { type: "image" }>) {
    const slide = slides[safeIdx];
    if (!slide) return;
    const group = photosTogether(slide.elements, img.id), made: CanvasElement = { ...hugBoxes(group, "accent"), role: "free" };
    updateSlideAt(safeIdx, s => {
      const at = Math.max(...group.map(g => s.elements.findIndex(el => el.id === g.id)));
      return { ...s, elements: [...s.elements.slice(0, at + 1), made, ...s.elements.slice(at + 1)] };
    });
    setSelectedElementIds([made.id]);
    show(group.length > 1 ? `Um traço em volta das ${group.length} fotos. Troque a cor, a ponta ou edite os pontos.` : "Traço criado em volta da foto. Encoste outra foto nela e use de novo para abraçar as duas.", "good");
  }

  /** A linha vira texto que segue o mesmo caminho, no mesmo lugar da pilha. */
  function writeOnPath(line: Extract<CanvasElement, { type: "path" }>) {
    const { x, y, w, h, rotation } = line, id = `w_${Date.now().toString(36)}`;
    const strokes = pathStrokes(line.d).map(s => s.map(p => ({ x: line.flipX ? 1000 - p.x : p.x, y: line.flipY ? 1000 - p.y : p.y })));
    // O texto anda da esquerda para a direita, qualquer que seja o sentido em que a linha foi riscada.
    const main = [...strokes].sort((a, b) => b.length - a.length)[0]!;
    if (main[0]!.x > main.at(-1)!.x) main.reverse();
    const text: CanvasElement = { ...textEl("free", "escreva aqui a frase que segue o traço", { x, y, w, h }, { font: "hand", size: 64, weight: 400, color: line.color, lineHeight: 1 }), id, rotation, follow: strokesD([main]), spread: true };
    updateSlideAt(safeIdx, s => ({ ...s, elements: s.elements.map(el => (el.id === line.id ? text : el)) }));
    setFineEdit(null);
    setSelectedElementIds([id]);
    show("Agora é texto. Dois cliques para escrever; em Texto no traço dá para mudar o caminho.", "good");
  }

  function startDrawing() {
    lastDrawnIdRef.current = null;
    setSelectedElementIds([]);
    setEditingElementId(null);
    setMultiSelectMode(false);
    setDrawing(true);
    closeCompactPanel();
  }

  function finishDrawing() {
    setDrawing(false);
    if (lastDrawnIdRef.current) setSelectedElementId(lastDrawnIdRef.current);
  }

  function addEmojiSticker(emoji: string) {
    const { width, height } = CANVAS_SIZE[aspect];
    const made = {
      ...textEl("free", emoji, { x: width / 2 - 80, y: height / 2 - 80, w: 160, h: 160 }, { size: 112, align: "center", lineHeight: 1 }),
      rotation: -6,
    };
    updateSlideAt(safeIdx, s => ({ ...s, elements: [...s.elements, made] }));
    setSelectedElementId(made.id);
    closeCompactPanel();
  }

  function insertImageOnSlide(url: string) {
    const existingImg = activeSlide.elements.find(e => e.type === "image");
    if (selectedElement?.type === "image") {
      updateSlideAt(safeIdx, s => ({
        ...s,
        elements: swapPhoto(s.elements, selectedElement.id, url),
      }));
    } else if (existingImg && !existingImg.src) {
      updateSlideAt(safeIdx, s => ({
        ...s,
        elements: swapPhoto(s.elements, existingImg.id, url),
      }));
    } else {
      const imgPreset = ELEMENT_PRESETS.find(p => p.id === "imagem")!;
      const made = imgPreset.make(aspect);
      if (made.type === "image") made.src = url;
      updateSlideAt(safeIdx, s => ({ ...s, elements: [...s.elements, made] }));
      setSelectedElementId(made.id);
    }
    closeCompactPanel();
  }

  function insertResource(asset: StudioResource) {
    const background = resolveColor(activeSlide.background, palette);
    const lightIcon = contrastRatio("#ffffff", background) > contrastRatio("#242032", background);
    const limit = W * (asset.category === "icons" ? 0.17 : 0.52);
    const factor = limit / Math.max(asset.width, asset.height);
    const w = asset.width * factor;
    const h = asset.height * factor;
    const element = imageEl(
      "free",
      studioResourceUrl(asset, lightIcon),
      { x: (W - w) / 2, y: (H - h) / 2, w, h },
      asset.category === "photos" ? { radius: 16 } : { fit: "contain" },
    );
    updateSlideAt(safeIdx, slide => ({ ...slide, elements: [...slide.elements, element] }));
    setSelectedElementId(element.id);
    setEditingElementId(null);
    closeCompactPanel();
    show(`${asset.label} · adicionado à arte.`, "good");
  }

  /** Objeto criado pela IA: entra inteiro, na proporção dele, como os da biblioteca. */
  function insertCreatedObject(url: string, width = 1, height = 1) {
    const factor = (W * 0.52) / Math.max(width, height);
    const w = width * factor;
    const h = height * factor;
    const made = imageEl("free", url, { x: (W - w) / 2, y: (H - h) / 2, w, h }, { fit: "contain" });
    updateSlideAt(safeIdx, s => ({ ...s, elements: [...s.elements, made] }));
    setSelectedElementId(made.id);
    closeCompactPanel();
  }

  function insertObject(object: LibraryObject) {
    if (object.kind === "image") {
      insertResource(object.asset);
      return;
    }
    addMadeElement(placePiece(object.el, aspect));
    // Peça de foto ainda vai pedir a imagem.
    if (object.el.type !== "image") show(`${object.label} · adicionado à arte.`, "good");
  }

  function insertItem(item: AddItem) {
    if (item.kind === "preset") addPresetElement(item.presetId);
    else if (item.kind === "vector") insertVector(item.asset);
    else if (item.kind === "object") insertObject(item.object);
    else insertResource(item.asset);
  }

  function insertVector(asset: VectorAsset) {
    const parts = asset.viewBox.split(/\s+/).map(Number);
    const vbW = parts[2] || 24;
    const vbH = parts[3] || 24;
    const targetMax = asset.kind === "illustration" ? 360 : asset.kind === "graphic" ? 300 : 168;
    const scaleFactor = targetMax / Math.max(vbW, vbH);
    const w = Math.max(64, Math.round(vbW * scaleFactor));
    const h = Math.max(64, Math.round(vbH * scaleFactor));
    const element = iconEl(
      "free",
      asset.id,
      asset.paths,
      { x: Math.round((W - w) / 2), y: Math.round((H - h) / 2), w, h },
      {
        label: asset.label,
        viewBox: asset.viewBox,
        accentPaths: asset.accentPaths,
        color: asset.kind === "graphic" ? "accent" : "contrast",
        accentColor: "accent",
        strokeWidth: asset.strokeWidth,
        fillMode: asset.fillMode,
      },
    );
    updateSlideAt(safeIdx, slide => ({ ...slide, elements: [...slide.elements, element] }));
    setSelectedElementId(element.id);
    setEditingElementId(null);
    closeCompactPanel();
    show(`${asset.label} · adicionado! Você pode trocar a cor no painel.`, "good");
  }

  function insertStockPhoto(url: string, label: string, linked = false) {
    latestRef.current.insertImage(url);
    if (!linked) loadPhotos();
    show(linked ? `Foto "${label.slice(0, 36)}" aplicada na arte!` : `Foto "${label.slice(0, 36)}" salva em Fotos e aplicada na arte!`, "good");
  }

  async function cropSelectedImage() {
    if (!selectedElement || selectedElement.type !== "image" || !selectedElement.src) return;
    const nextCrop = await cropImage(selectedElement.src, selectedElement.crop ?? "", { frameRatio: frameRatio(selectedElement) });
    if (nextCrop === null) return;
    updateSlideAt(safeIdx, slide => ({
      ...slide,
      elements: slide.elements.map(el =>
        el.id === selectedElement.id && el.type === "image"
          ? { ...el, crop: nextCrop || undefined, focusX: undefined, focusY: undefined, zoom: undefined }
          : el,
      ),
    }));
    show(nextCrop ? "Recorte aplicado à foto!" : "Recorte removido.", "good");
  }

  async function saveAsCustomTemplate() {
    setOpenMenu(null);
    const suggested = post.title.trim() || "Meu modelo";
    const name = window.prompt("Nome para salvar em Meus Modelos:", suggested)?.trim();
    if (!name) return;
    setBusyLabel("Salvando em Meus Modelos…");
    try {
      const syncedCanvas: StudioCanvas = { ...canvas, slides: canvas.slides.map(syncContent) };
      await api("/api/social/templates", {
        method: "POST",
        body: {
          name,
          aspect,
          canvas: syncedCanvas,
          blocks: blocksFromCanvas(syncedCanvas),
        },
      });
      show(`Modelo "${name}" salvo! Já aparece em Meus Modelos.`, "good");
    } catch (err) {
      show(err);
    } finally {
      setBusyLabel("");
    }
  }

  /** Copia o post para outro formato e devolve o id do novo. */
  async function createVersion(nextAspect: StudioAspect): Promise<string> {
    const syncedCanvas: StudioCanvas = { ...canvas, slides: canvas.slides.map(syncContent) };
    const adaptedCanvas = reflowCanvas(syncedCanvas, aspect, nextAspect);
    const copy: SocialPost = {
      ...copyStudioPost(post, ASPECT_DIMENSIONS[nextAspect].label, new Date().toISOString()),
      studioDoc: {
        ...studioDoc,
        aspect: nextAspect,
        canvas: adaptedCanvas,
        blocks: blocksFromCanvas(adaptedCanvas),
      },
    };
    const res = await api<{ post: SocialPost }>("/api/social/posts", { method: "POST", body: { post: copy } });
    return res.post?.id || copy.id;
  }

  /** Envia as imagens uma a uma e devolve os endereços salvos na biblioteca. */
  async function uploadPhotos(files: readonly File[]): Promise<string[]> {
    const urls: string[] = [];
    for (const file of files) {
      const form = new FormData();
      form.set("slug", post.id);
      form.set("folder", "estudio");
      form.set("file", file);
      urls.push((await api<{ file: MediaFile }>("/api/social/media", { method: "POST", body: form })).file.url);
    }
    return urls;
  }

  async function handleDirectPhotoUpload(files: FileList | null) {
    if (!files?.length) return;
    setUploadingPhoto(true);
    try {
      const urls = await uploadPhotos(Array.from(files));
      loadPhotos();
      latestRef.current.insertImage(urls.at(-1)!);
      show("Foto adicionada na página!", "good");
    } catch (err) {
      show(err);
    } finally {
      setUploadingPhoto(false);
    }
  }

  /** Põe fotos na página: a primeira ocupa a foto de `targetId`, as outras entram livres perto de `at`. */
  function placePhotos(photos: Array<{ url: string; width: number; height: number }>, place: { slideId: string; at?: { x: number; y: number } | null; targetId?: string }) {
    // O envio demora: a página pode ter mudado de lugar ou saído do post nesse meio tempo.
    const found = slides.findIndex(s => s.id === place.slideId);
    const idx = found < 0 ? safeIdx : found;
    const page = slides[idx]!;
    const target = page.elements.find(el => el.id === place.targetId && el.type === "image" && !el.locked);
    const rest = target ? photos.slice(1) : photos;
    const added = rest.map((photo, i) => imageEl("free", photo.url, photoBox(photo, aspect, place.at, i)));
    updateSlideAt(idx, slide => ({
      ...slide,
      elements: [
        ...(target ? swapPhoto(slide.elements, target.id, photos[0]!.url) : slide.elements),
        ...added,
      ],
    }));
    if (idx === safeIdx) {
      setSelectedElementIds(added.length ? added.map(el => el.id) : [target!.id]);
      setEditingElementId(null);
    }
    show(target ? "Foto trocada. Dá para desfazer." : photos.length > 1 ? `${photos.length} fotos na página.` : "Foto na página.", "good");
  }

  /** Imagens que chegam de fora, coladas ou soltas na arte. */
  async function addOutsidePhotos(files: readonly File[], at?: { x: number; y: number } | null, targetId?: string) {
    const images = files.filter(file => file.type.startsWith("image/"));
    if (!images.length) {
      show("Só imagens podem entrar na arte. Use PNG, JPG ou WebP.");
      return;
    }
    const slideId = activeSlide.id;
    setUploadingPhoto(true);
    show(images.length > 1 ? `Enviando ${images.length} fotos…` : "Enviando a foto…");
    try {
      const urls = await uploadPhotos(images);
      const photos = await Promise.all(urls.map(withPhotoSize));
      loadPhotos();
      latestRef.current.placePhotos(photos, { slideId, at, targetId });
    } catch (err) {
      show(err);
    } finally {
      setUploadingPhoto(false);
    }
  }

  function handlePaste(event: ClipboardEvent) {
    const target = event.target as HTMLElement | null;
    if (editingElementId || drawing || event.defaultPrevented || document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) return;
    if (target?.closest?.("input, textarea, select") || target?.isContentEditable) return;
    const data = event.clipboardData;
    if (!data) return;
    const images = Array.from(data.files).filter(file => file.type.startsWith("image/"));
    const clip = clipboardRef.current;
    // Sem acesso à área de transferência do sistema, vale a última cópia feita no editor.
    if (clip && clip.text === null && !images.length) {
      event.preventDefault();
      pasteClipboard();
      return;
    }
    const action = pasteAction({ imageCount: images.length, types: data.types, text: data.getData("text/plain"), copied: clip?.text ?? null });
    if (!action) return;
    event.preventDefault();
    if (action.kind === "elements") pasteClipboard();
    else if (action.kind === "images") void addOutsidePhotos(images, null, activeSlide.elements.find(el => el.type === "image" && !el.src && !el.locked)?.id);
    else {
      const made = pastedTextElement(action.text, aspect);
      updateSlideAt(safeIdx, slide => ({ ...slide, elements: [...slide.elements, made] }));
      setSelectedElementId(made.id);
      show("Texto colado na página.", "good");
    }
  }

  /** Ponto da arte (em unidades da página) debaixo do ponteiro; null fora dela. */
  function artPoint(event: React.DragEvent) {
    const rect = artFrameRef.current?.getBoundingClientRect();
    if (!rect || event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) return null;
    return { x: (event.clientX - rect.left) / scale, y: (event.clientY - rect.top) / scale };
  }

  const isPhotoDrag = (event: React.DragEvent) =>
    event.dataTransfer.types.includes(PHOTO_DRAG_TYPE) || event.dataTransfer.types.includes("Files");

  function handleStageDragOver(event: React.DragEvent) {
    if (!isPhotoDrag(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    const at = artPoint(event);
    const target = at ? photoDropTarget(activeSlide.elements, at, aspect) : null;
    const next = target ? target.id : "page";
    if (dropOver !== next) setDropOver(next);
  }

  function handleStageDrop(event: React.DragEvent) {
    if (!isPhotoDrag(event)) return;
    event.preventDefault();
    setDropOver(null);
    const at = artPoint(event);
    const targetId = at ? photoDropTarget(activeSlide.elements, at, aspect)?.id : undefined;
    const url = event.dataTransfer.getData(PHOTO_DRAG_TYPE);
    if (url) {
      const slideId = activeSlide.id;
      void withPhotoSize(url).then(photo => latestRef.current.placePhotos([photo], { slideId, at, targetId }));
      return;
    }
    void addOutsidePhotos(Array.from(event.dataTransfer.files), at, targetId);
  }

  // Colar e envios demorados sempre usam a versão atual da página, não a de quando começaram.
  const latestRef = useRef({ paste: handlePaste, insertImage: insertImageOnSlide, placePhotos });
  useEffect(() => { latestRef.current = { paste: handlePaste, insertImage: insertImageOnSlide, placePhotos }; });
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => latestRef.current.paste(event);
    // Arquivo solto fora da arte não pode fazer o navegador sair do editor.
    const keepPage = (event: DragEvent) => {
      if (event.defaultPrevented || !event.dataTransfer?.types.includes("Files")) return;
      if ((event.target as HTMLElement | null)?.closest?.('input[type="file"], [contenteditable="true"]')) return;
      event.preventDefault();
      if (event.type === "dragover") event.dataTransfer.dropEffect = "none";
    };
    window.addEventListener("paste", onPaste);
    window.addEventListener("dragover", keepPage);
    window.addEventListener("drop", keepPage);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("dragover", keepPage);
      window.removeEventListener("drop", keepPage);
    };
  }, []);

  function openBackgroundCutout(inFront = false) {
    if (!selectedElement || selectedElement.type !== "image" || !selectedElement.src) return;
    setCutoutTarget({ elementId: selectedElement.id, source: selectedElement.src, slideId: activeSlide.id, inFront });
  }

  function continueSelection() {
    const next = continueOnNextPage(slides, safeIdx, selectedElementIds, CANVAS_SIZE[aspect].width);
    if (!next) return;
    commitCanvas({ ...canvas, slides: next });
    show(`Continua na página ${safeIdx + 2}. Para mudar o encaixe, mova a peça nas duas páginas.`, "good");
  }

  function applySelectedCutout(url: string): boolean {
    if (!cutoutTarget || activeSlide.id !== cutoutTarget.slideId) return false;
    const next = (cutoutTarget.inFront ? placeCutoutInFront : applyBackgroundCutout)(activeSlide, cutoutTarget.elementId, cutoutTarget.source, url);
    if (!next) return false;
    updateSlideAt(safeIdx, () => next);
    loadPhotos();
    if (cutoutTarget.inFront) {
      show("Pronto: o que estiver entre a foto e o recorte passa por trás. Arraste o texto para encaixar.", "good");
      return true;
    }
    show("Fundo removido e aplicado. É possível desfazer ou restaurar o original.", "good");
    return true;
  }

  function restoreSelectedImageOriginal() {
    if (!selectedElement || selectedElement.type !== "image") return;
    const restored = restoreBackgroundOriginal(activeSlide, selectedElement.id);
    if (!restored) return;
    updateSlideAt(safeIdx, () => restored);
    show("Foto original restaurada. Você pode desfazer esta ação.", "good");
  }

  async function handlePickElementImage(elementId: string, currentSrc: string) {
    const url = await pickMedia(currentSrc);
    if (url === null) return;
    updateSlideAt(safeIdx, s => ({
      ...s,
      elements: swapPhoto(s.elements, elementId, url),
    }));
  }

  async function handleSlideAi(instruction: string) {
    if (!activeSlide || !instruction.trim()) return;
    setBusyLabel("Reescrevendo o texto desta página…");
    try {
      const synced = syncContent(activeSlide);
      const summarizeNeighbor = (slide: typeof activeSlide | undefined, index: number) => {
        if (!slide) return null;
        const c = syncContent(slide).content;
        return {
          index,
          kind: c.kind,
          eyebrow: c.eyebrow,
          title: c.title,
          subtitle: c.subtitle,
          body: c.body,
          quote: c.quote,
          items: c.items,
          cta: c.cta,
        };
      };
      const res = await fetch("/api/social/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "slide_rewrite",
          content: synced.content,
          instruction,
          context: {
            postTitle: post.title,
            caption: post.caption,
            slideIndex: safeIdx + 1,
            totalSlides: slides.length,
            previousSlide: summarizeNeighbor(slides[safeIdx - 1], safeIdx),
            nextSlide: summarizeNeighbor(slides[safeIdx + 1], safeIdx + 2),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao ajustar página");
      const rebuilt = rebuildSlide(activeSlide, { layoutId: activeSlide.layoutId, fromAspect: aspect, toAspect: aspect, content: data.content });
      const nextSlides = slides.map((s, i) => (i === safeIdx ? rebuilt : s));
      commitCanvas({ ...canvas, slides: nextSlides });
      setCustomAiPrompt("");
      show("Pronto! Se quiser voltar atrás, clique na seta Desfazer no topo.", "good");
    } catch (err) {
      show(err);
    } finally {
      setBusyLabel("");
    }
  }

  async function toggleVoiceForSlide() {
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
        setBusyLabel("Ouvindo seu pedido…");
        try {
          const form = new FormData();
          form.append("audio", blob, "pedido.webm");
          const res = await fetch("/api/social/generate", { method: "POST", body: form });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Erro ao ouvir áudio");
          await handleSlideAi(String(data.transcript ?? ""));
        } catch (err) {
          show(err);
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

  function applyRoteiroToCanvas() {
    const blocks = pendingBlocks ?? studioDoc.blocks;
    const compiled = compileDocToSlides(blocks);
    if (!compiled.length) {
      show("Escreva algum conteúdo antes de atualizar as páginas.");
      return;
    }
    // O texto novo entra no mesmo estilo do post, sem misturar pacotes.
    const rebuilt = canvasFromCompiled(compiled, aspect, canvas.paletteId, 0, layoutFamilyOf(activeSlide.layoutId) ?? "all", undefined, lookOf(canvas));
    commitCanvas(rebuilt, { syncBlocks: false });
    // O texto aplicado passa a ser o do documento: clicar de novo repete, não volta ao texto antigo.
    setPost(prev => (prev?.studioDoc ? { ...prev, studioDoc: { ...prev.studioDoc, blocks } } : prev));
    scriptTextRef.current = canvasText(rebuilt);
    setPendingBlocks(null);
    show(`${rebuilt.slides.length} páginas atualizadas!`, "good");
  }

  async function convertToReel() {
    setOpenMenu(null);
    fileButtonRef.current?.focus();
    const compiled = compileDocToSlides(blocksFromCanvas(canvas));
    if (!compiled.length) return;
    setBusyLabel("Transformando seu post em vídeo (Reel)…");
    try {
      const reelDoc = compileSlidesToReel(compiled, {
        title: post.title,
        accent: palette.accent,
        handle: theme.handle,
        brandName: theme.brandName,
      });
      const now = new Date().toISOString();
      const reelPost: SocialPost = {
        id: `reel_from_${post.id}_${Date.now().toString(36)}`,
        title: `${post.title} (Vídeo)`,
        format: "reel",
        status: "in_review",
        slides: [],
        reel: reelDoc,
        caption: post.caption,
        createdAt: now,
        updatedAt: now,
      };
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post: reelPost }),
      });
      if (!res.ok) throw new Error("Erro ao criar vídeo");
      router.push(`/admin/reels/${encodeURIComponent(reelPost.id)}`);
    } catch (err) {
      show(err);
      setBusyLabel("");
    }
  }

  /**
   * Carrega cada combinação fonte/peso/estilo usada nos textos antes de fotografar a página:
   * `document.fonts.ready` sozinho não baixa faces que ainda não apareceram na tela.
   */
  async function loadSlideFonts(node: HTMLElement) {
    const computed = getComputedStyle(node);
    // `document.fonts.load` não entende var(); troca pelas famílias reais do next/font.
    const family = (font: CanvasFont) => (FONT_STACK[font] ?? FONT_STACK.sans)
      .replace(/var\((--[\w-]+)\)\s*,?\s*/g, (_, name: string) => {
        const value = computed.getPropertyValue(name).trim();
        return value ? `${value}, ` : "";
      });
    const combos = new Set<string>();
    for (const slide of slides) {
      for (const el of slide.elements) {
        if (el.type !== "text") continue;
        const fonts: CanvasFont[] = el.font === "serif" ? ["serif", "sans"] : [el.font];
        for (const font of fonts) {
          const weight = font === "display" || font === "condensed" ? 400 : el.weight || 400;
          combos.add(`${el.italic ? "italic" : "normal"} ${weight} 48px ${family(font)}`);
        }
      }
    }
    // Número da página e @ do rodapé.
    combos.add(`normal 700 48px ${family("sans")}`);
    // Fontes do Google Fonts: a folha CSS precisa estar na página antes de fotografar.
    const webFonts = new Map<string, string | undefined>();
    for (const slide of slides) {
      for (const el of slide.elements) {
        if (el.type !== "text") continue;
        if (el.webFont) webFonts.set(el.webFont, el.webFontStyles);
        if (el.mix?.family) webFonts.set(el.mix.family, el.mix.styles);
        if (el.swash) webFonts.set(el.swash.family, "400");
      }
    }
    await Promise.all([...webFonts].map(([fam, styles]) => ensureWebFont(fam, styles).catch(() => {})));
    await Promise.all(slides.flatMap(slide => slide.elements.flatMap(el => (el.type === "text" && el.warp ? [ensureGlyphs(el.webFont)] : []))));
    await Promise.all([...combos].map(font => {
      try {
        return document.fonts.load(font).catch(() => []);
      } catch {
        return Promise.resolve([]);
      }
    }));
  }

  async function waitForExportAssets(node: HTMLElement) {
    if ("fonts" in document) {
      await loadSlideFonts(node);
      await document.fonts.ready.catch(() => {});
    }
    const imgs = Array.from(node.querySelectorAll("img"));
    await Promise.all(
      imgs.map(img =>
        typeof img.decode === "function"
          ? img.decode().catch(() => {})
          : Promise.resolve(),
      ),
    );
  }

  async function ensureExportStageReady() {
    setExportMounted(true);
    await new Promise<void>(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  }

  async function reencodeBlobAsJpeg(blob: Blob, quality: number): Promise<Blob> {
    const objectUrl = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.decoding = "async";
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Falha ao decodificar imagem exportada."));
        img.src = objectUrl;
      });
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth || W;
      canvas.height = img.naturalHeight || H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return blob;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const next = await new Promise<Blob | null>(resolve =>
        canvas.toBlob(resolve, "image/jpeg", quality),
      );
      return next ?? blob;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  async function renderSlideToBlob(idx: number, format: "png" | "jpg" = "png", quality = 0.92): Promise<Blob | null> {
    const node = exportRefs.current[idx];
    if (!node) return null;
    await waitForExportAssets(node);
    const size = { width: W, height: H, scale: 1 };
    const dataUrl = format === "jpg"
      ? await domToJpeg(node, { ...size, quality, backgroundColor: "#ffffff" })
      : await domToPng(node, size);
    return await (await fetch(dataUrl)).blob();
  }

  async function exportSlideBlobs(): Promise<Blob[]> {
    setEditingElementId(null);
    await ensureExportStageReady();
    try {
      const blobs: Blob[] = [];
      for (let i = 0; i < slides.length; i++) {
        const blob = await renderSlideToBlob(i, "jpg", ZERNIO_JPEG_QUALITY);
        if (blob) blobs.push(blob);
      }
      const budgeted = await fitBlobsToBudget(blobs, reencodeBlobAsJpeg);
      return budgeted.blobs;
    } finally {
      setExportMounted(false);
    }
  }

  /** Baixa as páginas pedidas no formato escolhido: PDF num arquivo só, uma imagem solta ou um .zip. */
  async function exportPages(indexes: number[], format: ExportFormat) {
    setOpenMenu(null);
    downloadButtonRef.current?.focus();
    if (!indexes.length) return;
    const whole = indexes.length === slides.length;
    const slug = slugify(post.title);
    const pageName = (idx: number) => `pagina-${String(idx + 1).padStart(2, "0")}`;
    setEditingElementId(null);
    setBusyLabel("Preparando em alta qualidade…");
    try {
      await ensureExportStageReady();
      const pages: Array<{ idx: number; blob: Blob }> = [];
      for (const idx of indexes) {
        if (indexes.length > 1) setBusyLabel(`Exportando página ${pages.length + 1} de ${indexes.length}…`);
        const blob = await renderSlideToBlob(idx, format === "png" ? "png" : "jpg");
        if (!blob) throw new Error(`Não foi possível gerar a página ${idx + 1}.`);
        pages.push({ idx, blob });
      }
      if (format === "pdf") {
        const jpegs = await Promise.all(pages.map(async ({ blob }) => ({ jpeg: new Uint8Array(await blob.arrayBuffer()), width: W, height: H })));
        downloadBlob(new Blob([pdfFromJpegs(jpegs)], { type: "application/pdf" }), `${slug}${whole ? "" : `-${pageName(indexes[0]!)}`}.pdf`);
      } else if (whole && (pages.length > 1 || post.caption.trim())) {
        const zip = new JSZip();
        for (const { idx, blob } of pages) zip.file(`${String(idx + 1).padStart(2, "0")}-${slug}.${format}`, blob);
        if (post.caption.trim()) zip.file("legenda-instagram.txt", post.caption);
        downloadBlob(await zip.generateAsync({ type: "blob" }), `${slug}.zip`);
      } else {
        downloadBlob(pages[0]!.blob, `${slug}-${pageName(pages[0]!.idx)}.${format}`);
      }
      if (whole) await save({ ...post, status: "exported" as SocialStatus }, true);
      show(whole ? "Post baixado!" : `Página ${indexes[0]! + 1} baixada!`, "good");
    } catch (err) {
      show(err);
    } finally {
      setExportMounted(false);
      setBusyLabel("");
    }
  }

  async function removeDoc() {
    if (!confirm(`Mover o post inteiro "${post.title}" para a lixeira? Todas as artes e a legenda podem ser restauradas por 30 dias.`)) return;
    setOpenMenu(null);
    setBusyLabel("Movendo post para a lixeira…");
    try {
      if (dirty && !(await save(undefined, true))) {
        throw new Error("Não foi possível salvar suas alterações antes de mover o post para a lixeira.");
      }
      const baseUrl = `/api/social/posts?id=${encodeURIComponent(post.id)}`;
      let res = await fetch(baseUrl, { method: "DELETE" });
      let data = (await res.json().catch(() => null)) as {
        error?: string;
        code?: string;
        schedules?: Array<{ scheduledFor: string }>;
        googleSync?: GoogleCalendarSyncResult;
      } | null;

      if (res.status === 409 && data?.code === "active_instagram_schedule") {
        setBusyLabel("");
        const firstIso = data.schedules?.[0]?.scheduledFor;
        const when = firstIso
          ? new Date(firstIso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
          : "em breve";
        if (!confirm(`Este post ainda está agendado no Instagram (${when}). Deseja cancelar o envio no Instagram e mover o post para a lixeira?`)) {
          return;
        }
        setBusyLabel("Cancelando agendamento no Instagram…");
        res = await fetch(`${baseUrl}&cancelSchedules=1`, { method: "DELETE" });
        data = (await res.json().catch(() => null)) as typeof data;
      }

      if (!res.ok) {
        throw new Error(data?.error || "Não foi possível mover o post para a lixeira.");
      }
      const warning = googleSyncTrashWarning(data?.googleSync, "trash");
      router.replace(warning ? "/admin/estudio/lixeira?googleSync=error" : "/admin/estudio/lixeira");
    } catch (err) {
      show(err);
      setBusyLabel("");
    }
  }

  function removeSlide(idx: number) {
    const remaining = slides.filter((_, i) => i !== idx);
    const next = remaining.length ? remaining : [{
      ...blankSlide(aspect),
      content: { kind: "free" as const },
      elements: [],
    }];
    commitCanvas({ ...canvas, slides: next });
    const currentIdx = idx < safeIdx ? safeIdx - 1 : safeIdx;
    setSelectedSlideIdx(Math.min(currentIdx, next.length - 1));
    setSelectedElementId(null);
    setEditingElementId(null);
    show(`Arte da página ${idx + 1} excluída. Você pode desfazer.`, "good");
  }

  function duplicatePage(idx: number) {
    commitCanvas({ ...canvas, slides: [...slides.slice(0, idx + 1), cloneSlide(slides[idx]!), ...slides.slice(idx + 1)] });
    setSelectedSlideIdx(idx + 1);
    setSelectedElementId(null);
    setEditingElementId(null);
  }

  function removeMobilePage() {
    if (!window.confirm(`Excluir a arte da página ${safeIdx + 1} deste post? Você pode desfazer esta ação.`)) return;
    removeSlide(safeIdx);
    setOpenMenu(null);
    pageOptionsButtonRef.current?.focus();
  }

  function goToPage(index: number) {
    setSelectedSlideIdx(index);
    setSelectedElementId(null);
    setEditingElementId(null);
    if (panelOpen) closeCompactPanel();
  }

  function addPage() {
    const added = applyLookToCanvas({ ...canvas, slides: [blankSlide(aspect, remixLayoutId(activeSlide))] }, lookOf(canvas), aspect);
    commitCanvas({ ...canvas, slides: [...slides, ...added.slides] });
    goToPage(slides.length);
  }

  function movePage(direction: -1 | 1) {
    const index = safeIdx + direction;
    commitCanvas({ ...canvas, slides: move(slides, safeIdx, index) });
    setSelectedSlideIdx(index);
  }

  const candidateLayouts = useMemo(
    () => layoutsFor(activeSlide.content.kind, modelFamily),
    [activeSlide.content.kind, modelFamily],
  );
  // Só alguns modelos têm objetos do nicho; nos outros a troca não mudaria nada.
  const usesObjects = useMemo(() => canvasUsesObjects(canvas, aspect), [canvas, aspect]);
  const reviewIssues = useMemo(
    () => reviewStudioCanvas(canvas, palette, aspect, post.caption || ""),
    [canvas, palette, aspect, post.caption],
  );

  async function openVersionHistory() {
    setOpenMenu(null);
    setVersionsOpen(true);
    setVersionsLoading(true);
    try {
      const res = await fetch(`/api/social/versions?postId=${encodeURIComponent(post.id)}`, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { versions?: PostVersionSnapshot[] };
        setVersions(Array.isArray(data.versions) ? data.versions : []);
      }
    } catch {
      show("Não foi possível carregar o histórico agora.");
    } finally {
      setVersionsLoading(false);
    }
  }

  async function saveVersionSnapshot() {
    setVersionsLoading(true);
    try {
      const res = await fetch("/api/social/versions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId: post.id, snapshot: post }),
      });
      if (!res.ok) throw new Error("Não foi possível salvar esta versão.");
      const data = (await res.json()) as { versions?: PostVersionSnapshot[] };
      if (Array.isArray(data.versions)) setVersions(data.versions);
      show("Ponto salvo no histórico de versões!", "good");
    } catch (err) {
      show(err);
    } finally {
      setVersionsLoading(false);
    }
  }

  function restoreVersion(entry: PostVersionSnapshot) {
    if (!confirm(`Restaurar "${entry.label}"? Você pode desfazer ou salvar o estado atual antes.`)) return;
    const restoredCanvas = ensureCanvas(entry.snapshot.studioDoc ?? STARTER_STUDIO_DOC);
    setPost(prev => (prev ? {
      ...prev,
      title: entry.snapshot.title,
      caption: entry.snapshot.caption,
      studioDoc: {
        ...(entry.snapshot.studioDoc ?? STARTER_STUDIO_DOC),
        canvas: restoredCanvas,
      },
    } : prev));
    setSelectedSlideIdx(0);
    setSelectedElementId(null);
    setEditingElementId(null);
    markDirty();
    setVersionsOpen(false);
    show(`Versão "${entry.label}" restaurada!`, "good");
  }

  const modelThumbW = 116;
  const stripThumbW = aspect === "story" ? 44 : 58;
  const stripThumbScale = stripThumbW / W;

  const selectionName = selectedElement?.type === "text" ? "Texto" : selectedElement?.type === "image" ? "Imagem" : selectedElement?.type === "path" ? "Desenho" : "Forma";
  const toolTitle = activeTool === "post" ? "Conteúdo do post"
    : activeTool === "propriedades" ? `Editar ${selectionName.toLocaleLowerCase("pt-BR")}`
    : DOCK_ITEMS.find(d => d.id === activeTool)?.title ?? "Ferramentas";
  const selectableElements = activeSlide.elements.filter(multiSelectable);
  const activeSelectionIds = selectedElementIds.filter(id => selectableElements.some(el => el.id === id));
  const selectedCount = activeSelectionIds.length;
  const selectedEls = selectableElements.filter(el => activeSelectionIds.includes(el.id));
  const selectionIsOneGroup = selectedCount > 1 && Boolean(selectedEls[0]?.groupId)
    && selectedEls.every(el => el.groupId === selectedEls[0]!.groupId);
  const moreToolsOpen = panelOpen && (activeTool === "mais" || (activeTool !== "propriedades" && activeTool !== "post" && extraMobileTools.has(activeTool)));

  const compositionBar = (
    <CompositionBar
      count={selectedCount}
      units={new Set(selectedEls.map(el => el.groupId ?? el.id)).size}
      allLocked={selectedCount > 0 && selectedEls.every(el => el.locked)}
      isGroup={selectionIsOneGroup}
      hasGroup={selectedEls.some(el => el.groupId)}
      canPaste={Boolean(clipboardRef.current?.elements.length)}
      onDuplicate={duplicateSelection}
      onCopy={() => void copySelection()}
      onPaste={() => void pasteClipboard()}
      onLock={toggleLockSelection}
      onGroup={groupSelection}
      onUngroup={ungroupSelection}
      onAlign={alignSelection}
      onDistribute={distributeSelection}
    />
  );

  function toggleLayerSelection(id: string, toggle = false) {
    if (!toggle) {
      setSelectedElementId(id);
    } else {
      setSelectedElementIds(prev => prev.includes(id) ? prev.filter(existing => existing !== id) : [...prev, id]);
    }
    setEditingElementId(null);
    setSelectionRange(null);
  }

  function changeLayerOrder(move: LayerMove) {
    if (!selectedCount) return;
    updateSlideAt(safeIdx, slide => ({
      ...slide, elements: reorderSelectedElements(slide.elements, activeSelectionIds, move),
    }));
  }

  function scaleGroup(factor: number) {
    if (selectedCount < 2) return;
    updateSlideAt(safeIdx, slide => ({
      ...slide,
      elements: scaleSelectedElements(slide.elements, activeSelectionIds, factor, aspect),
    }));
  }

  // Painel de texto: aba ativa, manchete dividida e o texto onde a ênfase na palavra age.
  const textTab: TextTab = selectedElement && textTabFor?.id === selectedElement.id ? textTabFor.tab : "texto";
  const slicedRole = selectedElement?.type === "text" && isSlicedHeadline(activeSlide, selectedElement.role) ? selectedElement.role : null;
  const sliced = slicedRole !== null;
  const lineEditOpen = Boolean(selectedElement && lineEditFor === selectedElement.id);
  const emphasisOnTitle = sliced && (emphasisOn === "title" || !lineEditOpen);
  const slicedFieldKey = `${activeSlide.id}_${slicedRole}`;
  const syncTitleDraft = useCallback((text: string, range: TextRange | null) => {
    setTitleDraft({ key: slicedFieldKey, text, range });
  }, [slicedFieldKey]);
  const currentTitleDraft = titleDraft?.key === slicedFieldKey ? titleDraft : null;
  const emphasisText = emphasisOnTitle && slicedRole
    ? currentTitleDraft?.text ?? activeSlide.content[slicedRole] ?? ""
    : selectedElement?.type === "text" ? selectedElement.text : "";
  // Negrito na palavra não aparece em fonte de um peso só nem nas pesadas (Archivo Black, Anton): o botão avisa.
  const boldNote = (() => {
    if (selectedElement?.type !== "text") return null;
    const font = renderFont(selectedElement, activeSlide.layoutId, theme.displayFont);
    if (!selectedElement.webFont && (font === "display" || font === "condensed")) return "Esta fonte já é pesada: use grifo ou cor.";
    return textFontWeights(selectedElement).length === 1 ? "Esta fonte tem um peso só: use grifo ou cor." : null;
  })();
  const emphasisRange = emphasisOnTitle
    ? currentTitleDraft?.range ?? null
    : selectionRange && selectedElement && selectionRange.elementId === selectedElement.id ? selectionRange : null;

  // O inspetor da seleção: à direita da arte em telas largas, dentro do painel de ferramentas no resto.
  const selectionInspector = (
    <>
      {/* Seleção múltipla (ou grupo): composição — alinhar, distribuir, agrupar, travar */}
      {selectedCount > 1 && (railInspector || (activeTool !== "adicionar" && activeTool !== "mais" && activeTool !== "post")) ? (
        <div className={`${st.inspectorBox}${activeTool === "propriedades" || activeTool === "camadas" ? "" : " " + st.desktopOnly}`}>
          <strong style={{ fontSize: 12.5 }}>
            {selectionIsOneGroup ? `Grupo com ${selectedCount} elementos` : `${selectedCount} elementos selecionados`}
          </strong>
          {compositionBar}
          {selectionIsOneGroup ? <CharacterInspector els={selectedEls} others={slides.some(s => s.elements.some(el => el.type === "path" && el.person && JSON.stringify(el.person) !== JSON.stringify(personOf(selectedEls)?.person)))} onEverywhere={headId => {
            const next = sameCharacterEverywhere(slides, headId), group = selectedEls[0]?.groupId;
            commitCanvas({ ...canvas, slides: next });
            setSelectedElementIds(next[safeIdx]!.elements.filter(el => el.groupId === group).map(el => el.id));
          }} onChange={(headId, look) => {
            const next = changeCharacter(slides, headId, look);
            const head = next[safeIdx]?.elements.find(el => el.id === headId);
            commitCanvas({ ...canvas, slides: next });
            if (head) setSelectedElementIds(next[safeIdx]!.elements.filter(el => el.groupId === head.groupId).map(el => el.id));
          }} /> : null}
          {selectionIsOneGroup ? <GroupColors els={selectedEls} palette={palette} onChange={next => updateSlideAt(safeIdx, s => ({ ...s, elements: s.elements.map(el => next.get(el.id) ?? el) }))} /> : null}
        </div>
      ) : null}
      {/* Se houver elemento selecionado, mostra controles simples e diretos no topo */}
      {selectedElement && (railInspector || (activeTool !== "adicionar" && activeTool !== "mais" && activeTool !== "post")) ? (
        <div className={`${st.inspectorBox}${activeTool === "texto" || activeTool === "propriedades" ? "" : " " + st.desktopOnly}`}>
          <div className={st.textPanelHead}>
            <div className={st.textPanelTitle}>
              <strong>
                {ROLE_LABELS[selectedElement.role] ? ROLE_LABELS[selectedElement.role] : selectedElement.type === "text"
                  ? "Texto"
                  : selectedElement.type === "image"
                    ? "Foto"
                    : selectedElement.type === "icon"
                      ? selectedElement.label || "Ícone / Ilustração"
                      : selectedElement.type === "path"
                        ? "Desenho"
                        : "Elemento"}
              </strong>
              <span>
                <IconButton label="Duplicar elemento" onClick={duplicateSelection}><CopyIcon /></IconButton>
                <IconButton label="Excluir elemento" tone="danger" onClick={removeSelectedElement}><TrashIcon /></IconButton>
              </span>
            </div>
            {selectedElement.type === "text" ? (
              <div className={st.textTabs} role="tablist" aria-label="Ajustes do texto">
                {TEXT_TABS.map(tab => {
                  const fx = tab.id === "efeitos" ? activeEffectGroups(selectedElement).size : 0;
                  const boxed = tab.id === "caixa" && selectedElement.variant !== "plain";
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      id={`text-tab-${tab.id}`}
                      aria-controls="text-tab-panel"
                      aria-selected={textTab === tab.id}
                      tabIndex={textTab === tab.id ? 0 : -1}
                      onClick={() => setTextTabFor({ id: selectedElement.id, tab: tab.id })}
                      onKeyDown={event => {
                        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
                        event.preventDefault();
                        const at = TEXT_TABS.findIndex(t => t.id === textTab);
                        const next = TEXT_TABS[(at + (event.key === "ArrowRight" ? 1 : TEXT_TABS.length - 1)) % TEXT_TABS.length]!;
                        setTextTabFor({ id: selectedElement.id, tab: next.id });
                        document.getElementById(`text-tab-${next.id}`)?.focus();
                      }}
                    >
                      {tab.label}
                      {fx ? <span className={st.tabBadge} aria-label={`${fx} ligado${fx > 1 ? "s" : ""}`}>{fx}</span> : null}
                      {boxed ? <span className={st.tabDot} aria-label="formato escolhido" /> : null}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          {selectedElement.type === "text" ? (
            <div id="text-tab-panel" role="tabpanel" aria-labelledby={`text-tab-${textTab}`} className={st.textPanel}>
              {textTab === "texto" ? (
                <>
                  {sliced ? (
                    <SlicedHeadlineField
                      key={slicedFieldKey}
                      handle={slicedFieldRef}
                      text={slicedRole ? activeSlide.content[slicedRole] ?? "" : ""}
                      onFocus={() => setEmphasisOn("title")}
                      onDraftSelection={syncTitleDraft}
                      onCommit={text => {
                        const role = selectedElement.role;
                        if (!isSlicedHeadline(activeSlide, role)) return;
                        updateSlideAt(safeIdx, s => resliceRole(s, role, aspect, text), true, undefined, false);
                      }}
                    />
                  ) : null}
                  {sliced ? (
                    <button
                      type="button"
                      className={st.lineToggle}
                      aria-expanded={lineEditOpen}
                      aria-controls="text-line-field"
                      onClick={() => {
                        setLineEditFor(lineEditOpen ? null : selectedElement.id);
                        setEmphasisOn(lineEditOpen ? "title" : "line");
                      }}
                    >
                      Editar só esta linha <ChevronDownIcon />
                    </button>
                  ) : null}
                  {!sliced || lineEditOpen ? (
                    <label className={st.inspectorField} id="text-line-field">
                      <span>{sliced ? "Só esta linha" : "Texto"}</span>
                      <textarea
                        key={selectedElement.id}
                        className={styles.textarea}
                        rows={sliced ? 2 : 3}
                        value={selectedElement.text}
                        onFocus={() => {
                          inspectorTextChanged.current = false;
                          setInspectorEditing(true);
                          setEmphasisOn("line");
                        }}
                        onBlur={() => {
                          setInspectorEditing(false);
                          if (inspectorTextChanged.current) resliceAfterEdit(selectedElement.id);
                        }}
                        onSelect={event => {
                          const field = event.currentTarget;
                          setSelectionRange({ elementId: selectedElement.id, start: field.selectionStart, end: field.selectionEnd });
                        }}
                        onChange={event => {
                          const text = event.currentTarget.value;
                          updateSlideAt(safeIdx, slide => ({
                            ...slide,
                            elements: slide.elements.map(el => el.id === selectedElement.id && el.type === "text" ? withLetters(el, { ...el, text }) : el),
                          }), !inspectorTextChanged.current);
                          inspectorTextChanged.current = true;
                        }}
                      />
                    </label>
                  ) : null}

                  <div className={st.textGroup}>
                    <span className={st.sectionLabel} style={{ marginBottom: 0 }}>Na palavra selecionada</span>
                    <div className={st.iconGroup} role="group" aria-label="Ênfase na palavra selecionada" style={{ justifySelf: "start" }}>
                      {WORD_MARKS.map(m => {
                        const removalOnly = m.marker === "*" && boldNote !== null;
                        const pressed = removalOnly
                          ? removeBoldEmphasis(emphasisText, emphasisRange) !== emphasisText
                          : hasEmphasis(emphasisText, emphasisRange, m.marker);
                        const blocked = removalOnly && !pressed;
                        return (
                          <IconButton
                            key={m.marker}
                            label={m.label}
                            tip={blocked ? boldNote : undefined}
                            pressed={pressed}
                            aria-disabled={blocked || undefined}
                            aria-describedby={removalOnly ? "negrito-aviso" : undefined}
                            keepFocus
                            onClick={() => {
                              if (!blocked) emphasize(removalOnly ? removeBoldEmphasis : (text, range) => toggleEmphasis(text, range, m.marker));
                            }}
                          >
                            {m.icon}
                          </IconButton>
                        );
                      })}
                      <IconButton label="Letra cursiva na palavra" keepFocus onClick={() => emphasize((text, range) => applyStyleMark(text, range, "script", "font"))}>
                        <PenLineIcon />
                      </IconButton>
                      <IconButton
                        label="Cor na palavra selecionada"
                        aria-expanded={wordColorOpen}
                        aria-controls="word-color"
                        keepFocus
                        onClick={() => setWordColorOpen(o => !o)}
                      >
                        <BaselineIcon />
                      </IconButton>
                    </div>
                    {boldNote ? <span id="negrito-aviso" className={st.weightNote}>{boldNote}</span> : null}
                    {wordColorOpen ? (
                      <div id="word-color" style={{ display: "grid", gap: 6, padding: 10, border: "1px solid #e8e4dd", borderRadius: 12, background: "#ffffff" }}>
                        <ColorField
                          label="Cor da palavra selecionada"
                          value={undefined}
                          palette={palette}
                          onChange={color => {
                            if (color && color !== "transparent") emphasize((text, range) => applyStyleMark(text, range, color, "color"));
                          }}
                        />
                        <div className={st.pillGrid}>
                          <button type="button" className={st.softChip} onClick={() => emphasize((text, range) => applyStyleMark(text, range, null, "color"))}>
                            Tirar cor
                          </button>
                          <button type="button" className={st.softChip} onClick={() => setWordColorOpen(false)}>
                            Fechar
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>

                  <TextStyleInspector
                    section="texto"
                    el={selectedElement}
                    palette={palette}
                    weightDescriptionId={boldNote ? "negrito-aviso" : undefined}
                    patch={(changes, opts) => patchSelectedElement(selectedElement.id, changes, opts?.history ?? true)}
                  />

                  <div>
                    <span className={st.sectionLabel}>Fonte</span>
                    <div className={st.pillGrid}>
                      {(
                        [
                          { id: "serif", label: "Livro" },
                          { id: "sans", label: "Limpa" },
                          { id: "display", label: "Forte" },
                          { id: "hand", label: "Manuscrita" },
                          { id: "condensed", label: "Condensada" },
                          { id: "mono", label: "Máquina" },
                          { id: "script", label: "Cursiva" },
                        ] as Array<{ id: CanvasFont; label: string }>
                      ).map(f => (
                        <button
                          key={f.id}
                          type="button"
                          className={st.softChip}
                          aria-pressed={!selectedElement.webFont && selectedElement.font === f.id}
                          onClick={() =>
                            updateSlideAt(safeIdx, s => ({
                              ...s,
                              elements: s.elements.map(el =>
                                el.id === selectedElement.id && el.type === "text"
                                  ? { ...el, font: f.id, fontPicked: true, webFont: undefined, webFontStyles: undefined }
                                  : el,
                              ),
                            }))
                          }
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                    <GoogleFontPicker
                      value={selectedElement.webFont}
                      onPick={font =>
                        updateSlideAt(safeIdx, s => ({
                          ...s,
                          elements: s.elements.map(el =>
                            el.id === selectedElement.id && el.type === "text"
                              ? font
                                ? {
                                    ...el,
                                    font: canvasFontFor(font.category),
                                    fontPicked: true,
                                    webFont: font.family,
                                    webFontStyles: font.styles,
                                    weight: nearestWeight(webFontWeights(font.styles), el.weight || 400),
                                  }
                                : { ...el, webFont: undefined, webFontStyles: undefined }
                              : el,
                          ),
                        }))
                      }
                    />
                  </div>

                  <TextStyleInspector
                    section="espaco"
                    el={selectedElement}
                    palette={palette}
                    patch={(changes, opts) => patchSelectedElement(selectedElement.id, changes, opts?.history ?? true)}
                  />
                </>
              ) : (
                <TextStyleInspector
                  section={textTab}
                  el={selectedElement}
                  palette={palette}
                  patch={(changes, opts) => patchSelectedElement(selectedElement.id, changes, opts?.history ?? true)}
                  letter={fine ? fine.pick : undefined}
                  onLetter={pickFine(selectedElement.id)}
                  echo={<EchoField echo={selectedElement.echo} onChange={echo => patchSelectedElement(selectedElement.id, { echo })} />}
                />
              )}
            </div>
          ) : null}

          {selectedElement.type === "image" ? (
            <div className={st.pillGrid}>
              <button
                type="button"
                className={st.softChip}
                onClick={() => void handlePickElementImage(selectedElement.id, selectedElement.src)}
              >
                Trocar foto
              </button>
              <button
                type="button"
                className={st.softChip}
                disabled={!selectedElement.src || saving || Boolean(busyLabel)}
                onClick={() => void cropSelectedImage()}
              >
                {selectedElement.crop ? "Ajustar recorte" : "Recortar foto"}
              </button>
              <button
                type="button"
                className={st.softChip}
                disabled={!selectedElement.src || saving || Boolean(busyLabel)}
                onClick={() => openBackgroundCutout()}
              >
                Remover fundo
              </button>
              <button
                type="button"
                className={st.softChip}
                disabled={!selectedElement.src || saving || Boolean(busyLabel)}
                onClick={() => openBackgroundCutout(true)}
              >
                Passar texto por trás
              </button>
              {selectedElement.backgroundOriginalSrc ? (
                <button type="button" className={st.softChip} onClick={restoreSelectedImageOriginal}>
                  Restaurar original
                </button>
              ) : null}
              <button
                type="button"
                className={st.softChip}
                onClick={() => setMuapiTarget({ mode: "element", elementId: selectedElement.id })}
              >
                <SparkIcon />Criar com IA
              </button>
            </div>
          ) : null}

          {selectedElement.type === "icon" ? (
            <>
              <div>
                <span className={st.sectionLabel}>Cor do ícone / traço</span>
                <div className={st.pillGrid}>
                  {TEXT_COLORS.map(c => (
                    <button
                      key={c.id}
                      type="button"
                      className={st.softChip}
                      aria-pressed={selectedElement.color === c.id}
                      onClick={() =>
                        updateSlideAt(safeIdx, s => ({
                          ...s,
                          elements: s.elements.map(el =>
                            el.id === selectedElement.id && el.type === "icon" ? { ...el, color: c.id } : el,
                          ),
                        }))
                      }
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
              {selectedElement.accentPaths?.length ? (
                <div>
                  <span className={st.sectionLabel}>Cor de detalhe</span>
                  <div className={st.pillGrid}>
                    {TEXT_COLORS.map(c => (
                      <button
                        key={`acc_${c.id}`}
                        type="button"
                        className={st.softChip}
                        aria-pressed={(selectedElement.accentColor ?? "accent") === c.id}
                        onClick={() =>
                          updateSlideAt(safeIdx, s => ({
                            ...s,
                            elements: s.elements.map(el =>
                              el.id === selectedElement.id && el.type === "icon" ? { ...el, accentColor: c.id } : el,
                            ),
                          }))
                        }
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              {selectedElement.fillMode !== "fill" ? (
                <Slider
                  label="Espessura do traço"
                  value={selectedElement.strokeWidth ?? 1.9}
                  min={0.5}
                  max={6}
                  step={0.1}
                  unit=""
                  onChange={v => patchSelectedElement(selectedElement.id, { strokeWidth: v })}
                />
              ) : null}
              <Slider
                label="Opacidade"
                value={Math.round((selectedElement.opacity ?? 1) * 100)}
                min={0}
                max={100}
                step={1}
                unit="%"
                onChange={v => patchSelectedElement(selectedElement.id, { opacity: v / 100 })}
              />
            </>
          ) : null}

          {selectedElement.type === "image" && selectedElement.src ? (
            <div>
              <span className={st.sectionLabel}>Rabiscar por cima</span>
              <div className={st.pillGrid}>
                <button type="button" className={st.softChip} disabled={Boolean(busyLabel)} onClick={() => void outlinePhoto(selectedElement)}>Riscar em volta</button>
                <button type="button" className={st.softChip} onClick={() => hugPhotos(selectedElement)}>Abraçar com traço</button>
              </div>
              <p style={{ fontSize: 11.5, opacity: 0.7, margin: "6px 0 0" }}>Acha a borda da roupa, da pessoa ou do objeto e desenha por cima. Abraçar passa um risco só em volta desta foto e das que encostam nela. Cada traço fica editável.</p>
            </div>
          ) : null}
          {selectedElement.type === "image" ? (
            <ImageStyleInspector el={selectedElement} palette={palette} patch={changes => patchSelectedElement(selectedElement.id, changes)} onCompany={() => {
              const made = companion(selectedElement, activeSlide.elements, CANVAS_SIZE[aspect]);
              updateSlideAt(safeIdx, s => { const at = s.elements.findIndex(el => el.id === selectedElement.id); return { ...s, elements: [...s.elements.slice(0, at + 1), made, ...s.elements.slice(at + 1)] }; });
              setSelectedElementId(made.id);
            }} />
          ) : null}
          {selectedElement.type === "shape" ? (
            <ShapeStyleInspector el={selectedElement} palette={palette} patch={changes => patchSelectedElement(selectedElement.id, changes)} />
          ) : null}
          {selectedElement.type === "path" ? (
            <PathStyleInspector key={selectedElement.id} el={selectedElement} palette={palette} patch={changes => patchSelectedElement(selectedElement.id, changes)} point={fine ? fine.pick : undefined} onPoint={pickFine(selectedElement.id)} onWrite={() => writeOnPath(selectedElement)} />
          ) : null}
          {selectedElement.type === "text" ? null : <EchoField echo={selectedElement.echo} onChange={echo => patchSelectedElement(selectedElement.id, { echo })} />}
          <details>
            <summary style={{ cursor: "pointer", fontSize: 12.5, fontWeight: 600, padding: "6px 0" }}>
              Duplicar, travar e alinhar
            </summary>
            {compositionBar}
          </details>
        </div>
      ) : null}
    </>
  );

  const lookFamily = layoutById(activeSlide.layoutId).family;
  const look = lookOf(canvas);
  const changeLook = (next: SlideLook) => commitCanvas(applyLookToCanvas(canvas, next, aspect), { syncBlocks: false });
  const brandFonts = themeFonts(theme);
  const brandSet = brandFonts ? brandTypeSetId(brandFonts) : undefined;

  /** Tudo sobre o tamanho do post: trocar o atual ou criar cópias em outros. */
  const formatOptions = (
    <>
      <div className={st.menuGroup} role="group" aria-label="Formato do post">
        <span className={st.menuLabel}>Formato do post</span>
        {STUDIO_ASPECTS.map(a => (
          <button key={a} type="button" className={st.downloadItem} data-check aria-pressed={aspect === a} onClick={() => {
            handleAspectChange(a);
            setOpenMenu(null);
            (compactView ? fileButtonRef : formatButtonRef).current?.focus();
          }}>
            <strong>{ASPECT_DIMENSIONS[a].label}</strong>
            {aspect === a ? <CheckIcon /> : null}
          </button>
        ))}
      </div>
      <div className={st.menuGroup}>
        <button type="button" className={st.downloadItem} disabled={saving || Boolean(busyLabel)} onClick={() => {
          setOpenMenu(null);
          setFormatsOpen(true);
        }}>
          Criar em vários formatos
        </button>
      </div>
    </>
  );

  /** "Trocar" da coluna direita: abre o painel certo, já na parte certa. */
  const railSwap = (what: string, tool: DockTool, prepare?: () => void) => (
    <button type="button" className={`${styles.button} ${styles.small}`} aria-label={`Trocar ${what}`} aria-controls="studio-tool-panel"
      onClick={event => {
        prepare?.();
        selectTool(tool, event.currentTarget, false);
      }}>Trocar</button>
  );

  const postTabs = (
    <div className={st.segTabs} role="group" aria-label="Conteúdo do post">
      {POST_TABS.map(tab => (
        <button key={tab.id} type="button" aria-pressed={postTab === tab.id} onClick={() => openPost(tab.id)}>
          {tab.label}{tab.id === "paginas" ? <small>{slides.length}</small> : null}
        </button>
      ))}
    </div>
  );

  /** As páginas em lista, com o texto de cada uma. No celular a lista também duplica e cria páginas. */
  const pageList = (withActions: boolean) => (
    <div className={st.scriptList} role="group" aria-label="Páginas do post">
      {slides.map((sl, idx) => {
        const sum = slideSummary(sl);
        const active = idx === safeIdx;
        return (
          <div key={sl.id} className={st.scriptBlock} data-active={active || undefined}>
            <button type="button" className={st.scriptSelect} aria-current={active ? "step" : undefined} onClick={() => goToPage(idx)}>
              <span className={st.scriptNum}>{String(idx + 1).padStart(2, "0")}</span>
              <span className={st.scriptText}>
                <strong>{sum.heading}</strong>
                {sum.detail ? <span>{sum.detail}</span> : null}
              </span>
            </button>
            {withActions ? (
              <button type="button" className={st.pageAction} aria-label={`Duplicar página ${idx + 1}`} onClick={() => duplicatePage(idx)}>
                <CopyIcon />
              </button>
            ) : null}
          </div>
        );
      })}
      {withActions ? <button type="button" className={`${styles.button} ${st.wrapBtn}`} onClick={addPage}><PlusIcon />Nova página</button> : null}
    </div>
  );

  const captionChars = captionLength(post.caption);
  const captionOverLimit = captionChars > MAX_CAPTION_LENGTH;
  const captionForm = (
    <div className={st.captionForm}>
      <div className={st.captionText}>
        <div className={st.fieldHead}>
          <label htmlFor="studio-caption">
            Legenda do Instagram{" "}
            <span style={{ fontWeight: captionOverLimit ? 700 : 400, color: captionOverLimit ? "var(--bad)" : "var(--muted)" }}>
              ({captionChars.toLocaleString("pt-BR")}/{MAX_CAPTION_LENGTH.toLocaleString("pt-BR")})
            </span>
          </label>
          <button
            type="button"
            className={`${styles.button} ${styles.small}`}
            disabled={!post.caption}
            onClick={() => {
              void navigator.clipboard.writeText(post.caption);
              show("Legenda copiada!", "good");
            }}
          >
            <CopyIcon />Copiar
          </button>
        </div>
        <textarea
          id="studio-caption"
          className={styles.textarea}
          rows={compactView ? 12 : 6}
          value={post.caption}
          aria-invalid={captionOverLimit || undefined}
          placeholder="Escreva a legenda que vai acompanhar o post…"
          onChange={e => {
            const val = e.target.value;
            setPost(p => (p ? { ...p, caption: val } : p));
            markDirty();
          }}
        />
        {captionOverLimit ? (
          <p className={styles.error} style={{ margin: "6px 0 0", fontSize: 12.5 }}>
            Passou {(captionChars - MAX_CAPTION_LENGTH).toLocaleString("pt-BR")} {(captionChars - MAX_CAPTION_LENGTH) === 1 ? "caractere" : "caracteres"} do limite do Instagram ({MAX_CAPTION_LENGTH.toLocaleString("pt-BR")}).
          </p>
        ) : null}
      </div>
      <label>
        <span className={st.sectionLabel}>Link do post publicado no Instagram (opcional)</span>
        <input
          className={styles.input}
          type="url"
          placeholder="https://www.instagram.com/p/..."
          value={post.instagramPermalink ?? ""}
          onChange={e => {
            const instagramPermalink = e.target.value;
            setPost(p => p ? { ...p, instagramPermalink } : p);
            markDirty();
          }}
        />
        <span className={styles.hint}>Use o link do post para abrir a publicação a partir de Links da Bio.</span>
      </label>
    </div>
  );

  const scriptEditor = (
    <div className={st.scriptEditor}>
      <div className={st.fieldHead}>
        <span className={styles.hint} role="status">
          {pendingBlocks ? "Este texto ainda não foi para as páginas." : "Escreva tudo seguido e leve para as páginas quando terminar."}
        </span>
        {pendingBlocks ? (
          <button type="button" className={`${styles.button} ${styles.ghost} ${styles.small}`} onClick={reloadScript}>Voltar ao texto das páginas</button>
        ) : null}
        <button type="button" className={`${styles.button} ${styles.primary} ${styles.small}`} onClick={applyRoteiroToCanvas}>
          Atualizar páginas
        </button>
      </div>
      <SocialDocEditor
        key={`${post.id}-${roteiroRevision}`}
        slug={post.id}
        brandColor={palette.accent}
        initialBlocks={pendingBlocks ?? studioDoc.blocks}
        onChange={blocks => {
          setPendingBlocks(blocks);
          markDirty();
        }}
      />
    </div>
  );


  return (
    <>
      <div className={st.veedShell} onKeyDown={event => {
        if (event.key !== "Escape" || event.defaultPrevented || !panelOpen || openMenu || (event.target as HTMLElement).closest("dialog[open]")) return;
        event.preventDefault();
        closePanel();
      }}>
        {/* ==================== ZONA A: TOPO MINIMALISTA ==================== */}
        {/* Esquerda: o arquivo. Direita: como ele sai (formato, baixar, publicar). O conteúdo do post fica no rodapé. */}
        <header className={st.veedTop}>
          <Link href="/admin/estudio" className={st.backBtn} aria-label="Voltar para Meus posts">
            <ArrowLeftIcon />
            <span>Meus posts</span>
          </Link>
          <div className={`${st.menuAnchor} ${st.fileMenu}`} data-menu="file">
            <button
              ref={fileButtonRef}
              type="button"
              className={st.barBtn}
              title="Arquivo"
              aria-label="Arquivo"
              aria-controls="studio-file-menu"
              aria-expanded={openMenu === "file"}
              onClick={() => setOpenMenu(openMenu === "file" ? null : "file")}
            >
              {compactView ? <MoreIcon /> : <>Arquivo<DownIcon /></>}
            </button>
            <div id="studio-file-menu" className={st.postMenu} data-align="start" hidden={openMenu !== "file"}>
              {compactView ? formatOptions : null}
              <div className={st.menuGroup} role="group" aria-label="Este post">
                <button type="button" className={st.downloadItem} disabled={saving || !dirty || postUnavailable || Boolean(busyLabel)} onClick={() => {
                  setOpenMenu(null);
                  fileButtonRef.current?.focus();
                  void save();
                }}>Salvar agora</button>
                <button type="button" className={st.downloadItem} onClick={() => void openVersionHistory()}>
                  Histórico de versões
                </button>
              </div>
              <div className={st.menuGroup} role="group" aria-labelledby="studio-file-reuse">
                <span id="studio-file-reuse" className={st.menuLabel}>Criar a partir deste post</span>
                <button type="button" className={st.downloadItem} disabled={saving || Boolean(busyLabel)} onClick={() => void saveAsCustomTemplate()}>
                  Salvar como Meu Modelo
                </button>
                <button type="button" className={st.downloadItem} disabled={saving || Boolean(busyLabel)} onClick={() => void convertToReel()}>
                  Transformar em vídeo (Reel)
                </button>
              </div>
              <div className={st.menuGroup} role="group" aria-label="Mais">
                <button type="button" className={st.downloadItem} onClick={() => {
                  setOpenMenu(null);
                  fileButtonRef.current?.focus();
                  setFeedbackOpen(true);
                }}>Falar com o criador</button>
                <button type="button" className={`${st.downloadItem} ${st.dangerItem}`} disabled={saving || postUnavailable || Boolean(busyLabel)} onClick={() => void removeDoc()}>
                  Excluir post inteiro
                </button>
              </div>
            </div>
          </div>

          <div className={st.historyGroup} role="group" aria-label="Desfazer e refazer">
            <button
              type="button"
              className={st.iconAction}
              title="Desfazer (Ctrl/Cmd+Z)"
              aria-label="Desfazer"
              aria-keyshortcuts="Control+Z Meta+Z"
              disabled={!past.length}
              onClick={handleUndo}
            >
              <UndoIcon />
            </button>
            <button
              type="button"
              className={st.iconAction}
              title="Refazer (Ctrl/Cmd+Shift+Z)"
              aria-label="Refazer"
              aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z"
              disabled={!future.length}
              onClick={handleRedo}
            >
              <RedoIcon />
            </button>
          </div>

          <div className={st.titleBlock}>
            <input
              className={st.projectTitle}
              value={post.title}
              onChange={e => {
                const val = e.target.value;
                setPost(p => (p ? { ...p, title: val } : p));
                markDirty();
              }}
              placeholder="Nome do seu post"
              aria-label="Nome do post"
            />
            {saveError && !postUnavailable ? (
              <button
                type="button"
                className={st.savePill}
                onClick={() => void save()}
                title={saveError}
                style={{ cursor: "pointer", borderColor: "var(--bad)", color: "var(--bad)", background: "color-mix(in srgb, var(--bad) 10%, var(--panel))" }}
              >
                Falha ao salvar · Tentar novamente
              </button>
            ) : (
              <span className={st.savePill} role="status">
                {postUnavailable ? "Indisponível" : saving ? "Salvando…" : dirty ? "A salvar" : "✓ Salvo"}
              </span>
            )}
          </div>

          <div className={st.veedTopRight}>
            <div className={`${st.menuAnchor} ${st.desktopOnly}`} data-menu="format">
              <button
                ref={formatButtonRef}
                type="button"
                className={st.barBtn}
                data-outline
                title="Formato do post"
                aria-label={`Formato do post: ${ASPECT_DIMENSIONS[aspect].label}`}
                aria-controls="studio-format-menu"
                aria-expanded={openMenu === "format"}
                onClick={() => setOpenMenu(openMenu === "format" ? null : "format")}
              >
                <span>{ASPECT_DIMENSIONS[aspect].label}</span>
                <DownIcon />
              </button>
              <div id="studio-format-menu" className={st.postMenu} hidden={openMenu !== "format"}>{formatOptions}</div>
            </div>

            <div className={st.menuAnchor} data-menu="download">
              <button
                ref={downloadButtonRef}
                type="button"
                className={st.downloadBtn}
                aria-controls="studio-export-options"
                aria-expanded={openMenu === "download"}
                onClick={() => {
                  // No celular o aviso aparece em cima do menu e cobriria os formatos.
                  clear();
                  setOpenMenu(openMenu === "download" ? null : "download");
                }}
              >
                Baixar
              </button>
                <div id="studio-export-options" className={st.postMenu} hidden={openMenu !== "download"}>
                  <div className={st.exportFormats} role="group" aria-label="Formato do arquivo">
                    {EXPORT_FORMATS.map(item => (
                      <button key={item.id} type="button" className={st.softChip} aria-pressed={exportFormat === item.id} onClick={() => setExportFormat(item.id)}>
                        {item.label}
                      </button>
                    ))}
                    <span role="status">{EXPORT_FORMATS.find(item => item.id === exportFormat)?.hint}</span>
                  </div>
                  <button type="button" className={st.downloadItem} onClick={() => void exportPages(slides.map((_, i) => i), exportFormat)}>
                    <strong>Baixar post completo ({slides.length} {slides.length === 1 ? "página" : "páginas"})</strong>
                    <span>{exportFormat === "pdf" ? "Um PDF com todas as páginas" : slides.length > 1 ? "Pacote .zip com as imagens e a legenda" : "A imagem, com a legenda quando houver"}</span>
                  </button>
                  {slides.length > 1 ? (
                    <button type="button" className={st.downloadItem} onClick={() => void exportPages([safeIdx], exportFormat)}>
                      <strong>Baixar só a página {safeIdx + 1}</strong>
                      <span>Um arquivo {exportFormat.toUpperCase()}</span>
                    </button>
                  ) : null}
                </div>
            </div>
            <button
              type="button"
              className={st.publishBtn}
              aria-haspopup="dialog"
              disabled={postUnavailable || Boolean(busyLabel)}
              onClick={() => {
                setOpenMenu(null);
                setZernioOpen(true);
              }}
            >
              Publicar
            </button>
          </div>
        </header>

        <div className={st.editorNotice}>{leaveGuard.note}</div>

        {/* ==================== CORPO CENTRAL (DOCK + CARTÃO + PALCO) ==================== */}
        <div className={st.veedBody} data-panel={panelOpen ? "open" : "closed"} data-rail={railInspector || undefined} data-drawer={postTab !== "paginas" || undefined}>
          {/* ZONA B: COLUNA DE FERRAMENTAS */}
          <nav className={st.toolDock} aria-label="Ferramentas de criação">
            {DOCK_ITEMS.map(item => (
              <button
                key={item.id}
                ref={item.id === "camadas" ? layersButtonRef : undefined}
                type="button"
                className={`${st.dockTile}${extraMobileTools.has(item.id) ? " " + st.desktopOnly : ""}`}
                aria-expanded={panelOpen && activeTool === item.id}
                aria-controls="studio-tool-panel"
                onClick={event => {
                  if (item.id === "adicionar" && !(activeTool === "adicionar" && panelOpen)) openAdd(undefined, event.currentTarget);
                  else selectTool(item.id, event.currentTarget);
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
            <button ref={moreToolsButtonRef} type="button" className={`${st.dockTile} ${st.mobileOnly}`}
              aria-expanded={moreToolsOpen} aria-controls="studio-tool-panel" onClick={event => selectTool("mais", event.currentTarget)}>
              <MoreIcon /><span>Mais</span>
            </button>
          </nav>

          {/* ZONA C: ÚNICO CARTÃO BRANCO FLUTUANTE */}
            <aside id="studio-tool-panel" className={st.sideCard} aria-labelledby="studio-tool-heading" data-expanded={sheetExpanded} hidden={!panelOpen}>
              <div className={st.sideCardHead}>
                <h2 id="studio-tool-heading" className={st.sideCardTitle} ref={panelHeadingRef} tabIndex={-1}>{toolTitle}</h2>
                <button type="button" className={`${st.sideCardClose} ${st.mobileOnly}`}
                  aria-label={sheetExpanded ? "Reduzir painel de ferramentas" : "Expandir painel de ferramentas"}
                  aria-controls="studio-tool-panel" onClick={() => setSheetExpanded(expanded => !expanded)}>
                  {sheetExpanded ? <DownIcon /> : <UpIcon />}
                </button>
                <button
                  type="button"
                  className={st.sideCardClose}
                  aria-label="Fechar painel de ferramentas"
                  onClick={closePanel}
                >
                  <CloseIcon />
                </button>
              </div>

              {panelOpen ? <div className={st.sideCardScroll} key={activeTool}>
                {activeTool === "mais" ? (
                  <div className={st.mobileToolList}>
                    {DOCK_ITEMS.filter(item => extraMobileTools.has(item.id)).map(item => (
                      <button key={item.id} type="button" className={st.downloadItem} onClick={event => selectTool(item.id, moreToolsButtonRef.current ?? event.currentTarget, false)}>
                        {item.icon}<span>{item.label}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
                {activeTool === "texto" && selectableElements.length > 0 ? (
                  <label className={st.inspectorField}>
                    <span>Elemento da página</span>
                    <select className={styles.select} value={selectedElementId ?? ""} onChange={e => {
                      setSelectedElementId(e.target.value || null);
                      setEditingElementId(null);
                      setSelectionRange(null);
                    }}>
                      <option value="">Selecionar elemento</option>
                      {selectableElements.map(el => (
                        <option key={el.id} value={el.id}>
                          {ROLE_LABELS[el.role] ?? (el.type === "image" ? "Foto" : el.type === "path" ? "Desenho" : el.type === "text" ? "Texto" : "Forma")}
                          {el.type === "text" ? `: ${stripMarks(el.text).trim().slice(0, 50) || "sem conteúdo"}` : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
                {railInspector ? null : selectionInspector}

                {activeTool === "propriedades" ? (
                  selectedCount === 1 ? (
                    <div className={st.layersActions}>
                      <button type="button" className={st.softChip} onClick={() => changeLayerOrder("forward")}>Avançar camada</button>
                      <button type="button" className={st.softChip} onClick={() => changeLayerOrder("backward")}>Recuar camada</button>
                    </div>
                  ) : selectedCount > 1 ? null : <p className={styles.hint}>Selecione um elemento na arte.</p>
                ) : null}

                {activeTool === "camadas" ? (
                  <section className={st.layersPanel} aria-label="Lista de camadas da arte">
                    <p className={styles.hint} style={{ margin: 0 }}>
                      A camada do topo aparece na frente. No computador, Shift + clique adiciona à seleção.
                      No celular, ative Selecionar vários para tocar nas camadas ou nos objetos da arte.
                    </p>
                    <button type="button" className={st.softChip}
                      aria-pressed={multiSelectMode} onClick={() => setMultiSelectMode(on => !on)}>
                      {multiSelectMode ? "Concluir seleção múltipla" : "Selecionar vários"}
                    </button>
                    <div className={st.layersActions}>
                      <button type="button" className={st.softChip}
                        disabled={!selectableElements.length}
                        onClick={() => { setSelectedElementIds(selectableElements.map(el => el.id)); setEditingElementId(null); }}>
                        Selecionar tudo
                      </button>
                      <button type="button" className={st.softChip}
                        disabled={!selectedCount} onClick={() => setSelectedElementIds([])}>
                        Limpar seleção
                      </button>
                    </div>
                    <div className={st.layersList} role="group" aria-label="Camadas em ordem de frente para trás">
                      {[...selectableElements].reverse().map((el, index) => {
                        const active = activeSelectionIds.includes(el.id);
                        const label = el.type === "text"
                          ? stripMarks(el.text).trim().slice(0, 52) || "Texto sem conteúdo"
                          : el.type === "image"
                            ? "Imagem"
                            : el.type === "icon"
                              ? el.label || "Ícone"
                              : el.type === "path"
                                ? "Desenho"
                                : "Forma";
                        return (
                          <button type="button" key={el.id}
                            className={st.layerRow} aria-pressed={active}
                            onClick={event => toggleLayerSelection(el.id, multiSelectMode || event.shiftKey || event.metaKey || event.ctrlKey)}>
                            <span className={st.layerCheck} aria-hidden>{active ? "✓" : ""}</span>
                            <span className={st.layerSymbol} aria-hidden>
                              {el.type === "image" ? "▧" : el.type === "text" ? "T" : el.type === "icon" ? "✦" : el.type === "path" ? "✎" : "◇"}
                            </span>
                            <span className={st.layerName}>
                              {label}
                              {el.locked ? <small style={{ opacity: .7 }}> · travado</small> : null}
                              {el.groupId ? <small style={{ opacity: .7 }}> · em grupo</small> : null}
                            </span>
                            <span className={st.layerOrder} aria-label={index === 0 ? "Na frente" : undefined}>{index === 0 ? "Topo" : ""}</span>
                          </button>
                        );
                      })}
                      {!selectableElements.length ? <p className={styles.hint}>Adicione elementos à arte para ver as camadas.</p> : null}
                    </div>
                    <p className={styles.hint} aria-live="polite" style={{ margin: 0 }}>
                      {selectedCount === 0 ? "Nenhuma camada selecionada."
                        : selectedCount === 1 ? "1 camada selecionada."
                          : `${selectedCount} camadas selecionadas. Arraste-as na arte ou aumente/diminua juntas.`}
                    </p>
                    <div className={st.layersActions}>
                      <button type="button" className={st.softChip} disabled={!selectedCount} onClick={() => changeLayerOrder("front")}>
                        Trazer para frente
                      </button>
                      <button type="button" className={st.softChip} disabled={!selectedCount} onClick={() => changeLayerOrder("forward")}>
                        Avançar uma
                      </button>
                      <button type="button" className={st.softChip} disabled={!selectedCount} onClick={() => changeLayerOrder("backward")}>
                        Recuar uma
                      </button>
                      <button type="button" className={st.softChip} disabled={!selectedCount} onClick={() => changeLayerOrder("back")}>
                        Enviar para trás
                      </button>
                      <button type="button" className={st.softChip} disabled={!selectedCount || safeIdx >= slides.length - 1} onClick={continueSelection}>
                        Continuar na próxima página
                      </button>
                    </div>
                    {selectedCount > 1 ? <div className={st.layersActions}>
                      <button type="button" className={st.softChip} onClick={() => scaleGroup(.9)}>Diminuir 10%</button>
                      <button type="button" className={st.softChip} onClick={() => scaleGroup(1.1)}>Aumentar 10%</button>
                    </div> : null}
                    {selectedCount > 0 ? <button type="button"
                      className={`${styles.button} ${styles.ghost}`}
                      onClick={removeSelectedElement}>Excluir {selectedCount > 1 ? selectedCount + " elementos" : "elemento"}</button> : null}
                  </section>
                ) : null}

                {/* 1. ABA MODELOS */}
                {activeTool === "modelos" && usesObjects ? (
                  <div className={st.segTabs} role="group" aria-label="O que trocar">
                    <button type="button" aria-pressed={modelTab === "modelos"} onClick={() => setModelTab("modelos")}>Modelos</button>
                    <button type="button" aria-pressed={modelTab === "objetos"} onClick={() => setModelTab("objetos")}>Objetos do modelo</button>
                  </div>
                ) : null}
                {activeTool === "modelos" && usesObjects && modelTab === "objetos" ? (
                  <PostObjects photo={["mural", "respiro", "cena", "revista", "ensaio", "tiragem"].includes(lookFamily)} look={look} palette={palette} onChange={changeLook} />
                ) : null}
                {activeTool === "modelos" && !(usesObjects && modelTab === "objetos") ? (
                  <>
                    <div>
                      <span className={st.sectionLabel}>Estilo visual</span>
                      <div className={st.pillGrid} role="tablist" aria-label="Filtrar por estilo gráfico">
                        <button
                          type="button"
                          className={st.softChip}
                          aria-pressed={modelFamily === "all"}
                          onClick={() => setModelFamily("all")}
                        >
                          Todos
                        </button>
                        {STYLE_FAMILIES.map(fam => (
                          <button
                            key={fam.id}
                            type="button"
                            className={st.softChip}
                            aria-pressed={modelFamily === fam.id}
                            onClick={() => setModelFamily(fam.id)}
                          >
                            {fam.shortLabel}
                          </button>
                        ))}
                      </div>
                      {modelFamily !== "all" ? (
                        <p className={styles.hint} style={{ margin: "8px 0 0" }}>
                          {STYLE_FAMILIES.find(f => f.id === modelFamily)?.description}
                        </p>
                      ) : null}
                    </div>

                    <div style={{ display: "grid", gap: 8 }}>
                      {modelFamily !== "all" && slides.length > 1 ? (
                        <button
                          type="button"
                          className={`${styles.button} ${styles.primary} ${st.wrapBtn}`}
                          onClick={() => {
                            commitCanvas(applyFamilyToCanvas(canvas, modelFamily, aspect));
                            show(
                              `Estilo ${STYLE_FAMILIES.find(f => f.id === modelFamily)?.shortLabel} aplicado nas ${slides.length} páginas!`,
                              "good",
                            );
                          }}
                        >
                          ✦ Usar este estilo no post inteiro
                        </button>
                      ) : null}

                      <button
                        type="button"
                        className={`${styles.button} ${st.wrapBtn}`}
                        onClick={() =>
                          updateSlideAt(safeIdx, s => applyLayout(s, remixLayoutId(s, Math.random, [], modelFamily), aspect))
                        }
                      >
                        ⟳ Surpreender nesta página
                      </button>
                    </div>

                    <div>
                      <span className={st.sectionLabel}>
                        Página {safeIdx + 1} · atual: {layoutById(activeSlide.layoutId).label}
                      </span>
                      <div className={st.layoutGrid}>
                        {candidateLayouts.map(layout => (
                          <button
                            key={layout.id}
                            type="button"
                            className={st.layoutCard}
                            aria-pressed={activeSlide.layoutId === layout.id}
                            onClick={() => updateSlideAt(safeIdx, s => applyLayout(s, layout.id, aspect))}
                          >
                            <LayoutThumb
                              width={modelThumbW}
                              layoutId={layout.id}
                              slide={activeSlide}
                              index={safeIdx}
                              total={slides.length}
                              paletteId={canvas.paletteId}
                              aspect={aspect}
                              theme={theme}
                            />
                            <span className={st.layoutCardName}>{layout.label}</span>
                            {modelFamily === "all" ? (
                              <span style={{ fontSize: 10.5, color: "#787d99", marginTop: -3 }}>
                                {STYLE_FAMILIES.find(f => f.id === layout.family)?.shortLabel}
                              </span>
                            ) : null}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                ) : null}

                {/* 2. ABA TEXTO */}
                {activeTool === "texto" ? (
                  <div style={{ display: "grid", gap: 10 }}>
                    <span className={st.sectionLabel}>Clique para colocar na página</span>
                    <button type="button" className={st.actionCard} onClick={() => addPresetElement("titulo")}>
                      <div>
                        <strong style={{ fontSize: 17, fontFamily: "var(--font-studio-serif), Georgia, serif" }}>Adicionar título grande</strong>
                        <span>Ótimo para aberturas e chamadas</span>
                      </div>
                      <span>+</span>
                    </button>
                    <button type="button" className={st.actionCard} onClick={() => addPresetElement("texto")}>
                      <div>
                        <strong>Adicionar parágrafo curto</strong>
                        <span>Explicação ou complemento</span>
                      </div>
                      <span>+</span>
                    </button>
                    <button type="button" className={st.actionCard} onClick={() => addPresetElement("mao")}>
                      <div>
                        <strong style={{ fontFamily: "var(--font-studio-hand), cursive", fontSize: 20 }}>Recado escrito à mão</strong>
                        <span>Um comentário mais pessoal</span>
                      </div>
                      <span>+</span>
                    </button>
                    <button type="button" className={st.actionCard} onClick={() => addPresetElement("erro")}>
                      <div>
                        <strong style={{ color: "#b9382c" }}>❌ Exemplo do que evitar</strong>
                        <span>O erro mais comum sobre o assunto</span>
                      </div>
                      <span>+</span>
                    </button>
                    <button type="button" className={st.actionCard} onClick={() => addPresetElement("acerto")}>
                      <div>
                        <strong style={{ color: "#15805c" }}>✔️ Exemplo do que fazer</strong>
                        <span>A versão certa, lado a lado com o erro</span>
                      </div>
                      <span>+</span>
                    </button>
                    <AddSections
                      sections={addSections("letras").filter(section => section.label !== "Textos")}
                      look={{ palette, slideBg: elementThumbBg, samples: elementSamples }}
                      onPick={insertItem}
                    />
                  </div>
                ) : null}

                {/* 3. ABA ADICIONAR: categorias pelo que a coisa é, com uma busca só */}
                {activeTool === "adicionar" ? (
                  <AddPanel
                    view={addView}
                    onView={setAddView}
                    photos={mediaFiles}
                    photoDragType={PHOTO_DRAG_TYPE}
                    uploading={uploadingPhoto}
                    drawing={drawing}
                    emojis={STICKER_EMOJIS}
                    look={{ palette, slideBg: elementThumbBg, samples: elementSamples }}
                    onItem={insertItem}
                    onEmoji={addEmojiSticker}
                    onDraw={() => (drawing ? finishDrawing() : startDrawing())}
                    onPhoto={insertImageOnSlide}
                    onStockPhoto={insertStockPhoto}
                    onUpload={files => void handleDirectPhotoUpload(files)}
                    onMedia={async () => {
                      const picked = await pickMedia("");
                      if (!picked) return;
                      insertImageOnSlide(picked);
                      loadPhotos();
                    }}
                    onCreateImage={() => setMuapiTarget({ mode: "new" })}
                    onCreateObject={() => setMuapiTarget({ mode: "new", object: true })}
                  />
                ) : null}

                {/* 4. ABA FONTES */}
                {activeTool === "fontes" ? <PostFonts brandSet={brandSet} look={look} onChange={changeLook} /> : null}

                {/* 5. ABA CORES */}
                {activeTool === "cores" ? (
                  <>
                    <div className={st.segTabs} role="group" aria-label="Onde mudar a cor">
                      <button type="button" aria-pressed={colorScope === "post"} onClick={() => setColorScope("post")}>Post inteiro</button>
                      <button type="button" aria-pressed={colorScope === "page"} onClick={() => setColorScope("page")}>Só a página {safeIdx + 1}</button>
                    </div>
                    {colorScope === "post" ? (
                    <>
                    <PhotoColors slide={activeSlide} paletteId={canvas.paletteId} onPick={paletteId => commitCanvas({ ...canvas, paletteId }, { syncBlocks: false })} />
                    <div>
                      <span className={st.sectionLabel}>Combinação de cores</span>
                      <div className={st.paletteList}>
                        <button
                          type="button"
                          className={st.paletteCard}
                          aria-pressed={canvas.paletteId === BRAND_PALETTE_ID}
                          onClick={() => commitCanvas({ ...canvas, paletteId: BRAND_PALETTE_ID }, { syncBlocks: false })}
                        >
                          <span style={{ fontSize: 13, fontWeight: 700, color: "#190701" }}>★ Minha Marca (Identidade)</span>
                          <span className={st.swatches}>
                            <i className={st.swatchDot} style={{ background: theme.palette.background }} />
                            <i className={st.swatchDot} style={{ background: theme.palette.primary }} />
                            <i className={st.swatchDot} style={{ background: theme.palette.accent }} />
                          </span>
                        </button>
                        {CANVAS_PALETTES.map(p => (
                          <button
                            key={p.id}
                            type="button"
                            className={st.paletteCard}
                            aria-pressed={canvas.paletteId === p.id}
                            onClick={() => commitCanvas({ ...canvas, paletteId: p.id }, { syncBlocks: false })}
                          >
                            <span style={{ fontSize: 13, fontWeight: 600, color: "#190701" }}>{p.label}</span>
                            <span className={st.swatches}>
                              <i className={st.swatchDot} style={{ background: p.palette.background }} />
                              <i className={st.swatchDot} style={{ background: p.palette.primary }} />
                              <i className={st.swatchDot} style={{ background: p.palette.accent }} />
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                    </>
                    ) : (
                    <>
                    <div>
                      <span className={st.sectionLabel}>Cor do fundo</span>
                      <div className={st.pillGrid}>
                        {BG_SWATCHES.map(bg => (
                          <button
                            key={bg.id}
                            type="button"
                            className={st.softChip}
                            aria-pressed={activeSlide.background === bg.id}
                            onClick={() => updateSlideAt(safeIdx, s => ({ ...s, background: bg.id }))}
                          >
                            {bg.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className={st.sectionLabel}>Textura de papel</span>
                      <div className={st.pillGrid}>
                        {TEXTURES.map(tex => (
                          <button
                            key={tex.id}
                            type="button"
                            className={st.softChip}
                            aria-pressed={activeSlide.texture === tex.id}
                            onClick={() => updateSlideAt(safeIdx, s => ({ ...s, texture: tex.id }))}
                          >
                            {tex.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    </>
                    )}
                  </>
                ) : null}

                {/* 6. CONTEÚDO DO POST (só no celular; no computador fica no rodapé) */}
                {activeTool === "post" ? (
                  <>
                    {postTabs}
                    {postTab === "paginas" ? pageList(true) : postTab === "legenda" ? captionForm : scriptEditor}
                  </>
                ) : null}

                {/* 7. ABA AJUDA IA */}
                {activeTool === "ia" ? (
                  <div style={{ display: "grid", gap: 10 }}>
                    <span className={st.sectionLabel}>O que você quer melhorar na Página {safeIdx + 1}?</span>
                    {slideAiActions(theme).map(act => (
                      <button
                        key={act.title}
                        type="button"
                        className={st.actionCard}
                        onClick={() => void handleSlideAi(act.prompt)}
                      >
                        <div>
                          <strong>✦ {act.title}</strong>
                          <span>{act.desc}</span>
                        </div>
                      </button>
                    ))}

                    <button type="button" className={`${styles.button} ${st.wrapBtn}`} onClick={toggleVoiceForSlide}>
                      {recording ? (
                        <>
                          <span className={st.recDot} /> Parar gravação ({recSeconds}s)
                        </>
                      ) : (
                        "🎙 Falar com a voz o que quer mudar"
                      )}
                    </button>

                    <form
                      style={{ display: "grid", gap: 8, marginTop: 4 }}
                      onSubmit={e => {
                        e.preventDefault();
                        void handleSlideAi(customAiPrompt);
                      }}
                    >
                      <textarea
                        className={styles.textarea}
                        rows={3}
                        aria-label="Pedido para a IA"
                        value={customAiPrompt}
                        onChange={e => setCustomAiPrompt(e.target.value)}
                        placeholder="Ou escreva seu pedido (ex.: termine com uma pergunta)…"
                      />
                      <button
                        type="submit"
                        className={`${styles.button} ${styles.primary} ${st.wrapBtn}`}
                        disabled={!customAiPrompt.trim()}
                      >
                        <SparkIcon />Pedir para a IA
                      </button>
                    </form>

                    <div style={{ display: "grid", gap: 8, marginTop: 8, paddingTop: 12, borderTop: "1px solid #e8e3de" }}>
                      <span className={st.sectionLabel} style={{ margin: 0 }}>
                        Revisão automática ({reviewIssues.length === 0 ? "Tudo ótimo ✓" : `${reviewIssues.length} ${reviewIssues.length === 1 ? "ponto" : "pontos"}`})
                      </span>
                      {reviewIssues.length === 0 ? (
                        <p className={styles.hint} style={{ margin: 0, color: "var(--good)" }}>
                          Contraste WCAG AA, densidade de leitura, margens e legenda estão redondinhos!
                        </p>
                      ) : (
                        reviewIssues.map(issue => (
                          <button
                            key={issue.id}
                            type="button"
                            className={st.actionCard}
                            style={{
                              borderColor: issue.severity === "warn" ? "#f0d7ad" : "#e8e3de",
                              background: issue.severity === "warn" ? "#fdf6ea" : "#faf8f6",
                            }}
                            onClick={() => {
                              if (typeof issue.slideIndex === "number") {
                                goToPage(issue.slideIndex);
                              } else {
                                openPost("legenda");
                              }
                            }}
                          >
                            <div>
                              <strong>{issue.severity === "warn" ? "⚠ " : "💡 "}{issue.title}</strong>
                              <span>{issue.detail}</span>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                ) : null}
              </div> : null}
            </aside>

          {/* ZONA D1: PALCO CENTRAL COM UMA ÚNICA ARTE GRANDE */}
          <div
            ref={stageRef}
            className={st.stageArea}
            onDragOver={handleStageDragOver}
            onDragLeave={event => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropOver(null);
            }}
            onDrop={handleStageDrop}
            onPointerDown={e => {
              if (e.target === stageRef.current) {
                setEditingElementId(null);
                setSelectedElementId(null);
              }
            }}
            onTouchStart={e => {
              if (e.touches.length === 2) {
                const dx = e.touches[0]!.clientX - e.touches[1]!.clientX;
                const dy = e.touches[0]!.clientY - e.touches[1]!.clientY;
                gestureRef.current.pinchDist = Math.hypot(dx, dy);
                gestureRef.current.pinchStartZoom = zoom;
              } else if (e.touches.length === 1) {
                gestureRef.current.pinchDist = null;
                gestureRef.current.startX = e.touches[0]!.clientX;
                gestureRef.current.startY = e.touches[0]!.clientY;
              }
            }}
            onTouchMove={e => {
              if (e.touches.length === 2 && gestureRef.current.pinchDist) {
                const dx = e.touches[0]!.clientX - e.touches[1]!.clientX;
                const dy = e.touches[0]!.clientY - e.touches[1]!.clientY;
                const dist = Math.hypot(dx, dy);
                const ratio = dist / Math.max(10, gestureRef.current.pinchDist);
                const nextZoom = Math.min(1.35, Math.max(0.75, Math.round(gestureRef.current.pinchStartZoom * ratio * 20) / 20));
                setZoom(nextZoom);
              }
            }}
            onTouchEnd={e => {
              if (gestureRef.current.pinchDist !== null) {
                if (e.touches.length < 2) gestureRef.current.pinchDist = null;
                return;
              }
              if (drawing || editingElementId || selectedCount > 0 || slides.length < 2) return;
              const touch = e.changedTouches[0];
              if (!touch) return;
              const dx = touch.clientX - gestureRef.current.startX;
              const dy = touch.clientY - gestureRef.current.startY;
              if (Math.abs(dx) > 64 && Math.abs(dy) < 48) {
                if (dx < 0 && safeIdx < slides.length - 1) goToPage(safeIdx + 1);
                else if (dx > 0 && safeIdx > 0) goToPage(safeIdx - 1);
              }
            }}
          >
            <div className={st.stageWork}>
              {drawing ? (
                <PenToolbar pen={pen} palette={palette} onChange={setPen} onDone={finishDrawing} />
              ) : null}
              <div className={st.stageActions}>
                {selectedCount > 0 || multiSelectMode ? (
                  <button type="button" className={styles.button}
                    aria-pressed={multiSelectMode}
                    onClick={() => setMultiSelectMode(on => !on)}>
                    {multiSelectMode ? "Concluir seleção" : "Selecionar vários"}
                  </button>
                ) : (
                  <span className={styles.hint}>
                    {activeSlide.elements.length ? "Clique num texto, numa foto ou numa forma da arte para editar" : "Página vazia: comece por Adicionar"}
                  </span>
                )}
                {selectedCount > 0 ? (
                  <button type="button" className={styles.button}
                    onClick={event => selectTool("camadas", event.currentTarget, false)}>
                    Camadas ({selectedCount})
                  </button>
                ) : null}
                {selectedCount > 1 ? (
                  <>
                    <span className={st.groupCount} role="status">{selectedCount} elementos</span>
                    <button type="button" className={styles.button} onClick={() => scaleGroup(.9)}>− 10%</button>
                    <button type="button" className={styles.button} onClick={() => scaleGroup(1.1)}>+ 10%</button>
                  </>
                ) : null}
                {selectedElement && !railInspector ? (
                  <button type="button" className={styles.button} onClick={event => selectTool("texto", event.currentTarget, false)}>
                    {selectedElement.type === "text" ? "Editar texto" : "Propriedades"}
                  </button>
                ) : null}
                {selectedElement?.type === "image" && selectedElement.src ? (
                  <button
                    type="button"
                    className={styles.button}
                    disabled={saving || Boolean(busyLabel)}
                    onClick={() => openBackgroundCutout()}
                  >
                    Remover fundo
                  </button>
                ) : null}
                {selectedElement?.type === "image" && selectedElement.backgroundOriginalSrc ? (
                  <button type="button" className={styles.button} onClick={restoreSelectedImageOriginal}>
                    Restaurar original
                  </button>
                ) : null}
                {selectedElement && !railInspector ? (
                  <button
                    type="button"
                    className={st.deleteAction}
                    aria-label="Excluir elemento selecionado"
                    title="Excluir somente o elemento selecionado; é possível desfazer"
                    disabled={saving || Boolean(busyLabel)}
                    onClick={removeSelectedElement}
                  >
                    <TrashIcon /> Excluir elemento
                  </button>
                ) : null}
              </div>
              <div
                ref={artFrameRef}
                className={st.stageArtFrame}
                style={{ width: artWidth, height: Math.round(H * scale) }}
              >
                {dropOver ? (() => {
                  const target = activeSlide.elements.find(el => el.id === dropOver);
                  return (
                    <div className={st.dropHint} style={target ? { left: target.x * scale, top: target.y * scale, width: target.w * scale, height: target.h * scale } : { inset: 0 }}>
                      <span>{target ? "Solte para trocar a foto" : "Solte para pôr na página"}</span>
                    </div>
                  );
                })() : null}
                <div
                  style={{
                    width: W,
                    height: H,
                    transformOrigin: "top left",
                    transform: `scale(${scale})`,
                  }}
                >
                  <CanvasSlideView
                    slide={activeSlide}
                    index={safeIdx}
                    total={slides.length}
                    handle={theme.handle}
                    palette={palette}
                    aspect={aspect}
                    theme={theme}
                    scale={scale}
                    interactive
                    fineEdit={fine}
                    onFineEdit={setFineEdit}
                    drawMode={drawing ? penMode(pen) : null}
                    onDrawPath={el => {
                      lastDrawnIdRef.current = el.id;
                      updateSlideAt(safeIdx, s => ({ ...s, elements: [...s.elements, el] }));
                    }}
                    selectedElementId={selectedElementId}
                    selectedElementIds={activeSelectionIds}
                    multiSelectMode={multiSelectMode}
                    editingElementId={editingElementId}
                    showSafeGuides={Boolean(selectedElementId)}
                    onSelectElement={(elId, options) => {
                      if (!elId) {
                        setSelectedElementIds([]);
                      } else if (options?.toggle || multiSelectMode) {
                        // Membro de grupo entra e sai da seleção com o grupo inteiro.
                        setSelectedElementIds(prev => toggleInSelection(activeSlide.elements, prev, elId));
                        setSelectionRange(null);
                      } else if (!(options?.keepGroup && selectedElementIds.includes(elId))) {
                        setSelectedElementIds(expandGroupSelection(activeSlide.elements, [elId]));
                      }
                      if (elId !== editingElementId) setEditingElementId(null);
                    }}
                    onStartEditing={elId => {
                      if ((selectedCount > 1 && !selectionIsOneGroup) || multiSelectMode) return;
                      setSelectedElementId(elId);
                      const startEl = activeSlide.elements.find(e => e.id === elId);
                      if (startEl?.type === "path") {
                        // Parte de uma ilustração: abre os pontos só dela.
                        setFineEdit({ id: elId, pick: null });
                        return;
                      }
                      editStartText.current = startEl?.type === "text" ? startEl.text : null;
                      if (!window.matchMedia("(pointer: coarse)").matches) setEditingElementId(elId);
                    }}
                    onStopEditing={() => {
                      const editing = activeSlide.elements.find(e => e.id === editingElementId);
                      if (editing?.type === "text" && editing.text !== editStartText.current) resliceAfterEdit(editingElementId);
                      setEditingElementId(null);
                    }}
                    onSelectionRange={setSelectionRange}
                    onPickImage={(elId, src) => void handlePickElementImage(elId, src)}
                    onChangeSelection={(elements, recordHistory) => {
                      updateSlideAt(safeIdx, slide => ({ ...slide, elements }), recordHistory);
                    }}
                    onChangeElement={(elId, patch, recordHistory) => {
                      updateSlideAt(
                        safeIdx,
                        s => ({
                          ...s,
                          elements: s.elements.map(el => (el.id === elId ? withLetters(el, { ...el, ...patch } as CanvasElement) : el)),
                        }),
                        recordHistory,
                      );
                    }}
                  />
                </div>
              </div>
              {activeSlide.elements.length === 0 ? (
                <button type="button" className={`${styles.button} ${styles.small} ${st.emptyCanvasAction}`} onClick={event => selectTool("texto", event.currentTarget, false)}>
                  Adicionar o primeiro texto
                </button>
              ) : null}
            </div>
          </div>
          {railInspector ? (
            <aside className={st.inspectorRail} aria-label={selectedCount ? "Ajustes da seleção" : "Ajustes da página"}>
              {selectedCount ? selectionInspector : (
                <div className={st.railPage}>
                  <section className={st.railSection} aria-label={`Página ${safeIdx + 1}`}>
                    <h2 className={st.railTitle}>Página {safeIdx + 1} de {slides.length}</h2>
                    <div className={st.railRow}>
                      <span className={st.railValue}>
                        <small>Modelo</small>
                        <strong>{STYLE_FAMILIES.find(f => f.id === layoutFamilyOf(activeSlide.layoutId))?.shortLabel ?? "Livre"}</strong>
                        <small>{activeSlide.layoutId ? layoutById(activeSlide.layoutId)?.label ?? "" : ""}</small>
                      </span>
                      {railSwap("modelo", "modelos", () => setModelTab("modelos"))}
                    </div>
                  </section>
                  <section className={st.railSection} aria-label="Post inteiro">
                    <h2 className={st.railTitle}>Post inteiro</h2>
                    <div className={st.railRow}>
                      <span className={st.railValue}>
                        <small>Cores</small>
                        <span className={st.swatches} aria-hidden>
                          {[palette.background, palette.primary, palette.accent, palette.surface].map((c, i) => <i key={i} className={st.swatchDot} style={{ background: c }} />)}
                        </span>
                      </span>
                      {railSwap("cores", "cores", () => setColorScope("post"))}
                    </div>
                    <div className={st.railRow}>
                      <span className={st.railValue}>
                        <small>Fontes</small>
                        <strong>{typeSetLabel(look.typeSet)}</strong>
                      </span>
                      {railSwap("fontes", "fontes")}
                    </div>
                    {usesObjects ? (
                      <div className={st.railRow}>
                        <span className={st.railValue}>
                          <small>Objetos</small>
                          <strong>{(look.art ?? "").split(",").filter(Boolean).length || "Do modelo"}</strong>
                        </span>
                        {railSwap("objetos", "modelos", () => setModelTab("objetos"))}
                      </div>
                    ) : null}
                  </section>
                  <section className={st.railSection} aria-label="Adicionar à página">
                    <h2 className={st.railTitle}>Adicionar à página</h2>
                    <div className={st.railAdd}>
                      <button type="button" className={st.railAddBtn} onClick={() => addPresetElement("texto")}>Texto</button>
                      <button type="button" className={st.railAddBtn} onClick={event => openAdd("fotos", event.currentTarget)}>Foto</button>
                      <button type="button" className={st.railAddBtn} onClick={event => openAdd("formas", event.currentTarget)}>Forma</button>
                    </div>
                  </section>
                </div>
              )}
            </aside>
          ) : null}
          {selectedCount > 0 || multiSelectMode ? (
            <div className={`${st.mobileOnly} ${st.mobileSelection}`} role="group" aria-label="Ações rápidas da seleção">
              <span role="status">{multiSelectMode || selectedCount > 1 ? `${selectedCount} sel.` : selectionName}</span>
              {selectedCount === 1 && !multiSelectMode && selectedElement ? (
                <>
                  <button
                    type="button"
                    className={`${styles.button} ${styles.primary}`}
                    aria-controls="studio-tool-panel"
                    aria-expanded={panelOpen && activeTool === "propriedades"}
                    onClick={event => selectTool("propriedades", event.currentTarget)}
                  >
                    {selectedElement.type === "text" ? "Editar" : selectedElement.type === "image" ? "Ajustar" : "Cor"}
                  </button>
                  {selectedElement.type === "text" ? (
                    <>
                      <button
                        type="button"
                        className={styles.button}
                        aria-label="Diminuir fonte"
                        onClick={() => updateSlideAt(safeIdx, s => ({
                          ...s,
                          elements: s.elements.map(el => (el.id === selectedElement.id && el.type === "text" ? { ...el, size: Math.max(16, el.size - 4) } : el)),
                        }))}
                      >
                        A−
                      </button>
                      <button
                        type="button"
                        className={styles.button}
                        aria-label="Aumentar fonte"
                        onClick={() => updateSlideAt(safeIdx, s => ({
                          ...s,
                          elements: s.elements.map(el => (el.id === selectedElement.id && el.type === "text" ? { ...el, size: Math.min(180, el.size + 4) } : el)),
                        }))}
                      >
                        A+
                      </button>
                    </>
                  ) : null}
                  {selectedElement.type === "image" && selectedElement.src ? (
                    <>
                      <button type="button" className={styles.button} onClick={() => void cropSelectedImage()}>
                        Recortar
                      </button>
                      <button type="button" className={styles.button} onClick={() => openBackgroundCutout()}>
                        Tirar fundo
                      </button>
                    </>
                  ) : null}
                  <button
                    type="button"
                    className={`${styles.button} ${styles.danger}`}
                    aria-label="Excluir elemento"
                    onClick={removeSelectedElement}
                  >
                    <TrashIcon />
                  </button>
                </>
              ) : (
                <button type="button" className={styles.button} aria-controls="studio-tool-panel"
                  aria-expanded={panelOpen && activeTool === "camadas"} onClick={event => selectTool("camadas", event.currentTarget)}>
                  Camadas
                </button>
              )}
              {multiSelectMode ? (
                <button type="button" className={styles.button} onClick={() => setMultiSelectMode(false)}>Concluir</button>
              ) : (
                <button type="button" className={st.iconAction} aria-label="Limpar seleção" onClick={() => {
                  setSelectedElementId(null);
                  if (activeTool === "propriedades" && panelOpen) closePanel();
                }}><CloseIcon /></button>
              )}
            </div>
          ) : null}
        </div>

        {/* ==================== ZONA D2: FITA DE PÁGINAS NO RODAPÉ ==================== */}
        <footer className={st.veedTimeline} aria-label="Conteúdo do post">
          <div className={`${st.mobileOnly} ${st.mobilePageBar}`} role="group" aria-label="Navegação de páginas">
            <button type="button" className={st.iconAction} aria-label="Página anterior" disabled={safeIdx === 0} onClick={() => goToPage(safeIdx - 1)}>
              <ArrowIcon />
            </button>
            <button type="button" className={styles.button} aria-label={`Páginas, página ${safeIdx + 1} de ${slides.length}`}
              aria-controls="studio-tool-panel" aria-expanded={panelOpen && activeTool === "post" && postTab === "paginas"}
              onClick={event => {
                if (panelOpen && activeTool === "post" && postTab === "paginas") closePanel();
                else openPost("paginas", event.currentTarget);
              }}>
              {safeIdx + 1}/{slides.length}
            </button>
            <button type="button" className={st.iconAction} aria-label="Próxima página" disabled={safeIdx === slides.length - 1} onClick={() => goToPage(safeIdx + 1)}>
              <ArrowIcon />
            </button>
            <button type="button" className={st.iconAction} aria-label="Adicionar nova página" onClick={addPage}><PlusIcon /></button>
            <button type="button" className={styles.button} aria-controls="studio-tool-panel"
              aria-expanded={panelOpen && activeTool === "post" && postTab !== "paginas"}
              onClick={event => {
                if (panelOpen && activeTool === "post" && postTab !== "paginas") closePanel();
                else openPost("roteiro", event.currentTarget);
              }}>
              Roteiro
            </button>
            <div className={st.mobilePageActions} data-menu="page">
              <button ref={pageOptionsButtonRef} type="button" className={st.iconAction} aria-label="Opções da página"
                aria-controls="studio-page-options" aria-expanded={openMenu === "page"}
                onClick={() => setOpenMenu(openMenu === "page" ? null : "page")}><MoreIcon /></button>
              <div id="studio-page-options" className={`${st.postMenu} ${st.mobilePageMenu}`} hidden={openMenu !== "page"}>
                <button type="button" className={st.downloadItem} onClick={() => {
                  setZoom(1);
                  setOpenMenu(null);
                  pageOptionsButtonRef.current?.focus();
                }}>Ajustar à tela</button>
                <label className={st.mobileFormat}>
                  Zoom da página
                  <input type="range" min={0.75} max={1.35} step={0.05} value={zoom} onChange={e => setZoom(Number(e.target.value))} />
                </label>
                <button type="button" className={st.downloadItem} disabled={safeIdx === 0} onClick={() => movePage(-1)}>Mover página para trás</button>
                <button type="button" className={st.downloadItem} disabled={safeIdx === slides.length - 1} onClick={() => movePage(1)}>Mover página para frente</button>
                <button type="button" className={st.downloadItem} onClick={() => {
                  duplicatePage(safeIdx);
                  setOpenMenu(null);
                  pageOptionsButtonRef.current?.focus();
                }}>Duplicar página</button>
                <button type="button" className={`${st.downloadItem} ${st.dangerItem}`} disabled={saving || Boolean(busyLabel)} onClick={removeMobilePage}>
                  Excluir arte da página {safeIdx + 1}
                </button>
              </div>
            </div>
          </div>
          <div className={`${st.timelineMeta} ${st.desktopOnly}`}>
            {postTabs}
            {postTab === "paginas" ? (
              <div className={st.pageActions} role="group" aria-label={`Ações da página ${safeIdx + 1}`}>
                <span aria-live="polite">Página {safeIdx + 1} de {slides.length}</span>
                <button type="button" className={st.pageAction} aria-label="Mover página para trás" title="Mover para trás" disabled={safeIdx === 0} onClick={() => movePage(-1)}><ArrowLeftIcon /></button>
                <button type="button" className={st.pageAction} aria-label="Mover página para frente" title="Mover para frente" disabled={safeIdx >= slides.length - 1} onClick={() => movePage(1)}><ArrowRightIcon /></button>
                <button type="button" className={st.pageAction} aria-label="Duplicar página" title="Duplicar página" onClick={() => duplicatePage(safeIdx)}><CopyIcon /></button>
                <button type="button" className={st.pageAction} data-danger aria-label="Excluir página" title="Excluir página (dá para desfazer)" disabled={saving || Boolean(busyLabel)} onClick={() => removeSlide(safeIdx)}><TrashIcon /></button>
              </div>
            ) : (
              <div className={st.pageActions} role="group" aria-label="Tamanho desta área">
                <button type="button" className={st.pageAction} aria-label={drawerTall ? "Reduzir área" : "Ampliar área"} title={drawerTall ? "Reduzir" : "Ampliar"} onClick={() => setDrawerTall(tall => !tall)}>
                  {drawerTall ? <DownIcon /> : <UpIcon />}
                </button>
                <button type="button" className={st.pageAction} aria-label="Fechar e voltar para as páginas" title="Fechar" onClick={() => setPostTab("paginas")}><CloseIcon /></button>
              </div>
            )}
            <label className={st.zoomControl}>
              <span>Zoom</span>
              <input
                type="range"
                min={0.75}
                max={1.35}
                step={0.05}
                value={zoom}
                onChange={e => setZoom(Number(e.target.value))}
                aria-label="Zoom da página"
              />
            </label>
          </div>

          {compactView ? null : postTab === "paginas" ? (
            <div className={st.slidesStrip}>
              {slides.map((sl, idx) => {
                const active = idx === safeIdx;
                return (
                  <div key={sl.id} className={st.slideThumbWrap}>
                    <button
                      type="button"
                      className={st.slideThumbBtn}
                      data-active={active || undefined}
                      style={{ width: stripThumbW, height: Math.round(H * stripThumbScale) }}
                      aria-label={`Ir para página ${idx + 1}`}
                      aria-current={active ? "step" : undefined}
                      onClick={() => {
                        setSelectedSlideIdx(idx);
                        setSelectedElementId(null);
                        setEditingElementId(null);
                      }}
                    >
                      <span className={st.slideThumbNum}>{idx + 1}</span>
                      <div style={{ width: W, height: H, transformOrigin: "top left", transform: `scale(${stripThumbScale})`, pointerEvents: "none" }}>
                        <SlideArt
                          slide={sl}
                          index={idx}
                          total={slides.length}
                          paletteId={canvas.paletteId}
                          aspect={aspect}
                          theme={theme}
                        />
                      </div>

                    </button>
                  </div>
                );
              })}
              <button
                type="button"
                className={st.addPageTile}
                style={{ width: stripThumbW, height: Math.round(H * stripThumbScale) }}
                title="Adicionar nova página"
                aria-label="Adicionar nova página"
                onClick={addPage}
              >
                <PlusIcon />
              </button>
            </div>
          ) : (
            <section className={st.postDrawer} data-tall={drawerTall || undefined} aria-label={postTab === "roteiro" ? "Roteiro" : "Legenda"}>
              {postTab === "roteiro" ? <>{pageList(false)}{scriptEditor}</> : captionForm}
            </section>
          )}
        </footer>
      </div>

      {/* Palco invisível em resolução real (1080 px de largura) montado sob demanda para exportar PNG / ZIP */}
      {exportMounted ? (
        <div style={{ position: "fixed", left: -99999, top: 0, pointerEvents: "none" }} aria-hidden>
          {slides.map((sl, i) => (
            <div
              key={`${sl.id}-exp-${i}`}
              ref={el => {
                exportRefs.current[i] = el;
              }}
            >
              <CanvasSlideView
                slide={sl}
                index={i}
                total={slides.length}
                handle={theme.handle}
                palette={palette}
                aspect={aspect}
                theme={theme}
              />
            </div>
          ))}
        </div>
      ) : null}

      {cutoutTarget ? (
        <EditorBackgroundRemoval
          key={cutoutTarget.elementId + cutoutTarget.source}
          src={cutoutTarget.source}
          postId={post.id}
          onApply={applySelectedCutout}
          onClose={() => setCutoutTarget(null)}
        />
      ) : null}

      <MuapiGeneratorDialog
        open={muapiTarget !== null}
        kindFilter="image"
        object={muapiTarget?.mode === "new" && muapiTarget.object}
        defaultAspect={({ carousel: "4:5", portrait: "3:4", square: "1:1", story: "9:16" } as const)[aspect]}
        defaultPrompt={`Ilustração ou fotografia editorial delicada sobre ${post.title.trim() || "o tema do post"}, paleta ${palette.background} e ${palette.accent}, sem palavras escritas`}
        onClose={() => setMuapiTarget(null)}
        onResult={(url, meta) => {
          if (muapiTarget?.mode === "new" && muapiTarget.object) {
            insertCreatedObject(url, meta.width, meta.height);
            loadPhotos();
            setMuapiTarget(null);
            show(meta.opaque ? "Objeto criado, mas a IA deixou um fundo. Use Remover fundo na foto." : "Objeto criado e colocado na página!", meta.opaque ? undefined : "good");
            return;
          }
          if (muapiTarget?.mode === "element") {
            updateSlideAt(safeIdx, s => ({
              ...s,
              elements: swapPhoto(s.elements, muapiTarget.elementId, url),
            }));
          } else {
            insertImageOnSlide(url);
          }
          loadPhotos();
          setMuapiTarget(null);
          show("Imagem criada e colocada na página!", "good");
        }}
      />

      {leaveGuard.dialog}
      <BusyOverlay label={busyLabel} />
      <CreatorFeedbackDialog open={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
      <ZernioScheduleDialog
        open={zernioOpen}
        postId={post.id}
        initialCaption={post.caption || ""}
        slideCount={slides.length}
        currentSlideIndex={safeIdx}
        aspect={aspect}
        onExportBlobs={exportSlideBlobs}
        onScheduled={(plannedDate, result) => {
          const isStoryResult = result?.contentType === "story";
          const baseMessage = result?.mode === "now"
            ? (result.status === "published"
                ? (isStoryResult ? "Story publicado no Instagram!" : "Post publicado no Instagram!")
                : (isStoryResult
                    ? "Story enviado! O Instagram está concluindo a publicação em instantes."
                    : "Publicação enviada! O Instagram está concluindo o post em instantes."))
            : (isStoryResult
                ? `Story agendado no Instagram para ${plannedDate}!`
                : `Post agendado no Instagram para ${plannedDate}!`);

          if (result?.googleSync?.status === "error") {
            show(`${baseMessage} Porém, não sincronizou no Google Calendar: ${result.googleSync.message}`, "bad");
          } else if (result?.googleSync?.status === "synced") {
            show(`${baseMessage.replace(/!$/, "")} e espelhado no Google Calendar!`, "good");
          } else {
            show(baseMessage, "good");
          }
        }}
        onClose={() => setZernioOpen(false)}
      />
      {formatsOpen ? <FormatVersionsDialog current={aspect} onCreate={createVersion} onClose={() => {
        setFormatsOpen(false);
        (compactView ? fileButtonRef : formatButtonRef).current?.focus();
      }} /> : null}
      {versionsOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="studio-versions-title"
          onClick={() => setVersionsOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 85,
            display: "grid",
            placeItems: "center",
            padding: 16,
            background: "rgb(25 7 1 / 46%)",
            backdropFilter: "blur(5px)",
          }}
        >
          <div
            className={styles.panel}
            onClick={e => e.stopPropagation()}
            style={{ width: "min(500px, 100%)", maxHeight: "86dvh", overflow: "auto", padding: 0, boxShadow: "0 20px 56px rgb(25 7 1 / 24%)" }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 18px", borderBottom: "1px solid var(--line)", background: "var(--panel-hover)" }}>
              <h2 id="studio-versions-title" style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Histórico de versões</h2>
              <button type="button" className={`${styles.button} ${styles.ghost} ${styles.iconButton}`} aria-label="Fechar" onClick={() => setVersionsOpen(false)}>
                <CloseIcon />
              </button>
            </div>
            <div style={{ padding: "16px 18px 20px", display: "grid", gap: 12 }}>
              <button
                type="button"
                className={`${styles.button} ${styles.primary}`}
                disabled={versionsLoading}
                onClick={() => void saveVersionSnapshot()}
              >
                {versionsLoading ? "Salvando…" : "+ Salvar ponto atual no histórico"}
              </button>
              {versionsLoading && versions.length === 0 ? (
                <p className={styles.hint} style={{ margin: 0 }}>Carregando versões…</p>
              ) : versions.length === 0 ? (
                <p className={styles.hint} style={{ margin: 0 }}>
                  Nenhuma versão salva ainda. Salve um ponto antes de testar mudanças grandes para poder voltar atrás com 1 clique.
                </p>
              ) : (
                <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
                  {versions.map(v => (
                    <li
                      key={v.id}
                      style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "10px 12px", borderRadius: 12, border: "1px solid var(--line)", background: "var(--bg)" }}
                    >
                      <div style={{ display: "grid", gap: 2, minWidth: 0 }}>
                        <strong style={{ fontSize: 13.5 }}>{v.label}</strong>
                        <span className={styles.hint}>{v.slideCount} {v.slideCount === 1 ? "página" : "páginas"}</span>
                      </div>
                      <button type="button" className={`${styles.button} ${styles.small}`} onClick={() => restoreVersion(v)}>
                        Restaurar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}
      <div className={st.studioToast}><Toast toast={toast} onClose={clear} /></div>
    </>
  );
}

/** Texto editado: os ajustes de cada letra continuam na mesma letra. */
const withLetters = (before: CanvasElement, after: CanvasElement): CanvasElement =>
  before.type === "text" && after.type === "text" && after.sketch && before.text !== after.text
    ? { ...after, sketch: moveSketchEdits(after.sketch, before.text, after.text) } : after;

export default function AdminStudioEditor({ id }: { id: string }) {
  const router = useRouter();
  const [post, setPost] = useState<SocialPost | null>(null);
  const [loadError, setLoadError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [savedRevision, setSavedRevision] = useState("");
  const [theme, setTheme] = useState<SocialTheme>(DEFAULT_SOCIAL_THEME);

  useEffect(() => {
    let cancelled = false;
    setLoadError("");
    fetch(`/api/social/posts?id=${encodeURIComponent(id)}`, { cache: "no-store" })
      .then(async r => {
        if (r.status === 401) {
          window.location.replace(`/admin/login?next=${encodeURIComponent(`/admin/estudio/${id}`)}`);
          return null;
        }
        if (r.status === 404) {
          router.replace("/admin/estudio");
          return null;
        }
        const data = (await r.json().catch(() => null)) as { post?: SocialPost; theme?: SocialTheme; error?: string } | null;
        if (!r.ok || !data?.post) {
          throw new Error(data?.error || "Não foi possível abrir o post agora.");
        }
        return data;
      })
      .then(data => {
        if (cancelled || !data?.post) return;
        const found = data.post;
        const baseDoc = found.studioDoc ?? STARTER_STUDIO_DOC;
        const normalized: SocialPost = {
          ...found,
          format: "studio_doc",
          studioDoc: {
            ...baseDoc,
            canvas: ensureCanvas(baseDoc),
          },
        };
        setPost(normalized);
        setSavedRevision(normalized.updatedAt);
        if (data.theme) setTheme(data.theme);
      })
      .catch(err => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : "Erro ao carregar o post.");
      });
    return () => {
      cancelled = true;
    };
  }, [id, reloadTick, router]);

  if (loadError) {
    return (
      <AdminShell crumbs={[]} immersive>
        <div style={{ display: "grid", placeItems: "center", height: "100dvh", background: "var(--bg)", padding: 20 }}>
          <div className={styles.panel} style={{ padding: 24, maxWidth: 420, display: "grid", gap: 12, textAlign: "center" }}>
            <strong style={{ fontSize: 16 }}>Não foi possível abrir este post</strong>
            <p className={styles.hint} style={{ margin: 0 }}>{loadError}</p>
            <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
              <button type="button" className={`${styles.button} ${styles.primary}`} onClick={() => setReloadTick(t => t + 1)}>
                Tentar novamente
              </button>
              <Link href="/admin/estudio" className={styles.button}>
                Voltar para Meus posts
              </Link>
            </div>
          </div>
        </div>
      </AdminShell>
    );
  }

  if (!post) {
    return (
      <AdminShell crumbs={[]} immersive>
        <div style={{ display: "grid", placeItems: "center", height: "100dvh", background: "var(--bg)" }}>
          <Skeleton kind="text" label="Abrindo seu post…" />
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell crumbs={[]} immersive>
      <CropProvider>
        <MediaProvider folder="estudio" slug={post.id} source="social">
          <StudioInner
            post={post}
            setPost={setPost}
            savedRevision={savedRevision}
            setSavedRevision={setSavedRevision}
            theme={theme}
          />
        </MediaProvider>
      </CropProvider>
    </AdminShell>
  );
}
