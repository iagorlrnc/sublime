#!/usr/bin/env node
/**
 * Gera os modelos 3D realistas (.glb) do Manequim Virtual (Masculino e Feminino)
 * a partir dos assets oficiais CC0 1.0 Universal do projeto MakeHuman Community.
 *
 * Saída:
 *   public/manequins/manequim-masculino.glb
 *   public/manequins/manequim-feminino.glb
 *   public/manequins/camiseta-basica-masculino.glb / camiseta-basica-feminino.glb
 *     (camiseta "T-shirt basic" CC0 do pacote Shirts 01 da MakeHuman, presa à malha via .mhclo)
 *
 * Cada .glb contém:
 *   - Malha humana esculpida (MakeHuman base mesh CC0) com 10 morph targets anatômicos
 *   - Shorts de estúdio (StudioShorts) com os mesmos 10 morph targets
 *   - Metadados glTF extras: coordenadas exatas das articulações + deltas dos morphs + calibração em cm
 */

import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const RAW_BASE = "https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/";
const OUT_DIR = join(process.cwd(), "public", "manequins");

async function fetchText(relPath) {
  const url = RAW_BASE + relPath;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Falha ao baixar ${url}: HTTP ${res.status}`);
  return res.text();
}

function parseTarget(text) {
  const entries = [];
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const p = t.split(/\s+/);
    if (p.length >= 4) entries.push([parseInt(p[0], 10), parseFloat(p[1]), parseFloat(p[2]), parseFloat(p[3])]);
  }
  return entries;
}

function parseObj(text) {
  const verts = [];
  const uvs = [];
  const groupFaces = new Map();
  let currentGroup = "default";

  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("v ")) {
      const p = line.trim().split(/\s+/);
      verts.push([parseFloat(p[1]), parseFloat(p[2]), parseFloat(p[3])]);
    } else if (line.startsWith("vt ")) {
      const p = line.trim().split(/\s+/);
      uvs.push([parseFloat(p[1]), parseFloat(p[2])]);
    } else if (line.startsWith("g ")) {
      currentGroup = line.slice(2).trim();
      if (!groupFaces.has(currentGroup)) groupFaces.set(currentGroup, []);
    } else if (line.startsWith("f ")) {
      const tokens = line.trim().split(/\s+/).slice(1);
      const face = tokens.map((tok) => {
        const [vi, ti] = tok.split("/");
        return { v: parseInt(vi, 10) - 1, vt: ti ? parseInt(ti, 10) - 1 : -1 };
      });
      if (!groupFaces.has(currentGroup)) groupFaces.set(currentGroup, []);
      groupFaces.get(currentGroup).push(face);
    }
  }
  return { verts, uvs, groupFaces };
}

function applyTargets(baseVerts, weightedTargets) {
  const out = baseVerts.map((v) => [v[0], v[1], v[2]]);
  for (const [entries, weight] of weightedTargets) {
    for (const [idx, dx, dy, dz] of entries) {
      if (idx >= 0 && idx < out.length) {
        out[idx][0] += dx * weight;
        out[idx][1] += dy * weight;
        out[idx][2] += dz * weight;
      }
    }
  }
  return out;
}

function combineDeltas(vertCount, weightedTargets, scale) {
  const deltas = new Float32Array(vertCount * 3);
  for (const [entries, weight] of weightedTargets) {
    for (const [idx, dx, dy, dz] of entries) {
      if (idx >= 0 && idx < vertCount) {
        deltas[idx * 3] += dx * weight * scale;
        deltas[idx * 3 + 1] += dy * weight * scale;
        deltas[idx * 3 + 2] += dz * weight * scale;
      }
    }
  }
  return deltas;
}

function computeJointCenter(verts, groupFaces, groupName) {
  const faces = groupFaces.get(groupName) || [];
  const used = new Set();
  for (const f of faces) for (const c of f) used.add(c.v);
  if (!used.size) return [0, 0, 0];
  let sx = 0, sy = 0, sz = 0;
  for (const i of used) {
    sx += verts[i][0];
    sy += verts[i][1];
    sz += verts[i][2];
  }
  const n = used.size;
  return [sx / n, sy / n, sz / n];
}

function computeJointDelta(deltas, groupFaces, groupName) {
  const faces = groupFaces.get(groupName) || [];
  const used = new Set();
  for (const f of faces) for (const c of f) used.add(c.v);
  if (!used.size) return [0, 0, 0];
  let sx = 0, sy = 0, sz = 0;
  for (const i of used) {
    sx += deltas[i * 3];
    sy += deltas[i * 3 + 1];
    sz += deltas[i * 3 + 2];
  }
  const n = used.size;
  return [+(sx / n).toFixed(5), +(sy / n).toFixed(5), +(sz / n).toFixed(5)];
}

function distToSegment3D(px, py, pz, a, b) {
  const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
  const apx = px - a[0], apy = py - a[1], apz = pz - a[2];
  const lenSq = abx * abx + aby * aby + abz * abz || 1;
  const t = Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / lenSq));
  const cx = a[0] + abx * t, cy = a[1] + aby * t, cz = a[2] + abz * t;
  return Math.hypot(px - cx, py - cy, pz - cz);
}

/** Mede o contorno aproximado (em cm) de uma fatia horizontal da malha do tronco (excluindo braços/mãos). */
function measureSliceCircCm(positions, yCenter, bandHalf, joints) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  const lTip = [
    joints.lHand[0] + (joints.lHand[0] - joints.lElbow[0]) * 0.7,
    joints.lHand[1] + (joints.lHand[1] - joints.lElbow[1]) * 0.7,
    joints.lHand[2] + (joints.lHand[2] - joints.lElbow[2]) * 0.7,
  ];
  const rTip = [-lTip[0], lTip[1], lTip[2]];

  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i];
    const y = positions[i + 1];
    const z = positions[i + 2];
    if (Math.abs(y - yCenter) > bandHalf) continue;
    if (Math.abs(x) > 0.245) continue;
    const dLArm = Math.min(
      distToSegment3D(x, y, z, joints.lShoulder, joints.lElbow),
      distToSegment3D(x, y, z, joints.lElbow, lTip),
    );
    const dRArm = Math.min(
      distToSegment3D(x, y, z, joints.rShoulder, joints.rElbow),
      distToSegment3D(x, y, z, joints.rElbow, rTip),
    );
    if (Math.min(dLArm, dRArm) < 0.09 && Math.abs(x) > 0.13) continue;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  if (!Number.isFinite(minX)) return 80;
  const a = (maxX - minX) / 2;
  const b = (maxZ - minZ) / 2;
  const perim = Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
  return +(perim * 100).toFixed(1);
}

/** Constrói geometria indexada (triângulos, posições, normais suaves, UVs e morph deltas) a partir de faces OBJ. */
function buildMeshBuffers(scaledVerts, uvs, faces, morphDeltaArrays, extraOffsetNormal = 0) {
  // Compacta vértices (v + vt) mantendo mapeamento para o índice original do vértice OBJ
  const keyToNew = new Map();
  const origVertIndices = [];
  const posList = [];
  const uvList = [];
  const triIndices = [];

  const getVert = (vIdx, vtIdx) => {
    const key = `${vIdx}_${vtIdx}`;
    let ni = keyToNew.get(key);
    if (ni === undefined) {
      ni = origVertIndices.length;
      keyToNew.set(key, ni);
      origVertIndices.push(vIdx);
      const v = scaledVerts[vIdx];
      posList.push(v[0], v[1], v[2]);
      const uv = vtIdx >= 0 && uvs[vtIdx] ? uvs[vtIdx] : [0, 0];
      uvList.push(uv[0], 1 - uv[1]);
    }
    return ni;
  };

  for (const face of faces) {
    if (face.length < 3) continue;
    const idx = face.map((c) => getVert(c.v, c.vt));
    for (let i = 1; i < idx.length - 1; i++) {
      triIndices.push(idx[0], idx[i], idx[i + 1]);
    }
  }

  const vCount = origVertIndices.length;
  const positions = new Float32Array(posList);
  const texcoords = new Float32Array(uvList);

  // Calcula normais suaves ponderadas por área (agrupadas por posição de vértice original para eliminar costuras de UV!)
  const origNormals = new Float32Array(scaledVerts.length * 3);
  for (let i = 0; i < triIndices.length; i += 3) {
    const i0 = triIndices[i];
    const i1 = triIndices[i + 1];
    const i2 = triIndices[i + 2];
    const ax = positions[i0 * 3], ay = positions[i0 * 3 + 1], az = positions[i0 * 3 + 2];
    const bx = positions[i1 * 3], by = positions[i1 * 3 + 1], bz = positions[i1 * 3 + 2];
    const cx = positions[i2 * 3], cy = positions[i2 * 3 + 1], cz = positions[i2 * 3 + 2];
    const abx = bx - ax, aby = by - ay, abz = bz - az;
    const acx = cx - ax, acy = cy - ay, acz = cz - az;
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    for (const ci of [i0, i1, i2]) {
      const ov = origVertIndices[ci] * 3;
      origNormals[ov] += nx;
      origNormals[ov + 1] += ny;
      origNormals[ov + 2] += nz;
    }
  }

  const normals = new Float32Array(vCount * 3);
  for (let i = 0; i < vCount; i++) {
    const ov = origVertIndices[i] * 3;
    const nx = origNormals[ov], ny = origNormals[ov + 1], nz = origNormals[ov + 2];
    const len = Math.hypot(nx, ny, nz) || 1;
    normals[i * 3] = nx / len;
    normals[i * 3 + 1] = ny / len;
    normals[i * 3 + 2] = nz / len;
    if (extraOffsetNormal) {
      positions[i * 3] += normals[i * 3] * extraOffsetNormal;
      positions[i * 3 + 1] += normals[i * 3 + 1] * extraOffsetNormal;
      positions[i * 3 + 2] += normals[i * 3 + 2] * extraOffsetNormal;
    }
  }

  const morphTargets = morphDeltaArrays.map((fullDelta) => {
    const out = new Float32Array(vCount * 3);
    for (let i = 0; i < vCount; i++) {
      const ov = origVertIndices[i] * 3;
      out[i * 3] = fullDelta[ov];
      out[i * 3 + 1] = fullDelta[ov + 1];
      out[i * 3 + 2] = fullDelta[ov + 2];
    }
    return out;
  });

  const indices = vCount > 65535 ? new Uint32Array(triIndices) : new Uint16Array(triIndices);
  return { positions, normals, texcoords, indices, morphTargets };
}

function minMaxVec3(arr) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < arr.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      if (arr[i + k] < min[k]) min[k] = arr[i + k];
      if (arr[i + k] > max[k]) max[k] = arr[i + k];
    }
  }
  return { min, max };
}

/** Empacota múltiplas malhas (com morph targets e extras) em um arquivo binário glTF 2.0 (.glb) válido. */
function packGlb(meshEntries, morphNames, rootExtras) {
  const chunks = [];
  const bufferViews = [];
  const accessors = [];
  let byteOffset = 0;

  const pushTypedArray = (typedArr, target) => {
    const pad = (4 - (byteOffset % 4)) % 4;
    if (pad) {
      chunks.push(Buffer.alloc(pad));
      byteOffset += pad;
    }
    const buf = Buffer.from(typedArr.buffer, typedArr.byteOffset, typedArr.byteLength);
    const bvIndex = bufferViews.length;
    const bv = { buffer: 0, byteOffset, byteLength: buf.byteLength };
    if (target) bv.target = target;
    bufferViews.push(bv);
    chunks.push(buf);
    byteOffset += buf.byteLength;
    return bvIndex;
  };

  const materials = [];
  const meshes = [];
  const nodes = [];

  for (const entry of meshEntries) {
    const { name, buffers, material } = entry;
    const matIdx = materials.length;
    materials.push(material);

    const posBV = pushTypedArray(buffers.positions, 34962);
    const normBV = pushTypedArray(buffers.normals, 34962);
    const uvBV = pushTypedArray(buffers.texcoords, 34962);
    const idxBV = pushTypedArray(buffers.indices, 34963);

    const vCount = buffers.positions.length / 3;
    const posBounds = minMaxVec3(buffers.positions);

    const posAcc = accessors.length;
    accessors.push({ bufferView: posBV, componentType: 5126, count: vCount, type: "VEC3", min: posBounds.min, max: posBounds.max });
    const normAcc = accessors.length;
    accessors.push({ bufferView: normBV, componentType: 5126, count: vCount, type: "VEC3" });
    const uvAcc = accessors.length;
    accessors.push({ bufferView: uvBV, componentType: 5126, count: vCount, type: "VEC2" });
    const idxAcc = accessors.length;
    accessors.push({
      bufferView: idxBV,
      componentType: buffers.indices instanceof Uint32Array ? 5125 : 5123,
      count: buffers.indices.length,
      type: "SCALAR",
    });

    const targets = buffers.morphTargets.map((mArr) => {
      const mBV = pushTypedArray(mArr, 34962);
      const b = minMaxVec3(mArr);
      const mAcc = accessors.length;
      accessors.push({ bufferView: mBV, componentType: 5126, count: vCount, type: "VEC3", min: b.min, max: b.max });
      return { POSITION: mAcc };
    });

    const meshIdx = meshes.length;
    meshes.push({
      name,
      weights: morphNames.map(() => 0),
      extras: { targetNames: morphNames },
      primitives: [
        {
          attributes: { POSITION: posAcc, NORMAL: normAcc, TEXCOORD_0: uvAcc },
          indices: idxAcc,
          material: matIdx,
          targets,
        },
      ],
    });

    nodes.push({ name, mesh: meshIdx });
  }

  // Nó raiz contendo os filhos e os metadados extras
  const childIndices = nodes.map((_, i) => i);
  const rootIdx = nodes.length;
  nodes.push({ name: "MannequinRoot", children: childIndices, extras: rootExtras });

  const binPad = (4 - (byteOffset % 4)) % 4;
  if (binPad) {
    chunks.push(Buffer.alloc(binPad));
    byteOffset += binPad;
  }
  const binBuf = Buffer.concat(chunks);

  const gltf = {
    asset: { version: "2.0", generator: "63 Uniformes MakeHuman CC0 Mannequin Builder" },
    scene: 0,
    scenes: [{ name: "Scene", nodes: [rootIdx] }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: binBuf.byteLength }],
  };

  let jsonBuf = Buffer.from(JSON.stringify(gltf), "utf8");
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
  if (jsonPad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);

  const totalLength = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // "glTF"
  header.writeUInt32LE(2, 4); // version 2
  header.writeUInt32LE(totalLength, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonBuf.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // "JSON"

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binBuf.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // "BIN\0"

  return Buffer.concat([header, jsonHeader, jsonBuf, binHeader, binBuf]);
}


const TSHIRT_DIR = join(process.cwd(), "scripts", "assets", "makehuman-tshirt");

/** Lê um .mhclo (MakeClothes): cada vértice da roupa = combinação de 3 vértices do corpo + offset escalado. */
function parseMhclo(text) {
  const scales = {};
  const refs = [];
  let inVerts = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const p = line.split(/\s+/);
    if (/^[xyz]_scale$/.test(p[0])) {
      scales[p[0][0]] = [parseInt(p[1], 10), parseInt(p[2], 10), parseFloat(p[3])];
      continue;
    }
    if (p[0] === "verts") {
      inVerts = true;
      continue;
    }
    if (!inVerts) continue;
    if (!line || !/^-?\d/.test(line)) {
      if (refs.length) inVerts = false;
      continue;
    }
    if (p.length >= 9) {
      refs.push({
        v: [parseInt(p[0], 10), parseInt(p[1], 10), parseInt(p[2], 10)],
        w: [parseFloat(p[3]), parseFloat(p[4]), parseFloat(p[5])],
        d: [parseFloat(p[6]), parseFloat(p[7]), parseFloat(p[8])],
      });
    } else if (p.length === 1) {
      refs.push({ v: [parseInt(p[0], 10), 0, 0], w: [1, 0, 0], d: [0, 0, 0] });
    }
  }
  return { scales, refs };
}

/** Posiciona a roupa sobre o corpo (unidades do base.obj) seguindo o algoritmo de proxy da MakeHuman. */
function fitProxy(mhclo, baseVerts) {
  const sc = (axis, k) => {
    const [a, b, den] = mhclo.scales[axis];
    return Math.abs(baseVerts[a][k] - baseVerts[b][k]) / den;
  };
  const sx = sc("x", 0);
  const sy = sc("y", 1);
  const sz = sc("z", 2);
  return mhclo.refs.map(({ v, w, d }) => {
    const out = [d[0] * sx, d[1] * sy, d[2] * sz];
    for (let k = 0; k < 3; k++) {
      if (!w[k]) continue;
      out[0] += baseVerts[v[k]][0] * w[k];
      out[1] += baseVerts[v[k]][1] * w[k];
      out[2] += baseVerts[v[k]][2] * w[k];
    }
    return out;
  });
}

/** Remove o relevo dos mamilos (manequim de vitrine): suaviza a região ao redor do ponto mais saliente de cada peito. */
function smoothNipples(scaledVerts, bodyFaces, morphDeltaArrays, chestY, radius) {
  const neighbors = new Map();
  const link = (a, b) => {
    if (!neighbors.has(a)) neighbors.set(a, new Set());
    neighbors.get(a).add(b);
  };
  for (const f of bodyFaces) {
    for (let i = 0; i < f.length; i++) {
      const a = f[i].v;
      const b = f[(i + 1) % f.length].v;
      link(a, b);
      link(b, a);
    }
  }
  for (const side of [1, -1]) {
    let apex = -1;
    let best = -Infinity;
    for (const vi of neighbors.keys()) {
      const [x, y, z] = scaledVerts[vi];
      if (Math.sign(x) !== side || Math.abs(x) < 0.03 || Math.abs(x) > 0.2) continue;
      if (y < chestY - 0.12 || y > chestY + 0.08) continue;
      if (z > best) {
        best = z;
        apex = vi;
      }
    }
    if (apex < 0) continue;
    const c = scaledVerts[apex];
    const region = [];
    for (const vi of neighbors.keys()) {
      const d = Math.hypot(scaledVerts[vi][0] - c[0], scaledVerts[vi][1] - c[1], scaledVerts[vi][2] - c[2]);
      if (d < radius) region.push([vi, 0.6 * (1 - d / radius)]);
    }
    const arrays = [
      { get: (i, k) => scaledVerts[i][k], set: (i, k, v) => (scaledVerts[i][k] = v) },
      ...morphDeltaArrays.map((arr) => ({ get: (i, k) => arr[i * 3 + k], set: (i, k, v) => (arr[i * 3 + k] = v) })),
    ];
    for (const acc of arrays) {
      for (let pass = 0; pass < 70; pass++) {
        const next = region.map(([vi, wgt]) => {
          const nb = [...neighbors.get(vi)];
          return [0, 1, 2].map((k) => {
            let avg = 0;
            for (const n of nb) avg += acc.get(n, k);
            avg /= nb.length;
            return acc.get(vi, k) + (avg - acc.get(vi, k)) * wgt;
          });
        });
        region.forEach(([vi], idx) => [0, 1, 2].forEach((k) => acc.set(vi, k, next[idx][k])));
      }
    }
  }
}

async function main() {
  console.log("Baixando MakeHuman base mesh e morph targets (CC0)...");
  const [objText, ...targetTexts] = await Promise.all([
    fetchText("3dobjs/base.obj"),
    fetchText("targets/macrodetails/caucasian-male-young.target"),
    fetchText("targets/macrodetails/african-male-young.target"),
    fetchText("targets/macrodetails/asian-male-young.target"),
    fetchText("targets/macrodetails/caucasian-female-young.target"),
    fetchText("targets/macrodetails/african-female-young.target"),
    fetchText("targets/macrodetails/asian-female-young.target"),
    fetchText("targets/measure/measure-bust-circ-incr.target"),
    fetchText("targets/measure/measure-bust-circ-decr.target"),
    fetchText("targets/measure/measure-waist-circ-incr.target"),
    fetchText("targets/measure/measure-waist-circ-decr.target"),
    fetchText("targets/measure/measure-hips-circ-incr.target"),
    fetchText("targets/measure/measure-hips-circ-decr.target"),
    fetchText("targets/measure/measure-shoulder-dist-incr.target"),
    fetchText("targets/measure/measure-shoulder-dist-decr.target"),
    fetchText("targets/measure/measure-napetowaist-dist-incr.target"),
    fetchText("targets/measure/measure-napetowaist-dist-decr.target"),
    fetchText("targets/torso/torso-scale-horiz-incr.target"),
    fetchText("targets/torso/torso-scale-horiz-decr.target"),
    fetchText("targets/torso/torso-scale-depth-incr.target"),
    fetchText("targets/torso/torso-scale-depth-decr.target"),
    fetchText("targets/hip/hip-scale-horiz-incr.target"),
    fetchText("targets/hip/hip-scale-horiz-decr.target"),
    fetchText("targets/stomach/stomach-tone-decr.target"),
    fetchText("targets/stomach/stomach-tone-incr.target"),
    fetchText("targets/breast/female-young-averagemuscle-averageweight-maxcup-averagefirmness.target"),
    fetchText("targets/breast/female-young-averagemuscle-averageweight-mincup-averagefirmness.target"),
    // Alvos anatômicos proporcionais de braços, pescoço e pernas
    fetchText("targets/measure/measure-upperarm-circ-incr.target"),
    fetchText("targets/measure/measure-upperarm-circ-decr.target"),
    fetchText("targets/measure/measure-wrist-circ-incr.target"),
    fetchText("targets/measure/measure-wrist-circ-decr.target"),
    fetchText("targets/measure/measure-thigh-circ-incr.target"),
    fetchText("targets/measure/measure-thigh-circ-decr.target"),
    fetchText("targets/measure/measure-knee-circ-incr.target"),
    fetchText("targets/measure/measure-knee-circ-decr.target"),
    fetchText("targets/measure/measure-calf-circ-incr.target"),
    fetchText("targets/measure/measure-calf-circ-decr.target"),
    fetchText("targets/measure/measure-ankle-circ-incr.target"),
    fetchText("targets/measure/measure-ankle-circ-decr.target"),
    fetchText("targets/measure/measure-neck-circ-incr.target"),
    fetchText("targets/measure/measure-neck-circ-decr.target"),
    fetchText("targets/armslegs/l-upperarm-fat-incr.target"),
    fetchText("targets/armslegs/r-upperarm-fat-incr.target"),
    fetchText("targets/armslegs/l-upperarm-fat-decr.target"),
    fetchText("targets/armslegs/r-upperarm-fat-decr.target"),
    fetchText("targets/armslegs/l-lowerarm-fat-incr.target"),
    fetchText("targets/armslegs/r-lowerarm-fat-incr.target"),
    fetchText("targets/armslegs/l-lowerarm-fat-decr.target"),
    fetchText("targets/armslegs/r-lowerarm-fat-decr.target"),
    fetchText("targets/armslegs/l-upperarm-muscle-incr.target"),
    fetchText("targets/armslegs/r-upperarm-muscle-incr.target"),
    fetchText("targets/armslegs/l-upperarm-muscle-decr.target"),
    fetchText("targets/armslegs/r-upperarm-muscle-decr.target"),
    fetchText("targets/armslegs/l-upperleg-fat-incr.target"),
    fetchText("targets/armslegs/r-upperleg-fat-incr.target"),
    fetchText("targets/armslegs/l-upperleg-fat-decr.target"),
    fetchText("targets/armslegs/r-upperleg-fat-decr.target"),
    fetchText("targets/armslegs/l-lowerleg-fat-incr.target"),
    fetchText("targets/armslegs/r-lowerleg-fat-incr.target"),
    fetchText("targets/armslegs/l-lowerleg-fat-decr.target"),
    fetchText("targets/armslegs/r-lowerleg-fat-decr.target"),
    fetchText("targets/armslegs/l-upperleg-muscle-incr.target"),
    fetchText("targets/armslegs/r-upperleg-muscle-incr.target"),
    fetchText("targets/armslegs/l-upperleg-muscle-decr.target"),
    fetchText("targets/armslegs/r-upperleg-muscle-decr.target"),
  ]);

  const T = targetTexts.map(parseTarget);
  const [
    mCauc, mAfr, mAsi,
    fCauc, fAfr, fAsi,
    bustIncr, bustDecr,
    waistIncr, waistDecr,
    hipsIncr, hipsDecr,
    shIncr, shDecr,
    torsoIncr, torsoDecr,
    tHorizIncr, tHorizDecr,
    tDepthIncr, tDepthDecr,
    hHorizIncr, hHorizDecr,
    stomDecr, stomIncr,
    cupMax, cupMin,
    uArmIncr, uArmDecr,
    wristIncr, wristDecr,
    thighIncr, thighDecr,
    kneeIncr, kneeDecr,
    calfIncr, calfDecr,
    ankleIncr, ankleDecr,
    neckIncr, neckDecr,
    lUArmFatIncr, rUArmFatIncr, lUArmFatDecr, rUArmFatDecr,
    lLArmFatIncr, rLArmFatIncr, lLArmFatDecr, rLArmFatDecr,
    lUArmMusIncr, rUArmMusIncr, lUArmMusDecr, rUArmMusDecr,
    lULegFatIncr, rULegFatIncr, lULegFatDecr, rULegFatDecr,
    lLLegFatIncr, rLLegFatIncr, lLLegFatDecr, rLLegFatDecr,
    lULegMusIncr, rULegMusIncr, lULegMusDecr, rULegMusDecr,
  ] = T;

  const { verts, uvs, groupFaces } = parseObj(objText);
  const bodyFaces = groupFaces.get("body") || [];
  const tightsFaces = groupFaces.get("helper-tights") || [];

  const JOINT_MAP = {
    pelvis: "joint-pelvis",
    spine1: "joint-spine-1",
    spine2: "joint-spine-2",
    spine3: "joint-spine-3",
    spine4: "joint-spine-4",
    neck: "joint-neck",
    head: "joint-head",
    lClavicle: "joint-l-clavicle",
    lShoulder: "joint-l-shoulder",
    lElbow: "joint-l-elbow",
    lHand: "joint-l-hand",
    rClavicle: "joint-r-clavicle",
    rShoulder: "joint-r-shoulder",
    rElbow: "joint-r-elbow",
    rHand: "joint-r-hand",
    lHip: "joint-l-upper-leg",
    lKnee: "joint-l-knee",
    lAnkle: "joint-l-ankle",
    rHip: "joint-r-upper-leg",
    rKnee: "joint-r-knee",
    rAnkle: "joint-r-ankle",
  };

  const MORPH_NAMES = [
    "chest_incr",
    "chest_decr",
    "waist_incr",
    "waist_decr",
    "hips_incr",
    "hips_decr",
    "shoulders_incr",
    "shoulders_decr",
    "torso_incr",
    "torso_decr",
    "arms_incr",
    "arms_decr",
    "legs_incr",
    "legs_decr",
  ];

  mkdirSync(OUT_DIR, { recursive: true });

  const makeArmIncr = (musW) => [
    [uArmIncr, 0.9], [wristIncr, 0.65], [neckIncr, 0.55],
    [lUArmFatIncr, 0.7], [rUArmFatIncr, 0.7],
    [lLArmFatIncr, 0.7], [rLArmFatIncr, 0.7],
    [lUArmMusIncr, musW], [rUArmMusIncr, musW],
  ];
  const makeArmDecr = () => [
    [uArmDecr, 0.9], [wristDecr, 0.65], [neckDecr, 0.45],
    [lUArmFatDecr, 0.7], [rUArmFatDecr, 0.7],
    [lLArmFatDecr, 0.7], [rLArmFatDecr, 0.7],
    [lUArmMusDecr, 0.35], [rUArmMusDecr, 0.35],
  ];
  const makeLegIncr = (musW) => [
    [thighIncr, 0.95], [kneeIncr, 0.75], [calfIncr, 0.9], [ankleIncr, 0.55],
    [lULegFatIncr, 0.75], [rULegFatIncr, 0.75],
    [lLLegFatIncr, 0.7], [rLLegFatIncr, 0.7],
    [lULegMusIncr, musW], [rULegMusIncr, musW],
  ];
  const makeLegDecr = () => [
    [thighDecr, 0.95], [kneeDecr, 0.75], [calfDecr, 0.9], [ankleDecr, 0.55],
    [lULegFatDecr, 0.75], [rULegFatDecr, 0.75],
    [lLLegFatDecr, 0.7], [rLLegFatDecr, 0.7],
    [lULegMusDecr, 0.35], [rULegMusDecr, 0.35],
  ];

  const specs = [
    {
      gender: "masculino",
      filename: "manequim-masculino.glb",
      targetHeightM: 1.76,
      baseMix: [[mCauc, 0.4], [mAfr, 0.35], [mAsi, 0.25]],
      skinColor: [0.9, 0.87, 0.84, 1],
      morphRecipes: [
        [[bustIncr, 1.15], [tHorizIncr, 0.65], [tDepthIncr, 0.5]],
        [[bustDecr, 1.15], [tHorizDecr, 0.65], [tDepthDecr, 0.5]],
        [[waistIncr, 1.65], [stomDecr, 0.85]],
        [[waistDecr, 1.65], [stomIncr, 0.65]],
        [[hipsIncr, 1.1], [hHorizIncr, 0.6]],
        [[hipsDecr, 1.1], [hHorizDecr, 0.6]],
        [[shIncr, 1.65]],
        [[shDecr, 1.65]],
        [[torsoIncr, 1.15]],
        [[torsoDecr, 1.15]],
        makeArmIncr(0.45),
        makeArmDecr(),
        makeLegIncr(0.42),
        makeLegDecr(),
      ],
    },
    {
      gender: "feminino",
      filename: "manequim-feminino.glb",
      targetHeightM: 1.65,
      baseMix: [[fCauc, 0.4], [fAfr, 0.35], [fAsi, 0.25]],
      skinColor: [0.93, 0.89, 0.86, 1],
      morphRecipes: [
        [[bustIncr, 1.1], [cupMax, 0.85], [tHorizIncr, 0.45], [tDepthIncr, 0.35]],
        [[bustDecr, 1.1], [cupMin, 0.75], [tHorizDecr, 0.45], [tDepthDecr, 0.35]],
        [[waistIncr, 1.65], [stomDecr, 0.75]],
        [[waistDecr, 1.15], [stomIncr, 0.35]],
        [[hipsIncr, 1.1], [hHorizIncr, 0.65]],
        [[hipsDecr, 1.1], [hHorizDecr, 0.65]],
        [[shIncr, 1.65]],
        [[shDecr, 1.65]],
        [[torsoIncr, 1.15]],
        [[torsoDecr, 1.15]],
        makeArmIncr(0.22),
        makeArmDecr(),
        makeLegIncr(0.25),
        makeLegDecr(),
      ],
    },
  ];

  for (const spec of specs) {
    const morphed = applyTargets(verts, spec.baseMix);

    // Encontra altura real somente dos vértices da malha `body`
    const bodyVertSet = new Set();
    for (const f of bodyFaces) for (const c of f) bodyVertSet.add(c.v);
    let minY = Infinity, maxY = -Infinity;
    for (const vi of bodyVertSet) {
      const y = morphed[vi][1];
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }

    const rawHeight = maxY - minY;
    const scale = spec.targetHeightM / rawHeight;
    const scaledVerts = morphed.map(([x, y, z]) => [x * scale, (y - minY) * scale, z * scale]);

    // Morph delta arrays (em metros, na mesma escala), mantendo os pés ancorados no chão (dy dos tornozelos = 0)
    const morphDeltaArrays = spec.morphRecipes.map((recipe) => {
      const arr = combineDeltas(verts.length, recipe, scale);
      const ankleShiftY = computeJointDelta(arr, groupFaces, "joint-l-ankle")[1];
      if (Math.abs(ankleShiftY) > 0.0001) {
        for (let i = 1; i < arr.length; i += 3) arr[i] -= ankleShiftY;
      }
      return arr;
    });

    // Articulações base + deltas por morph target
    const joints = {};
    for (const [k, gName] of Object.entries(JOINT_MAP)) {
      joints[k] = computeJointCenter(scaledVerts, groupFaces, gName).map((n) => +n.toFixed(5));
    }
    const jointMorphDeltas = MORPH_NAMES.map((_, mi) => {
      const entry = {};
      for (const [k, gName] of Object.entries(JOINT_MAP)) {
        entry[k] = computeJointDelta(morphDeltaArrays[mi], groupFaces, gName);
      }
      return entry;
    });

    // Filtra faces da bermuda de estúdio e calça de estúdio (de helper-tights)
    const shortsMaxY = joints.spine3[1] - 0.025;
    const shortsMinY = joints.lHip[1] - (joints.lHip[1] - joints.lKnee[1]) * 0.42;
    const pantsMinY = joints.lAnkle[1] + 0.02;
    const shortsFaces = tightsFaces.filter((face) => {
      let cy = 0;
      for (const c of face) cy += scaledVerts[c.v][1];
      cy /= face.length;
      return cy >= shortsMinY && cy <= shortsMaxY;
    });
    const pantsFaces = tightsFaces.filter((face) => {
      let cy = 0;
      for (const c of face) cy += scaledVerts[c.v][1];
      cy /= face.length;
      return cy >= pantsMinY && cy <= shortsMaxY;
    });

    // Manequim de vitrine: sem relevo de mamilo
    const nippleChestY = joints.spine2[1] + (joints.spine1[1] - joints.spine2[1]) * 0.42;
    smoothNipples(scaledVerts, bodyFaces, morphDeltaArrays, nippleChestY, spec.gender === "feminino" ? 0.075 : 0.034);

    const bodyBuffers = buildMeshBuffers(scaledVerts, uvs, bodyFaces, morphDeltaArrays, 0);
    const shortsBuffers = buildMeshBuffers(scaledVerts, uvs, shortsFaces, morphDeltaArrays, 0.0025);
    const pantsBuffers = buildMeshBuffers(scaledVerts, uvs, pantsFaces, morphDeltaArrays, 0.003);

    // Calibração em centímetros das circunferências base e extremos (+/-1)
    const chestY = joints.spine2[1] + (joints.spine1[1] - joints.spine2[1]) * 0.42;
    const waistY = joints.spine3[1] + (joints.spine2[1] - joints.spine3[1]) * 0.25;
    const hipsY = joints.lHip[1] + (joints.pelvis[1] - joints.lHip[1]) * 0.25;
    const torsoMaxX = Math.abs(joints.lShoulder[0]) * 0.94;
    const hipMaxX = Math.min(0.27, torsoMaxX * 1.28);

    const addMorphPos = (basePos, mIdx) => {
      const out = new Float32Array(basePos.length);
      const m = bodyBuffers.morphTargets[mIdx];
      for (let i = 0; i < out.length; i++) out[i] = basePos[i] + m[i];
      return out;
    };

    const shoulderWidthCm = (jL, jR) => +((Math.abs(jL[0] - jR[0]) + 0.095) * 100).toFixed(1);
    const shBase = shoulderWidthCm(joints.lShoulder, joints.rShoulder);
    const shIncrVal = shoulderWidthCm(
      joints.lShoulder.map((v, i) => v + jointMorphDeltas[6].lShoulder[i]),
      joints.rShoulder.map((v, i) => v + jointMorphDeltas[6].rShoulder[i]),
    );
    const shDecrVal = shoulderWidthCm(
      joints.lShoulder.map((v, i) => v + jointMorphDeltas[7].lShoulder[i]),
      joints.rShoulder.map((v, i) => v + jointMorphDeltas[7].rShoulder[i]),
    );

    const calibration = {
      heightCm: +(spec.targetHeightM * 100).toFixed(1),
      chestY: +chestY.toFixed(4),
      waistY: +waistY.toFixed(4),
      hipsY: +hipsY.toFixed(4),
      chest: {
        base: measureSliceCircCm(bodyBuffers.positions, chestY, 0.025, joints),
        incr: measureSliceCircCm(addMorphPos(bodyBuffers.positions, 0), chestY, 0.025, joints),
        decr: measureSliceCircCm(addMorphPos(bodyBuffers.positions, 1), chestY, 0.025, joints),
      },
      waist: {
        base: measureSliceCircCm(bodyBuffers.positions, waistY, 0.022, joints),
        incr: measureSliceCircCm(addMorphPos(bodyBuffers.positions, 2), waistY, 0.022, joints),
        decr: measureSliceCircCm(addMorphPos(bodyBuffers.positions, 3), waistY, 0.022, joints),
      },
      hips: {
        base: measureSliceCircCm(bodyBuffers.positions, hipsY, 0.025, joints),
        incr: measureSliceCircCm(addMorphPos(bodyBuffers.positions, 4), hipsY, 0.025, joints),
        decr: measureSliceCircCm(addMorphPos(bodyBuffers.positions, 5), hipsY, 0.025, joints),
      },
      shoulders: {
        base: shBase,
        incr: shIncrVal,
        decr: shDecrVal,
      },
    };

    const glb = packGlb(
      [
        {
          name: "HumanBody",
          buffers: bodyBuffers,
          material: {
            name: "MannequinMat",
            pbrMetallicRoughness: {
              baseColorFactor: spec.skinColor,
              metallicFactor: 0.04,
              roughnessFactor: 0.56,
            },
          },
        },
        {
          name: "StudioShorts",
          buffers: shortsBuffers,
          material: {
            name: "StudioShortsMat",
            pbrMetallicRoughness: {
              baseColorFactor: [0.12, 0.16, 0.23, 1],
              metallicFactor: 0.02,
              roughnessFactor: 0.82,
            },
          },
        },
        {
          name: "StudioPants",
          buffers: pantsBuffers,
          material: {
            name: "StudioPantsMat",
            pbrMetallicRoughness: {
              baseColorFactor: [0.11, 0.15, 0.22, 1],
              metallicFactor: 0.02,
              roughnessFactor: 0.85,
            },
          },
        },
      ],
      MORPH_NAMES,
      {
        gender: spec.gender,
        source: "MakeHuman Community Base Mesh (CC0 1.0 Universal)",
        morphNames: MORPH_NAMES,
        joints,
        jointMorphDeltas,
        calibration,
      },
    );

    // Camiseta básica CC0 (MakeHuman "T-shirt basic") presa ao corpo: segue todos os morphs
    {
      const mhclo = parseMhclo(readFileSync(join(TSHIRT_DIR, "toigo_basic_tucked_t-shirt.mhclo"), "utf8"));
      const shirtObj = parseObj(readFileSync(join(TSHIRT_DIR, "t_shirt_basic_tucked.obj"), "utf8"));
      const fitted = fitProxy(mhclo, morphed);
      const shirtVerts = fitted.map(([x, y, z]) => [x * scale, (y - minY) * scale, z * scale]);
      const shirtMorphs = morphDeltaArrays.map((full) => {
        const out = new Float32Array(shirtVerts.length * 3);
        mhclo.refs.forEach(({ v, w }, i) => {
          for (let k = 0; k < 3; k++) {
            if (!w[k]) continue;
            out[i * 3] += full[v[k] * 3] * w[k];
            out[i * 3 + 1] += full[v[k] * 3 + 1] * w[k];
            out[i * 3 + 2] += full[v[k] * 3 + 2] * w[k];
          }
        });
        return out;
      });
      const shirtFaces = [...shirtObj.groupFaces.values()].flat();
      const shirtBuffers = buildMeshBuffers(shirtVerts, shirtObj.uvs, shirtFaces, shirtMorphs, 0);
      const shirtGlb = packGlb(
        [
          {
            name: "BasicTShirt",
            buffers: shirtBuffers,
            material: {
              name: "TShirtMat",
              pbrMetallicRoughness: { baseColorFactor: [0.11, 0.3, 0.85, 1], metallicFactor: 0, roughnessFactor: 0.9 },
              doubleSided: true,
            },
          },
        ],
        MORPH_NAMES,
        {
          gender: spec.gender,
          source: "MakeHuman Community asset pack Shirts 01 — toigo_basic_tucked_t-shirt (CC0 1.0), author MRT",
        },
      );
      const shirtName = `camiseta-basica-${spec.gender}.glb`;
      writeFileSync(join(OUT_DIR, shirtName), shirtGlb);
      console.log(`✓ ${shirtName} (${(shirtGlb.length / 1024).toFixed(0)} KB) | verts=${shirtVerts.length}`);
    }

    const outPath = join(OUT_DIR, spec.filename);
    writeFileSync(outPath, glb);
    console.log(
      `✓ ${spec.filename} (${(glb.length / 1024 / 1024).toFixed(2)} MB) | verts=${bodyBuffers.positions.length / 3} | shorts=${shortsBuffers.positions.length / 3}`,
    );
    console.log("  Calibração (cm):", JSON.stringify(calibration));
  }
}

function copyShirtTextures() {
  for (const [src, dst] of [
    ["T-shirt_basic.png", "camiseta-basica-tecido.png"],
    ["T-shirt_basic-bump.png", "camiseta-basica-relevo.png"],
  ]) {
    const from = join(TSHIRT_DIR, src);
    if (existsSync(from)) copyFileSync(from, join(OUT_DIR, dst));
  }
}

main().then(copyShirtTextures).catch((err) => {
  console.error(err);
  process.exit(1);
});
