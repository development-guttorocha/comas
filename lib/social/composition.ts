import { horizonOf, shiftElement } from "./perspective";
import { relinkTraces } from "./pathPoints";
import { CANVAS_SIZE, uid, type CanvasElement } from "./canvas";
import { multiSelectable } from "./multiSelection";
import type { StudioAspect } from "./studioTypes";

/**
 * Composição no Estúdio: duplicar, copiar/colar, mover com setas, travar, agrupar,
 * alinhar e distribuir. Funções puras sobre a lista de elementos de uma página.
 */

type Box = { x: number; y: number; w: number; h: number };
type IdFactory = (prefix: string) => string;

/** Pode ser movido/escalado: escolhível e não travado. */
export function movable(el: CanvasElement) {
  return multiSelectable(el) && !el.locked;
}

export function boxOf(elements: readonly Box[]): Box | null {
  if (!elements.length) return null;
  const left = Math.min(...elements.map(el => el.x));
  const top = Math.min(...elements.map(el => el.y));
  const right = Math.max(...elements.map(el => el.x + el.w));
  const bottom = Math.max(...elements.map(el => el.y + el.h));
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** Acrescenta à seleção todos os membros dos grupos tocados. */
export function expandGroupSelection(all: readonly CanvasElement[], ids: readonly string[]): string[] {
  const chosen = new Set(ids);
  const groups = new Set(all.filter(el => chosen.has(el.id) && el.groupId).map(el => el.groupId!));
  if (!groups.size) return [...ids];
  const out = [...ids];
  for (const el of all) if (el.groupId && groups.has(el.groupId) && !chosen.has(el.id)) out.push(el.id);
  return out;
}

/** Clica num elemento: devolve a seleção nova (grupo inteiro quando o elemento é de um grupo). */
export function toggleInSelection(all: readonly CanvasElement[], current: readonly string[], id: string): string[] {
  const members = expandGroupSelection(all, [id]);
  if (current.includes(id)) return current.filter(x => !members.includes(x));
  return [...current, ...members.filter(x => !current.includes(x))];
}

/** Cópias com ids novos; grupos copiados inteiros ganham um grupo novo; cópias nunca vêm travadas. */
export function cloneElements(
  source: readonly CanvasElement[], offset: number, aspect: StudioAspect, makeId: IdFactory = uid,
): CanvasElement[] {
  const { width, height } = CANVAS_SIZE[aspect];
  const groupMap = new Map<string, string>();
  const groupCount = new Map<string, number>();
  for (const el of source) if (el.groupId) groupCount.set(el.groupId, (groupCount.get(el.groupId) ?? 0) + 1);
  return relinkTraces(source, source.map(el => {
    const copy = structuredClone(el) as CanvasElement & { part?: number };
    copy.id = makeId("el");
    // Papéis de conteúdo alimentam o roteiro; a cópia é sempre livre.
    if (copy.role !== "decor") copy.role = "free";
    delete copy.part;
    delete copy.locked;
    if (el.groupId) {
      if ((groupCount.get(el.groupId) ?? 0) > 1) {
        if (!groupMap.has(el.groupId)) groupMap.set(el.groupId, makeId("grp"));
        copy.groupId = groupMap.get(el.groupId)!;
      } else {
        delete copy.groupId;
      }
    }
    copy.x = Math.round(Math.min(Math.max(el.x + offset, 0), Math.max(0, width - el.w)));
    copy.y = Math.round(Math.min(Math.max(el.y + offset, 0), Math.max(0, height - el.h)));
    return copy;
  }));
}

/** Duplica a seleção logo acima do elemento selecionado mais à frente. */
export function duplicateSelectedElements(
  all: CanvasElement[], ids: readonly string[], aspect: StudioAspect, offset = 24, makeId: IdFactory = uid,
): { elements: CanvasElement[]; newIds: string[] } {
  const chosen = new Set(expandGroupSelection(all, ids));
  const source = all.filter(el => chosen.has(el.id) && multiSelectable(el));
  if (!source.length) return { elements: all, newIds: [] };
  const clones = cloneElements(source, offset, aspect, makeId);
  const lastIdx = Math.max(...source.map(el => all.indexOf(el)));
  const elements = [...all.slice(0, lastIdx + 1), ...clones, ...all.slice(lastIdx + 1)];
  return { elements, newIds: clones.map(el => el.id) };
}

/** Cola elementos copiados (de qualquer página) no topo, deslocados. */
export function pasteElements(
  all: CanvasElement[], clipboard: readonly CanvasElement[], aspect: StudioAspect, offset: number, makeId: IdFactory = uid,
): { elements: CanvasElement[]; newIds: string[] } {
  if (!clipboard.length) return { elements: all, newIds: [] };
  const clones = cloneElements(clipboard, offset, aspect, makeId);
  return { elements: [...all, ...clones], newIds: clones.map(el => el.id) };
}

/** Move a seleção (1 ou mais) como bloco, sem sair da página. Travados ficam onde estão. */
export function nudgeSelectedElements(
  all: CanvasElement[], ids: readonly string[], dx: number, dy: number, aspect: StudioAspect,
): CanvasElement[] {
  const chosen = new Set(ids);
  const targets = all.filter(el => chosen.has(el.id) && movable(el));
  const bounds = boxOf(targets);
  if (!bounds || !Number.isFinite(dx) || !Number.isFinite(dy)) return all;
  const { width, height } = CANVAS_SIZE[aspect];
  const mx = Math.round(Math.min(Math.max(dx, -bounds.x), Math.max(-bounds.x, width - bounds.x - bounds.w)));
  const my = Math.round(Math.min(Math.max(dy, -bounds.y), Math.max(-bounds.y, height - bounds.y - bounds.h)));
  if (!mx && !my) return all;
  const crowd = targets.every(el => horizonOf(el) !== undefined);
  return all.map(el => chosen.has(el.id) && movable(el) ? shiftElement(el, mx, my, crowd) : el);
}

/** Trava todos; se todos já estão travados, destrava. */
export function toggleLockElements(all: CanvasElement[], ids: readonly string[]): CanvasElement[] {
  const chosen = new Set(ids);
  const targets = all.filter(el => chosen.has(el.id) && multiSelectable(el));
  if (!targets.length) return all;
  const unlock = targets.every(el => el.locked);
  return all.map(el => {
    if (!chosen.has(el.id) || !multiSelectable(el)) return el;
    if (unlock) {
      const { locked: _locked, ...rest } = el;
      return rest as CanvasElement;
    }
    return { ...el, locked: true };
  });
}

export function groupElements(
  all: CanvasElement[], ids: readonly string[], makeId: IdFactory = uid,
): CanvasElement[] {
  const chosen = new Set(expandGroupSelection(all, ids));
  const targets = all.filter(el => chosen.has(el.id) && multiSelectable(el));
  if (targets.length < 2) return all;
  const groupId = makeId("grp");
  return all.map(el => chosen.has(el.id) && multiSelectable(el) ? { ...el, groupId } : el);
}

export function ungroupElements(all: CanvasElement[], ids: readonly string[]): CanvasElement[] {
  const chosen = new Set(ids);
  const groups = new Set(all.filter(el => chosen.has(el.id) && el.groupId).map(el => el.groupId!));
  if (!groups.size) return all;
  return all.map(el => {
    if (!el.groupId || !groups.has(el.groupId)) return el;
    const { groupId: _groupId, ...rest } = el;
    return rest as CanvasElement;
  });
}

/** Seleção inclui pelo menos um grupo inteiro? */
export function selectionHasGroup(all: readonly CanvasElement[], ids: readonly string[]) {
  const chosen = new Set(ids);
  return all.some(el => chosen.has(el.id) && el.groupId);
}

type Unit = { ids: string[]; box: Box };

/** Grupos contam como uma peça só ao alinhar e distribuir. */
function unitsOf(all: readonly CanvasElement[], ids: readonly string[]): Unit[] {
  const chosen = new Set(ids);
  const byKey = new Map<string, CanvasElement[]>();
  for (const el of all) {
    if (!chosen.has(el.id) || !movable(el)) continue;
    const key = el.groupId ? `g:${el.groupId}` : `e:${el.id}`;
    byKey.set(key, [...(byKey.get(key) ?? []), el]);
  }
  return [...byKey.values()].map(els => ({ ids: els.map(el => el.id), box: boxOf(els)! }));
}

function shiftUnits(all: CanvasElement[], moves: Map<string, { dx: number; dy: number }>): CanvasElement[] {
  if (![...moves.values()].some(m => m.dx || m.dy)) return all;
  return all.map(el => {
    const m = moves.get(el.id);
    return m && (m.dx || m.dy) ? { ...el, x: el.x + m.dx, y: el.y + m.dy } : el;
  });
}

export type AlignMode = "left" | "center" | "right" | "top" | "middle" | "bottom";

/**
 * Alinha a seleção. Uma peça só (um elemento ou um grupo) alinha com a página;
 * várias peças alinham entre si, pela caixa que as envolve.
 */
export function alignSelectedElements(
  all: CanvasElement[], ids: readonly string[], mode: AlignMode, aspect: StudioAspect,
): CanvasElement[] {
  const units = unitsOf(all, ids);
  if (!units.length) return all;
  const { width, height } = CANVAS_SIZE[aspect];
  const ref: Box = units.length === 1 ? { x: 0, y: 0, w: width, h: height } : boxOf(units.map(u => u.box))!;
  const moves = new Map<string, { dx: number; dy: number }>();
  for (const unit of units) {
    const b = unit.box;
    let dx = 0;
    let dy = 0;
    if (mode === "left") dx = ref.x - b.x;
    if (mode === "center") dx = ref.x + ref.w / 2 - (b.x + b.w / 2);
    if (mode === "right") dx = ref.x + ref.w - (b.x + b.w);
    if (mode === "top") dy = ref.y - b.y;
    if (mode === "middle") dy = ref.y + ref.h / 2 - (b.y + b.h / 2);
    if (mode === "bottom") dy = ref.y + ref.h - (b.y + b.h);
    for (const id of unit.ids) moves.set(id, { dx: Math.round(dx), dy: Math.round(dy) });
  }
  return shiftUnits(all, moves);
}

/** Espaços iguais entre 3 ou mais peças; as das pontas ficam no lugar. */
export function distributeSelectedElements(
  all: CanvasElement[], ids: readonly string[], axis: "horizontal" | "vertical",
): CanvasElement[] {
  const units = unitsOf(all, ids);
  if (units.length < 3) return all;
  const pos = axis === "horizontal" ? "x" : "y";
  const size = axis === "horizontal" ? "w" : "h";
  const sorted = [...units].sort((a, b) => (a.box[pos] + a.box[size] / 2) - (b.box[pos] + b.box[size] / 2));
  const start = Math.min(...sorted.map(u => u.box[pos]));
  const end = Math.max(...sorted.map(u => u.box[pos] + u.box[size]));
  const total = sorted.reduce((sum, u) => sum + u.box[size], 0);
  const gap = (end - start - total) / (sorted.length - 1);
  const moves = new Map<string, { dx: number; dy: number }>();
  let cursor = start;
  for (const unit of sorted) {
    const delta = Math.round(cursor - unit.box[pos]);
    for (const id of unit.ids) moves.set(id, axis === "horizontal" ? { dx: delta, dy: 0 } : { dx: 0, dy: delta });
    cursor += unit.box[size] + gap;
  }
  return shiftUnits(all, moves);
}

/**
 * Desfazer agrupado: mudanças seguidas com a mesma chave viram um passo só
 * enquanto o dedo/mouse segue pressionado no mesmo gesto ou se chegam em menos de `windowMs`.
 */
export type HistoryMark = { key: string; at: number; gesture: number };

export function shouldCoalesce(
  last: HistoryMark | null, key: string | undefined, now: number, gesture: number, pointerHeld: boolean, windowMs = 500,
): boolean {
  if (!key || !last || last.key !== key) return false;
  if (pointerHeld && last.gesture === gesture) return true;
  return now - last.at < windowMs;
}

export const HISTORY_LIMIT = 60;
