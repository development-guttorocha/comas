/**
 * Experimental, one-way izibizi Reel -> editable Concat title timeline.
 *
 * This is an independent adapter to the public Concat MCP interface.
 * It does not contain or relicense Concat's AGPL source.
 */
import { beatTime, type ReelTrack } from "./tracks";
import type { ReelDoc, ReelScene, ReelAspect } from "./types";

export type ConcatScenePlan = {
  id: string;
  kind: ReelScene["kind"];
  start: number;
  duration: number;
  title: string | null;
  imageSrc: string | null;
};

export type ConcatTransferPlan = {
  title: string;
  aspect: ReelAspect;
  video: { width: number; height: number; rateNum: 30; rateDen: 1; canvas: "#111111" };
  scenes: ConcatScenePlan[];
  audioSrc: string | null;
  warnings: string[];
};

const plain = (s: unknown): string => (typeof s === "string" ? s.replace(/\*/g, "").trim() : "");
const arr = (a: unknown): string[] =>
  Array.isArray(a) ? a.map(plain).filter(Boolean) : [];

function label(scene: ReelScene): string | null {
  let parts: string[] = [];
  switch (scene.kind) {
    case "title":
    case "end":
      parts = [scene.kind === "title" ? scene.eyebrow ?? "" : "", ...arr(scene.lines)];
      break;
    case "image":
      parts = [scene.eyebrow ?? "", ...arr(scene.lines), scene.body ?? ""];
      break;
    case "list":
      parts = [scene.heading, ...arr(scene.items)];
      break;
    case "flow":
      parts = [scene.heading, ...scene.nodes.map(n => n.title)];
      break;
    case "number":
      parts = [scene.prefix ?? "", String(scene.value), scene.suffix ?? "", scene.label];
      break;
    case "cards":
      parts = [scene.heading, ...scene.cards.map(c => c.title)];
      break;
    case "screens":
      parts = [scene.title ?? ""];
      break;
    case "compare":
      parts = [scene.before.label, "→", scene.after.label];
      break;
    case "metrics":
      parts = [scene.value, scene.label];
      break;
    case "quote":
      parts = [scene.quote, scene.author];
      break;
    case "role":
      parts = [scene.heading, ...scene.facts.map(f => f.label + ": " + f.value)];
      break;
    case "delta":
      parts = [scene.label, String(scene.before.value), "→", String(scene.after.value)];
      break;
  }
  const text = parts.map(plain).filter(Boolean).join("\n");
  return text ? text.slice(0, 550) : null;
}

function stillImage(scene: ReelScene): string | null {
  switch (scene.kind) {
    case "title":
    case "list":
      return scene.image ?? null;
    case "image":
      return scene.src;
    case "screens":
      return scene.shots?.find(shot => shot.src)?.src ?? scene.boards?.[0]?.src ?? null;
    case "compare":
      return scene.before.src;
    default:
      return null;
  }
}

/**
 * Preserves scene order and music timing; deliberately records fidelity gaps.
 * No attempt is made to translate GSAP animations into incompatible Concat effects.
 */
export function buildConcatTransferPlan(doc: ReelDoc, track: ReelTrack): ConcatTransferPlan {
  if (!doc.scenes.length || !Number.isFinite(doc.end) || doc.end <= 0) {
    throw new Error("Reel sem cenas válidas.");
  }
  if (!Number.isFinite(track.bpm) || track.bpm <= 0 || !Number.isFinite(track.t0)) {
    throw new Error("Trilha sem tempo de referência válido.");
  }
  if (doc.scenes.some((s, i) => !Number.isFinite(s.at) || s.at < 0 || (i > 0 && s.at < doc.scenes[i - 1]!.at))) {
    throw new Error("As cenas precisam estar em ordem cronológica.");
  }
  if (doc.scenes[doc.scenes.length - 1]!.at >= doc.end) {
    throw new Error("A última cena precisa começar antes do final do Reel.");
  }
  const aspect: ReelAspect = doc.aspect === "16:9" ? "16:9" : "9:16";
  const { width, height } = aspect === "9:16" ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 };
  const scenes = doc.scenes.map((scene, i) => {
    const endBeat = doc.scenes[i + 1]?.at ?? doc.end;
    const duration = Math.max(0, beatTime(track, endBeat) - beatTime(track, scene.at));
    return {
      id: scene.id,
      kind: scene.kind,
      start: Math.max(0, beatTime(track, scene.at)),
      duration,
      title: label(scene),
      imageSrc: stillImage(scene),
    };
  });
  const warnings = [
    "Migração unilateral: o Reel original permanece no izibizi; edições no Concat não voltam automaticamente.",
    "As animações GSAP, templates especiais, câmeras, mockups, ritmo de palavras e transições não têm equivalência 1:1 neste adaptador.",
    "A exportação é um ponto de partida editável em Concat, não uma reprodução fiel de cada cena do izibizi.",
  ];
  if (doc.scenes.some(s => s.kind === "screens" && ((s.shots?.length ?? 0) > 1 || (s.boards?.length ?? 0) > 1))) {
    warnings.push("Cenas com várias telas mantêm apenas a primeira imagem nesta fase.");
  }
  if (doc.scenes.some(s => s.kind === "compare")) {
    warnings.push("Comparações antes/depois precisam de ajuste manual no Concat.");
  }
  if (doc.scenes.some(s => s.enter && s.enter !== "cut")) {
    warnings.push("Transições de entrada devem ser recriadas no editor avançado.");
  }
  return {
    title: doc.title || "Reel izibizi",
    aspect,
    video: { width, height, rateNum: 30, rateDen: 1, canvas: "#111111" },
    scenes,
    audioSrc: track.src || null,
    warnings,
  };
}
