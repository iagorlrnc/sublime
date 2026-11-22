import * as THREE from "three";

/**
 * Utilitários de "shrink-wrap": constroem peças de roupa diretamente a partir da superfície
 * real (deformada pelos morphs) da malha humana do .glb. Assim a roupa acompanha o corpo
 * com fidelidade — peito, ombros, axilas, braços — sem atravessar a pele.
 */

export type Vec3 = [number, number, number];

export type JointName =
  | "pelvis"
  | "spine1"
  | "spine2"
  | "spine3"
  | "spine4"
  | "neck"
  | "head"
  | "lClavicle"
  | "lShoulder"
  | "lElbow"
  | "lHand"
  | "rClavicle"
  | "rShoulder"
  | "rElbow"
  | "rHand"
  | "lHip"
  | "lKnee"
  | "lAnkle"
  | "rHip"
  | "rKnee"
  | "rAnkle";

export type Joints = Record<JointName, Vec3>;

export function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function smoothstep(e0: number, e1: number, x: number) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/* ------------------------------------------------------------------ */
/* Topologia soldada (remove duplicatas de costura UV)                 */
/* ------------------------------------------------------------------ */

export interface WeldedTopology {
  count: number;
  rep: Uint32Array; // índice soldado -> índice original
  tris: Uint32Array;
  adjStart: Uint32Array;
  adjList: Uint32Array;
}

const topoCache = new WeakMap<THREE.BufferGeometry, WeldedTopology>();

function buildCsr(count: number, tris: ArrayLike<number>) {
  const sets: Set<number>[] = Array.from({ length: count }, () => new Set<number>());
  for (let t = 0; t < tris.length; t += 3) {
    const a = tris[t];
    const b = tris[t + 1];
    const c = tris[t + 2];
    sets[a].add(b).add(c);
    sets[b].add(a).add(c);
    sets[c].add(a).add(b);
  }
  const adjStart = new Uint32Array(count + 1);
  let total = 0;
  for (let i = 0; i < count; i++) {
    adjStart[i] = total;
    total += sets[i].size;
  }
  adjStart[count] = total;
  const adjList = new Uint32Array(total);
  for (let i = 0; i < count; i++) {
    let k = adjStart[i];
    for (const n of sets[i]) adjList[k++] = n;
  }
  return { adjStart, adjList };
}

export function getWeldedTopology(geo: THREE.BufferGeometry): WeldedTopology {
  const cached = topoCache.get(geo);
  if (cached) return cached;

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const n = pos.count;
  const weld = new Uint32Array(n);
  const keyMap = new Map<string, number>();
  const rep: number[] = [];
  for (let i = 0; i < n; i++) {
    const key = `${Math.round(pos.getX(i) * 1e5)},${Math.round(pos.getY(i) * 1e5)},${Math.round(pos.getZ(i) * 1e5)}`;
    let w = keyMap.get(key);
    if (w === undefined) {
      w = rep.length;
      keyMap.set(key, w);
      rep.push(i);
    }
    weld[i] = w;
  }

  const idx = geo.index;
  const triCount = idx ? idx.count / 3 : n / 3;
  const triList: number[] = [];
  for (let t = 0; t < triCount; t++) {
    const a = weld[idx ? idx.getX(t * 3) : t * 3];
    const b = weld[idx ? idx.getX(t * 3 + 1) : t * 3 + 1];
    const c = weld[idx ? idx.getX(t * 3 + 2) : t * 3 + 2];
    if (a === b || b === c || a === c) continue;
    triList.push(a, b, c);
  }

  const count = rep.length;
  const tris = new Uint32Array(triList);
  const { adjStart, adjList } = buildCsr(count, tris);
  const topo: WeldedTopology = { count, rep: new Uint32Array(rep), tris, adjStart, adjList };
  topoCache.set(geo, topo);
  return topo;
}

/* ------------------------------------------------------------------ */
/* Superfície do corpo deformada + classificação anatômica             */
/* ------------------------------------------------------------------ */

