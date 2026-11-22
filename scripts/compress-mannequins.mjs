#!/usr/bin/env node
/**
 * Comprime os modelos 3D do provador (public/manequins/*.glb) com EXT_meshopt_compression.
 *
 * - SEM quantização: posições, normais e morph targets continuam em float32 com os mesmos valores,
 *   porque o provador lê as coordenadas brutas para medir o corpo e vestir a roupa.
 * - Os metadados (extras com articulações e calibração em cm) são preservados.
 * - O navegador decodifica com o MeshoptDecoder do three.js (WebAssembly, ~20 KB).
 *
 * Também converte as texturas PNG geradas para WebP (o provador usa só o relevo da malha).
 *
 * Uso:  npm run compress-mannequins   (rode depois de `node scripts/build-mannequins.mjs`)
 */
import { readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const DIR = path.join(process.cwd(), "public", "manequins");

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });

const files = (await readdir(DIR)).filter((f) => f.endsWith(".glb"));
for (const file of files) {
  const full = path.join(DIR, file);
  const before = (await stat(full)).size;
  const doc = await io.read(full);

  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    // QUANTIZE = codificação de vértices sem filtros com perda (os floats saem idênticos)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });

  await io.write(full, doc);
  const after = (await stat(full)).size;
  console.log(`${file}: ${(before / 1024).toFixed(0)} KB -> ${(after / 1024).toFixed(0)} KB`);
}

// Texturas: relevo em WebP; o mapa de cor (tecido) não é usado em tempo de execução
const sharp = (await import("sharp")).default;
for (const file of (await readdir(DIR)).filter((f) => f.endsWith(".png"))) {
  const full = path.join(DIR, file);
  if (file.includes("relevo")) {
    const out = full.replace(/\.png$/, ".webp");
    const info = await sharp(full).webp({ quality: 85, effort: 6 }).toFile(out);
    console.log(`${file} -> ${path.basename(out)} (${(info.size / 1024).toFixed(0)} KB)`);
  }
  await rm(full);
}
