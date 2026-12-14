#!/usr/bin/env node
/**
 * Experimental izibizi Reel -> Concat editable project via external MCP process.
 * Requires an installed, trusted, unmodified Concat binary. No Concat source is bundled.
 *
 * Run: npm run video:concat:import -- --bundle ~/Downloads/izibizi-reel-concat.zip
 *      --out "$HOME/Documents/izibizi - Concat" --concat-bin /path/to/Concat.app/Contents/MacOS/concat
 * Or import local project data with --reel path/to/reel.json --root path/to/package.
 */
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { existsSync, readFileSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { randomUUID } from "node:crypto";
import JSZip from "jszip";
import { homedir } from "node:os";
import { basename, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { buildConcatTransferPlan } from "../../lib/reel/concatBridge.ts";

function argsOf(argv) {
  const parsed = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (key === "--dry-run") { parsed.dryRun = true; continue; }
    if (!["--reel", "--bundle", "--out", "--concat-bin", "--root", "--name"].includes(key)) {
      throw new Error(`Argumento desconhecido: ${key}`);
    }
    if (!argv[i + 1] || argv[i + 1].startsWith("--")) throw new Error(`Falta valor para ${key}`);
    parsed[key.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = argv[++i];
  }
  if (!parsed.reel && !parsed.bundle) throw new Error("Informe --reel arquivo.json ou --bundle pacote.zip");
  if (parsed.reel && parsed.bundle) throw new Error("Use --reel ou --bundle, não os dois.");
  return parsed;
}

function safeName(name) {
  const normalized = name.normalize("NFKC").replace(/[\\/:*?"<>|\x00-\x1f]/g, " ").trim().slice(0, 75);
  return normalized || "Reel";
}

function safeAsset(root, src) {
  if (typeof src !== "string" || !src.startsWith("/") || src.startsWith("//")) return null;
  // URLs with query/hash or traversal must never be read as local files.
  if (src.includes("?") || src.includes("#") || src.split("/").includes("..")) return null;
  const path = resolve(root, "public", src.slice(1));
  const rel = relative(resolve(root, "public"), path);
  if (!rel || rel.startsWith(".." + sep) || rel === ".." || isAbsolute(rel) || !existsSync(path)) return null;
  return path;
}

class ConcatMcp {
  constructor(bin) {
    this.proc = spawn(bin, ["--mcp", "headless"], { stdio: ["pipe", "pipe", "pipe"] });
    this.id = 0;
    this.pending = new Map();
    this.stderr = "";
    this.proc.stderr.setEncoding("utf8");
    this.proc.stderr.on("data", c => { this.stderr = (this.stderr + c).slice(-2400); });
    const reader = createInterface({ input: this.proc.stdout });
    reader.on("line", line => {
      let msg;
      try { msg = JSON.parse(line); } catch { return; }
      const pending = this.pending.get(msg.id);
      if (pending) {
        this.pending.delete(msg.id);
        clearTimeout(pending.timer);
        if (msg.error) pending.reject(new Error(JSON.stringify(msg.error)));
        else pending.resolve(msg.result);
      }
    });
    this.proc.once("exit", (code, signal) => {
      const msg = `O motor Concat encerrou (status ${code ?? signal}).`;
      for (const p of this.pending.values()) { clearTimeout(p.timer); p.reject(new Error(msg)); }
      this.pending.clear();
    });
    this.proc.once("error", err => {
      for (const p of this.pending.values()) { clearTimeout(p.timer); p.reject(err); }
      this.pending.clear();
    });
  }
  rpc(method, params = {}, timeoutMs = 45000) {
    if (this.proc.exitCode !== null || !this.proc.stdin.writable) {
      return Promise.reject(new Error("Concat não está disponível neste computador."));
    }
    const id = ++this.id;
    return new Promise((res, rej) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        rej(new Error(`O Concat não respondeu ao método ${method}.`));
      }, timeoutMs);
      this.pending.set(id, { resolve: res, reject: rej, timer });
      this.proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    });
  }
  async start() {
    const result = await this.rpc("initialize", {
      protocolVersion: "2025-06-18", capabilities: {},
      clientInfo: { name: "comas-concat-bridge", version: "0.1.0" },
    });
    if (!result?.serverInfo?.name) throw new Error("Resposta inválida da API do Concat.");
    this.proc.stdin.write(JSON.stringify({
      jsonrpc: "2.0", method: "notifications/initialized", params: {},
    }) + "\n");
    const v = await this.call("concat_version", {});
    if (typeof v?.concat !== "string") throw new Error("Motor sem versão compatível.");
    return v;
  }
  async call(name, args) {
    const result = await this.rpc("tools/call", { name, arguments: args });
    const texts = result?.content?.filter(c => c.type === "text").map(c => c.text) ?? [];
    const str = texts.join("\n");
    if (result?.isError) throw new Error(`Concat ${name}: ${str.slice(0, 1000)}`);
    try { return JSON.parse(str); } catch { return str; }
  }
  stop() {
    this.proc.stdin.end();
    this.proc.kill("SIGTERM");
  }
}

const BUNDLE_MEDIA_NAME = /^public\/media\/[0-9]{3}\.(png|jpg|jpeg|webp|gif|mp3|m4a|wav|mp4|webm|mov)$/;
const BUNDLE_KNOWN = new Set([
  "reel.json", "manifest.json", "concat-plan.json", "content/reel-tracks.json", "COMO-IMPORTAR.txt",
]);

/**
 * Extract only data files produced by the izibizi bundle builder.
 * This directory must remain available: Concat stores paths to its media files.
 */
async function prepareBundle(parsed) {
  if (!parsed.bundle) return parsed;
  if (parsed.dryRun) throw new Error("Para inspecionar sem criar arquivos, use --reel arquivo.json --dry-run.");
  const input = resolve(parsed.bundle);
  if (!existsSync(input) || !input.toLowerCase().endsWith(".zip")) throw new Error("Pacote .zip não encontrado.");
  const archive = readFileSync(input);
  if (archive.byteLength > 145 * 1024 * 1024) throw new Error("Pacote comprimido excede 145 MB.");
  const zip = await JSZip.loadAsync(archive);
  const paths = Object.keys(zip.files).filter(name => !zip.files[name].dir);
  if (paths.length > 135 || !paths.includes("reel.json") || !paths.includes("content/reel-tracks.json") || !paths.includes("manifest.json")) {
    throw new Error("Este ZIP não é um pacote izibizi válido.");
  }
  if (paths.some(name => !BUNDLE_KNOWN.has(name) && !BUNDLE_MEDIA_NAME.test(name))) {
    throw new Error("O pacote contém um caminho de arquivo não permitido.");
  }
  const manifest = JSON.parse(await zip.file("manifest.json").async("string"));
  if (manifest.format !== "comas-concat-bundle" || manifest.version !== 1) {
    throw new Error("Formato do pacote não suportado.");
  }
  const out = resolve(parsed.out || join(homedir(), "Documents", "izibizi - Concat"));
  const packageName = safeName(basename(input, extname(input)));
  const root = join(out, ".comas-bundles", packageName + "-" + randomUUID().slice(0, 10));
  mkdirSync(root, { recursive: true });
  let total = 0;
  try {
    for (const name of paths) {
      const data = await zip.file(name).async("uint8array");
      if (data.byteLength > 32 * 1024 * 1024) throw new Error("Uma mídia do pacote excede 32 MB.");
      total += data.byteLength;
      if (total > 130 * 1024 * 1024) throw new Error("O pacote descompactado excede 130 MB.");
      const file = join(root, name);
      mkdirSync(resolve(file, ".."), { recursive: true });
      writeFileSync(file, data);
    }
  } catch (cause) {
    rmSync(root, { recursive: true, force: true });
    throw cause;
  }
  console.log("Pacote importado para:", root);
  if (Array.isArray(manifest.missing) && manifest.missing.length) {
    console.warn("ATENÇÃO: pacote parcial, mídias ausentes:", manifest.missing.length);
  }
  return { ...parsed, root, reel: join(root, "reel.json") };
}

function loadPlan(parsed) {
  const root = resolve(parsed.root || process.cwd());
  const reelPath = resolve(parsed.reel);
  if (!existsSync(reelPath)) throw new Error("Reel não encontrado: " + reelPath);
  const raw = JSON.parse(readFileSync(reelPath, "utf8"));
  const tracks = JSON.parse(readFileSync(join(root, "content", "reel-tracks.json"), "utf8"));
  if (!Array.isArray(tracks)) throw new Error("Biblioteca de trilhas inválida.");
  const track = tracks.find(t => t.id === raw.track);
  if (!track) throw new Error("Trilha do Reel não encontrada: " + raw.track);
  return { root, plan: buildConcatTransferPlan(raw, track) };
}

async function execute({ root, plan }, parsed) {
  const outputDir = resolve(parsed.out || join(homedir(), "Documents", "izibizi - Concat"));
  mkdirSync(outputDir, { recursive: true });
  const projectName = safeName(parsed.name || "izibizi - " + plan.title);
  const target = join(outputDir, projectName);
  if (existsSync(target)) throw new Error("Projeto já existe. Escolha outro --name para não sobrescrever nada: " + target);
  const binary = parsed.concatBin || process.env.CONCAT_BIN;
  if (!binary || !existsSync(binary)) {
    throw new Error("Configure --concat-bin com o executável oficial do Concat. Nenhuma instalação é feita automaticamente.");
  }
  const client = new ConcatMcp(binary);
  try {
    const version = await client.start();
    console.log("Concat:", version.concat);
    const created = await client.call("project_create", { location: outputDir, name: projectName, video: plan.video });
    const audioTrack = created?.timeline?.tracks?.[0]?.id;
    const pictureTrack = created?.timeline?.tracks?.[1]?.id;
    if (!audioTrack || !pictureTrack) throw new Error("Concat não retornou trilhas suficientes.");
    const report = {
      project: target, version: version.concat,
      titles: 0, images: 0, audio: false, skippedAssets: [], warnings: [...plan.warnings],
    };
    // The Concat order is bottom-first. Audio is placed on lane 0, stills on
    // lane 1, titles on higher lanes using Concat's own automatic placement.
    if (plan.audioSrc) {
      const song = safeAsset(root, plan.audioSrc);
      if (!song) {
        report.skippedAssets.push(plan.audioSrc);
      } else {
        const result = await client.call("media_import", { path: target, file: song });
        const id = result?.createdId || result?.media?.find(m => m.path === song)?.id;
        if (!id) throw new Error("Não foi possível importar a trilha de áudio.");
        const clip = await client.call("clip_add", { path: target, mediaId: id, trackId: audioTrack, start: 0 });
        const clipId = clip?.createdId;
        const length = clip?.timeline?.clips?.find(c => c.id === clipId)?.duration;
        const end = Math.max(...plan.scenes.map(s => s.start + s.duration));
        if (clipId && typeof length === "number" && length > end + .04) {
          await client.call("clip_trim", { path: target, clipId, edge: "end", delta: end - length });
        }
        report.audio = true;
      }
    }
    for (const scene of plan.scenes) {
      if (scene.duration <= 0) continue;
      if (scene.imageSrc) {
        const file = safeAsset(root, scene.imageSrc);
        if (!file) {
          report.skippedAssets.push(scene.imageSrc);
        } else {
          const result = await client.call("media_import", { path: target, file });
          const mediaId = result?.createdId || result?.media?.find(m => m.path === file)?.id;
          if (!mediaId) throw new Error(`Imagem sem mediaId: ${scene.imageSrc}`);
          const added = await client.call("clip_add", { path: target, mediaId, trackId: pictureTrack, start: scene.start });
          const clipId = added?.createdId;
          const originalDuration = added?.timeline?.clips?.find(c => c.id === clipId)?.duration;
          if (clipId && typeof originalDuration === "number" && Math.abs(originalDuration - scene.duration) > .04) {
            await client.call("clip_trim", { path: target, clipId, edge: "end", delta: scene.duration - originalDuration });
          }
          report.images++;
        }
      }
      if (scene.title) {
        await client.call("title_add", {
          path: target, start: scene.start, duration: scene.duration,
          style: {
            content: scene.title,
            fontFamily: "DM Sans", fontSize: plan.aspect === "9:16" ? 0.05 : 0.072,
            fontWeight: 700, color: "#ffffff", align: "center",
          },
        });
        report.titles++;
      }
    }
    if (plan.audioSrc && !report.audio) report.warnings.push("Não foi possível encontrar a trilha de áudio localmente.");
    if (report.skippedAssets.length) report.warnings.push("Algumas imagens não estão disponíveis localmente no diretório public/.");
    await client.call("project_save", { path: target });
    return report;
  } finally {
    client.stop();
  }
}

async function main() {
  const parsed = await prepareBundle(argsOf(process.argv.slice(2)));
  const input = loadPlan(parsed);
  if (parsed.dryRun) {
    console.log(JSON.stringify(input.plan, null, 2));
    return;
  }
  const report = await execute(input, parsed);
  console.log(JSON.stringify(report, null, 2));
}

main().catch(error => { console.error("Erro ao transferir Reel:", error instanceof Error ? error.message : String(error)); process.exitCode = 1; });