export interface BodySurface {
  topo: WeldedTopology;
  pos: Float32Array;
  nrm: Float32Array;
  /** 0 = tronco/pernas/cabeça, ±1 = braço do lado +x / -x */
  armSide: Int8Array;
  /** comprimento ao longo do braço medido a partir da articulação do ombro (m) */
  armS: Float32Array;
  /** tangente do braço no ponto projetado */
  armTan: Float32Array;
  joints: Joints;
  shoulderY: number;
  shoulderAbsX: number;
  neckY: number;
  neckZ: number;
  crotchY: number;
  hipY: number;
  kneeY: number;
  armLen: number;
  centerZ: (y: number) => number;
}

export function buildBodySurface(
  bodyMesh: THREE.Mesh,
  weights: number[],
  xzScale: number,
  hScale: number,
  yOffset: number,
  joints: Joints,
): BodySurface {
  const geo = bodyMesh.geometry;
  const topo = getWeldedTopology(geo);
  const { count, rep, tris } = topo;
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const morphs = (geo.morphAttributes.position ?? []) as THREE.BufferAttribute[];

  const pos = new Float32Array(count * 3);
  for (let w = 0; w < count; w++) {
    const i = rep[w];
    let x = posAttr.getX(i);
    let y = posAttr.getY(i);
    let z = posAttr.getZ(i);
    for (let mi = 0; mi < weights.length; mi++) {
      const wt = weights[mi];
      const m = morphs[mi];
      if (!wt || !m) continue;
      x += m.getX(i) * wt;
      y += m.getY(i) * wt;
      z += m.getZ(i) * wt;
    }
    pos[w * 3] = x * xzScale;
    pos[w * 3 + 1] = y * hScale + yOffset;
    pos[w * 3 + 2] = z * xzScale;
  }

  // Normais suaves ponderadas por área
  const nrm = new Float32Array(count * 3);
  for (let t = 0; t < tris.length; t += 3) {
    const a = tris[t] * 3;
    const b = tris[t + 1] * 3;
    const c = tris[t + 2] * 3;
    const abx = pos[b] - pos[a];
    const aby = pos[b + 1] - pos[a + 1];
    const abz = pos[b + 2] - pos[a + 2];
    const acx = pos[c] - pos[a];
    const acy = pos[c + 1] - pos[a + 1];
    const acz = pos[c + 2] - pos[a + 2];
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    for (const v of [a, b, c]) {
      nrm[v] += nx;
      nrm[v + 1] += ny;
      nrm[v + 2] += nz;
    }
  }
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (let i = 0; i < count; i++) {
    cx += pos[i * 3];
    cy += pos[i * 3 + 1];
    cz += pos[i * 3 + 2];
  }
  cx /= count;
  cy /= count;
  cz /= count;
  let orient = 0;
  for (let i = 0; i < count; i++) {
    const len = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]) || 1;
    nrm[i * 3] /= len;
    nrm[i * 3 + 1] /= len;
    nrm[i * 3 + 2] /= len;
    orient +=
      nrm[i * 3] * (pos[i * 3] - cx) + nrm[i * 3 + 1] * (pos[i * 3 + 1] - cy) + nrm[i * 3 + 2] * (pos[i * 3 + 2] - cz);
  }
  if (orient < 0) for (let i = 0; i < nrm.length; i++) nrm[i] = -nrm[i];

  // Classificação de braços (ombro -> cotovelo -> punho -> ponta dos dedos)
  const armSide = new Int8Array(count);
  const armS = new Float32Array(count);
  const armTan = new Float32Array(count * 3);
  const armsIncr = weights[10] ?? 0;
  const armR = 0.09 + 0.025 * armsIncr;

  const chains = (
    [
      ["lShoulder", "lElbow", "lHand"],
      ["rShoulder", "rElbow", "rHand"],
    ] as const
  ).map(([s, e, h]) => {
    const sh = new THREE.Vector3(...joints[s]);
    const el = new THREE.Vector3(...joints[e]);
    const ha = new THREE.Vector3(...joints[h]);
    const tip = ha.clone().add(ha.clone().sub(el).multiplyScalar(0.9));
    const pts = [sh, el, ha, tip];
    const cum = [0];
    for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + pts[k].distanceTo(pts[k - 1]));
    const dir0 = el.clone().sub(sh).normalize();
    return { sign: Math.sign(sh.x) || 1, pts, cum, dir0 };
  });

  const armLen = chains.reduce((acc, c) => acc + c.cum[2], 0) / chains.length;

  for (let i = 0; i < count; i++) {
    const px = pos[i * 3];
    const py = pos[i * 3 + 1];
    const pz = pos[i * 3 + 2];
    for (const ch of chains) {
      if (Math.sign(px) !== ch.sign) continue;
      const sh = ch.pts[0];
      if ((px - sh.x) * ch.dir0.x + (py - sh.y) * ch.dir0.y + (pz - sh.z) * ch.dir0.z < -0.012) continue;
      let best = Infinity;
      let bestS = 0;
      let bestK = 0;
      for (let k = 0; k < 3; k++) {
        const a = ch.pts[k];
        const b = ch.pts[k + 1];
        const abx = b.x - a.x;
        const aby = b.y - a.y;
        const abz = b.z - a.z;
        const lenSq = abx * abx + aby * aby + abz * abz || 1;
        const t = clamp(((px - a.x) * abx + (py - a.y) * aby + (pz - a.z) * abz) / lenSq, 0, 1);
        const d = Math.hypot(px - (a.x + abx * t), py - (a.y + aby * t), pz - (a.z + abz * t));
        if (d < best) {
          best = d;
          bestS = ch.cum[k] + t * Math.sqrt(lenSq);
          bestK = k;
        }
      }
      const limit = bestK === 0 ? armR : armR * 0.85;
      if (best < limit) {
        armSide[i] = ch.sign;
        armS[i] = bestS;
        const a = ch.pts[bestK];
        const b = ch.pts[bestK + 1];
        const len = a.distanceTo(b) || 1;
        armTan[i * 3] = (b.x - a.x) / len;
        armTan[i * 3 + 1] = (b.y - a.y) / len;
        armTan[i * 3 + 2] = (b.z - a.z) / len;
      }
    }
  }

  // Altura do gancho (ponto mais baixo da linha central entre as pernas)
  const pelvisY = joints.pelvis[1];
  const kneeY = (joints.lKnee[1] + joints.rKnee[1]) / 2;
  let crotchY = Infinity;
  for (let i = 0; i < count; i++) {
    const y = pos[i * 3 + 1];
    if (Math.abs(pos[i * 3]) < 0.014 && y < pelvisY && y > kneeY) crotchY = Math.min(crotchY, y);
  }
  const hipY = (joints.lHip[1] + joints.rHip[1]) / 2;
  if (!Number.isFinite(crotchY)) crotchY = hipY - 0.07;

  const shoulderY = (joints.lShoulder[1] + joints.rShoulder[1]) / 2;
  const neckY = joints.neck[1];
  const centerZ = (y: number) => {
    const t = clamp((y - pelvisY) / Math.max(0.01, neckY - pelvisY), 0, 1);
    return lerp(joints.pelvis[2], joints.neck[2], t);
  };

  return {
    topo,
    pos,
    nrm,
    armSide,
    armS,
    armTan,
    joints,
    shoulderY,
    shoulderAbsX: Math.max(Math.abs(joints.lShoulder[0]), Math.abs(joints.rShoulder[0])),
    neckY,
    neckZ: joints.neck[2],
    crotchY,
    hipY,
    kneeY,
    armLen,
    centerZ,
  };
}

