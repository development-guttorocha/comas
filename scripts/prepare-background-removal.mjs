// Provisions versioned, same-origin assets. This command never reads photos or credentials.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile, rename } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const runtimeVersion = "1.31.1";
const modelUrl = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx";
const modelSha256 = "309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8";
const target = fileURLToPath(new URL("../public/background-removal/assets-v1/", import.meta.url));
const temp = await mkdtemp(path.join(tmpdir(), "comas-background-"));
const staging = target.slice(0, -1) + "-prepare";

try {
  // npm verifies the pinned package tarball against its registry integrity metadata.
  const [{ filename }] = JSON.parse(execFileSync("npm", [
    "pack", `onnxruntime-web@${runtimeVersion}`, "--ignore-scripts", "--json", "--pack-destination", temp,
    "--registry", "https://registry.npmjs.org/", "--fetch-retries", "0",
    "--userconfig", "/dev/null", "--globalconfig", "/dev/null", "--cache", path.join(temp, "npm-cache"),
  ], { encoding: "utf8", timeout: 90_000, stdio: ["ignore", "pipe", "pipe"] }));
  const archive = path.join(temp, filename);
  const unpack = (file) => execFileSync("tar", ["-xOzf", archive, `package/${file}`], { maxBuffer: 32 * 1024 * 1024 });
  const model = await fetch(modelUrl, { signal: AbortSignal.timeout(60_000) });
  if (!model.ok) throw new Error(`Download dos pesos falhou (HTTP ${model.status}).`);
  const weights = Buffer.from(await model.arrayBuffer());
  if (createHash("sha256").update(weights).digest("hex") !== modelSha256) throw new Error("O SHA-256 do modelo não confere.");
  const apacheLicense = await fetch("https://www.apache.org/licenses/LICENSE-2.0.txt", { signal: AbortSignal.timeout(30_000) });
  if (!apacheLicense.ok) throw new Error("Não foi possível baixar a licença Apache-2.0.");
  const mitLicense = await fetch("https://raw.githubusercontent.com/spdx/license-list-data/main/text/MIT.txt", { signal: AbortSignal.timeout(30_000) });
  if (!mitLicense.ok) throw new Error("Não foi possível baixar a licença MIT.");

  await mkdir(staging, { recursive: true });
  for (const name of ["ort.wasm.min.mjs", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"]) {
    await writeFile(path.join(staging, name), unpack(`dist/${name}`));
  }
  await writeFile(path.join(staging, "LICENSE-ONNX.txt"), "ONNX Runtime Web\nCopyright (c) Microsoft Corporation\n\n" + await mitLicense.text());
  await writeFile(path.join(staging, "LICENSE-U2NET.txt"), await apacheLicense.text());
  await writeFile(path.join(staging, "NOTICE.txt"), "U²-Net-P by Xuebin Qin et al.\nhttps://github.com/xuebinqin/U-2-Net\nONNX conversion distributed by rembg (MIT): https://github.com/danielgatis/rembg\n");
  await writeFile(path.join(staging, "u2netp.onnx"), weights);
  await rm(target, { recursive: true, force: true });
  await rename(staging, target);
  console.log("Motor de recorte local preparado em public/background-removal/assets-v1.");
} catch (error) {
  const stderr = error?.stderr;
  const details = (typeof stderr === "string" ? stderr : Buffer.isBuffer(stderr) ? stderr.toString("utf8") : "")?.trim() ||
    (error instanceof Error ? error.message : String(error));
  console.error(`Falha ao preparar o motor de recorte: ${details}`);
  process.exitCode = 1;
} finally {
  await rm(temp, { recursive: true, force: true });
  await rm(staging, { recursive: true, force: true });
}