/* ------------------------------------------------------------------ */
/* Shrink-wrap                                                          */
/* ------------------------------------------------------------------ */

export interface WrapOptions {
  inside: (i: number) => boolean;
  /** Ajusta a posição de um vértice fora da peça (vizinho da borda) para a linha de corte. */
  snap: (i: number, p: THREE.Vector3) => boolean;
  /** Distância mínima entre tecido e pele (m). */
  offset: (i: number) => number;
  smoothPasses: number;
  /** Máximo que o tecido pode "descolar" além do offset mínimo ao cobrir reentrâncias. */
  maxBridge?: number;
}

export interface WrapMesh {
  count: number;
  pos: Float32Array;
  base: Float32Array;
  nrm: Float32Array;
  off: Float32Array;
  minOff: Float32Array;
  src: Int32Array;
  index: number[];
  adjStart: Uint32Array;
  adjList: Uint32Array;
}

/** Suavização na direção da normal: o tecido faz ponte sobre reentrâncias sem afundar na pele. */
export function smoothWrap(w: WrapMesh, passes: number, maxBridge: number) {
  const { count: n, pos, nrm, off, minOff, adjStart, adjList } = w;
  const nextOff = new Float32Array(n);
  for (let pass = 0; pass < passes; pass++) {
    for (let k = 0; k < n; k++) {
      const s = adjStart[k];
      const e = adjStart[k + 1];
      if (e === s) {
        nextOff[k] = off[k];
        continue;
      }
      let ax = 0;
      let ay = 0;
      let az = 0;
      for (let j = s; j < e; j++) {
        const q = adjList[j] * 3;
        ax += pos[q];
        ay += pos[q + 1];
        az += pos[q + 2];
      }
      const inv = 1 / (e - s);
      const d =
        (ax * inv - pos[k * 3]) * nrm[k * 3] +
        (ay * inv - pos[k * 3 + 1]) * nrm[k * 3 + 1] +
        (az * inv - pos[k * 3 + 2]) * nrm[k * 3 + 2];
      nextOff[k] = clamp(off[k] + d * 0.6, minOff[k], minOff[k] + maxBridge);
    }
    off.set(nextOff);
    refreshWrapPositions(w);
  }
}

export function wrapBody(surf: BodySurface, opt: WrapOptions): WrapMesh | null {
  const { count, tris } = surf.topo;
  const ins = new Uint8Array(count);
  for (let i = 0; i < count; i++) ins[i] = opt.inside(i) ? 1 : 0;

  const snapState = new Int8Array(count);
  const snapPos = new Float32Array(count * 3);
  const tmp = new THREE.Vector3();
  const usable = (i: number) => {
    if (ins[i]) return true;
    if (snapState[i] === 0) {
      tmp.set(surf.pos[i * 3], surf.pos[i * 3 + 1], surf.pos[i * 3 + 2]);
      const ok = opt.snap(i, tmp);
      snapState[i] = ok ? 1 : -1;
      if (ok) {
        snapPos[i * 3] = tmp.x;
        snapPos[i * 3 + 1] = tmp.y;
        snapPos[i * 3 + 2] = tmp.z;
      }
    }
    return snapState[i] === 1;
  };

  const local = new Int32Array(count).fill(-1);
  const src: number[] = [];
  const index: number[] = [];
  const mapV = (i: number) => {
    if (local[i] < 0) {
      local[i] = src.length;
      src.push(i);
    }
    return local[i];
  };

  for (let t = 0; t < tris.length; t += 3) {
    const a = tris[t];
    const b = tris[t + 1];
    const c = tris[t + 2];
    if (!ins[a] && !ins[b] && !ins[c]) continue;
    if (!usable(a) || !usable(b) || !usable(c)) continue;
    index.push(mapV(a), mapV(b), mapV(c));
  }
  if (!index.length) return null;

  const n = src.length;
  const base = new Float32Array(n * 3);
  const nrm = new Float32Array(n * 3);
  const off = new Float32Array(n);
  const minOff = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const i = src[k];
    const from = ins[i] ? surf.pos : snapPos;
    base[k * 3] = from[i * 3];
    base[k * 3 + 1] = from[i * 3 + 1];
    base[k * 3 + 2] = from[i * 3 + 2];
    nrm[k * 3] = surf.nrm[i * 3];
    nrm[k * 3 + 1] = surf.nrm[i * 3 + 1];
    nrm[k * 3 + 2] = surf.nrm[i * 3 + 2];
    minOff[k] = opt.offset(i);
    off[k] = minOff[k];
  }

  const { adjStart, adjList } = buildCsr(n, index);
  const w: WrapMesh = {
    count: n,
    pos: new Float32Array(n * 3),
    base,
    nrm,
    off,
    minOff,
    src: new Int32Array(src),
    index,
    adjStart,
    adjList,
  };
  refreshWrapPositions(w);
  smoothWrap(w, opt.smoothPasses, opt.maxBridge ?? 0.03);
  return w;
}

/** Recalcula as posições depois de alterar `off`. */
export function refreshWrapPositions(w: WrapMesh) {
  for (let k = 0; k < w.count; k++) {
    w.pos[k * 3] = w.base[k * 3] + w.nrm[k * 3] * w.off[k];
    w.pos[k * 3 + 1] = w.base[k * 3 + 1] + w.nrm[k * 3 + 1] * w.off[k];
    w.pos[k * 3 + 2] = w.base[k * 3 + 2] + w.nrm[k * 3 + 2] * w.off[k];
  }
}

/* ------------------------------------------------------------------ */
/* Bordas (gola, barra, punhos, elástico)                               */
/* ------------------------------------------------------------------ */

export function findBoundaryLoops(index: ArrayLike<number>, vcount: number): number[][] {
  const edgeCount = new Map<number, number>();
  const key = (a: number, b: number) => (a < b ? a * vcount + b : b * vcount + a);
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t];
    const b = index[t + 1];
    const c = index[t + 2];
    for (const k of [key(a, b), key(b, c), key(c, a)]) edgeCount.set(k, (edgeCount.get(k) ?? 0) + 1);
  }
  const adj = new Map<number, number[]>();
  for (const [k, c] of edgeCount) {
    if (c !== 1) continue;
    const a = Math.floor(k / vcount);
    const b = k % vcount;
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a)!.push(b);
    adj.get(b)!.push(a);
  }

  const used = new Set<number>();
  const loops: number[][] = [];
  for (const start of adj.keys()) {
    for (const first of adj.get(start)!) {
      if (used.has(key(start, first))) continue;
      const loop = [start];
      used.add(key(start, first));
      let cur = first;
      let guard = 0;
      while (cur !== start && guard++ < 20000) {
        loop.push(cur);
        const next = adj.get(cur)!.find((x) => !used.has(key(cur, x)));
        if (next === undefined) break;
        used.add(key(cur, next));
        cur = next;
      }
      if (cur === start && loop.length >= 6) loops.push(loop);
    }
  }
  return loops;
}

export interface LoopInfo {
  idx: number[];
  points: THREE.Vector3[];
  centroid: THREE.Vector3;
}

export function loopInfo(loop: number[], pos: ArrayLike<number>): LoopInfo {
  const points = loop.map((k) => new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]));
  const centroid = new THREE.Vector3();
  for (const p of points) centroid.add(p);
  centroid.divideScalar(points.length);
  return { idx: loop, points, centroid };
}

/** Normal de Newell de um contorno, orientada para "fora" da peça (afastando-se de `garmentCenter`). */
export function loopAxis(points: THREE.Vector3[], centroid: THREE.Vector3, garmentCenter: THREE.Vector3) {
  const n = new THREE.Vector3();
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    n.x += (a.y - b.y) * (a.z + b.z);
    n.y += (a.z - b.z) * (a.x + b.x);
    n.z += (a.x - b.x) * (a.y + b.y);
  }
  if (n.lengthSq() < 1e-12) n.set(0, 1, 0);
  n.normalize();
  if (n.dot(centroid.clone().sub(garmentCenter)) < 0) n.negate();
  return n;
}

export interface BandRing {
  /** deslocamento ao longo do eixo do contorno (positivo = além da borda) */
  a: number;
  /** deslocamento radial (positivo = para fora) */
  r: number;
}

/** Faixa costurada ao longo de um contorno (gola, punho, barra, elástico). */
export function buildLoopBand(
  rawPoints: THREE.Vector3[],
  axis: THREE.Vector3,
  rings: BandRing[],
  smoothPasses = 3,
): THREE.BufferGeometry {
  let pts = rawPoints.map((p) => p.clone());
  const m = pts.length;
  for (let pass = 0; pass < smoothPasses; pass++) {
    pts = pts.map((p, i) =>
      p
        .clone()
        .multiplyScalar(0.5)
        .addScaledVector(pts[(i - 1 + m) % m], 0.25)
        .addScaledVector(pts[(i + 1) % m], 0.25),
    );
  }
  const center = new THREE.Vector3();
  for (const p of pts) center.add(p);
  center.divideScalar(m);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let k = 0; k < rings.length; k++) {
    for (let j = 0; j <= m; j++) {
      const p = pts[j % m];
      const radial = p.clone().sub(center);
      radial.addScaledVector(axis, -radial.dot(axis));
      if (radial.lengthSq() < 1e-10) radial.set(1, 0, 0);
      radial.normalize();
      const q = p.clone().addScaledVector(axis, rings[k].a).addScaledVector(radial, rings[k].r);
      positions.push(q.x, q.y, q.z);
      uvs.push(j / m, k / Math.max(1, rings.length - 1));
    }
  }
  const stride = m + 1;
  for (let k = 0; k < rings.length - 1; k++) {
    for (let j = 0; j < m; j++) {
      const a = k * stride + j;
      const b = a + stride;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* ------------------------------------------------------------------ */
/* Geometria final com UV cilíndrico (frente = u 0.75)                  */
/* ------------------------------------------------------------------ */

export function buildCylindricalGeometry(
  pos: ArrayLike<number>,
  vcount: number,
  index: number[],
  uvOf: (x: number, y: number, z: number) => [number, number],
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  for (let k = 0; k < vcount; k++) {
    const x = pos[k * 3];
    const y = pos[k * 3 + 1];
    const z = pos[k * 3 + 2];
    positions.push(x, y, z);
    const [u, v] = uvOf(x, y, z);
    uvs.push(u, v);
  }

  // Corrige a costura do mapeamento cilíndrico (triângulos que cruzam u=0/1)
  const dupMap = new Map<number, number>();
  const outIndex = index.slice();
  for (let t = 0; t < outIndex.length; t += 3) {
    const us = [uvs[outIndex[t] * 2], uvs[outIndex[t + 1] * 2], uvs[outIndex[t + 2] * 2]];
    if (Math.max(...us) - Math.min(...us) <= 0.5) continue;
    for (let c = 0; c < 3; c++) {
      const vi = outIndex[t + c];
      if (uvs[vi * 2] >= 0.5) continue;
      let dup = dupMap.get(vi);
      if (dup === undefined) {
        dup = positions.length / 3;
        positions.push(positions[vi * 3], positions[vi * 3 + 1], positions[vi * 3 + 2]);
        uvs.push(uvs[vi * 2] + 1, uvs[vi * 2 + 1]);
        dupMap.set(vi, dup);
      }
      outIndex[t + c] = dup;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(outIndex);
  // vértice de saída -> vértice original (duplicatas da costura apontam para a origem)
  const sourceIndex = new Int32Array(positions.length / 3);
  for (let k = 0; k < vcount; k++) sourceIndex[k] = k;
  for (const [orig, dup] of dupMap) sourceIndex[dup] = orig;
  geo.userData.sourceIndex = sourceIndex;
  geo.computeVertexNormals();
  // Suaviza normais através das duplicatas da costura
  if (dupMap.size) {
    const nAttr = geo.attributes.normal as THREE.BufferAttribute;
    for (const [orig, dup] of dupMap) {
      const nx = nAttr.getX(orig) + nAttr.getX(dup);
      const ny = nAttr.getY(orig) + nAttr.getY(dup);
      const nz = nAttr.getZ(orig) + nAttr.getZ(dup);
      const len = Math.hypot(nx, ny, nz) || 1;
      nAttr.setXYZ(orig, nx / len, ny / len, nz / len);
      nAttr.setXYZ(dup, nx / len, ny / len, nz / len);
    }
    nAttr.needsUpdate = true;
  }
  return geo;
}
