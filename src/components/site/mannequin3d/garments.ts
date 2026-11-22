import * as THREE from "three";
import type { BodyMeasurements, FitEvaluation, GarmentType, Gender } from "@/lib/mannequin";
import { buildStyleOverlays, styledVertexColor, type StyleContext } from "./styles";
import type { ShirtGeometryInfo } from "./templateShirt";
import {
  buildCylindricalGeometry,
  buildLoopBand,
  clamp,
  findBoundaryLoops,
  lerp,
  loopAxis,
  loopInfo,
  refreshWrapPositions,
  smoothstep,
  smoothWrap,
  wrapBody,
  type BandRing,
  type BodySurface,
  type LoopInfo,
  type WrapMesh,
} from "./wrap";

export function heatmapHex(delta: number) {
  if (delta < -0.55) return "#ef4444";
  if (delta < -0.22) return "#f59e0b";
  if (delta <= 0.42) return "#10b981";
  if (delta <= 0.72) return "#38bdf8";
  return "#3b82f6";
}

/* ------------------------------------------------------------------ */
/* Texturas                                                             */
/* ------------------------------------------------------------------ */

let knitBump: THREE.CanvasTexture | null = null;

/** Relevo de malha (tecido) compartilhado entre todas as peças. */
function getKnitBump(): THREE.CanvasTexture {
  if (knitBump) return knitBump;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, 64, 64);
  // Pontos de malha em "V" (jersey)
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const g = ctx.createLinearGradient(x, y, x + 8, y + 8);
      g.addColorStop(0, "#9a9a9a");
      g.addColorStop(1, "#666666");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 4, y + 7);
      ctx.lineTo(x + 8, y);
      ctx.lineTo(x + 4, y + 3);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(90, 70);
  tex.anisotropy = 4;
  knitBump = tex;
  return tex;
}

function fabricMaterial(opts: {
  color?: THREE.ColorRepresentation;
  map?: THREE.Texture;
  roughness?: number;
  sheen?: number;
  bumpScale?: number;
}) {
  return new THREE.MeshPhysicalMaterial({
    color: opts.map ? 0xffffff : (opts.color ?? 0xffffff),
    map: opts.map ?? null,
    roughness: opts.roughness ?? 0.82,
    metalness: 0,
    sheen: opts.sheen ?? 0.6,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(0xffffff).multiplyScalar(0.35),
    bumpMap: getKnitBump(),
    bumpScale: opts.bumpScale ?? 0.6,
    side: THREE.DoubleSide,
  });
}

/** Textura de tecido + detalhes do modelo (polo, pesca, esportivo, profissional, heatmap). */
export function createGarmentTexture(colorHex: string, showHeatmap: boolean, fit: FitEvaluation | null): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;

  const finish = (anisotropy = 4) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.anisotropy = anisotropy;
    tex.needsUpdate = true;
    return tex;
  };

  if (showHeatmap && fit) {
    const sh = fit.metrics.find((m) => m.key === "shoulders")?.normalizedDelta ?? 0;
    const ch = fit.metrics.find((m) => m.key === "chest")?.normalizedDelta ?? 0;
    const wa = fit.metrics.find((m) => m.key === "waist")?.normalizedDelta ?? 0;
    const le = fit.metrics.find((m) => m.key === "length")?.normalizedDelta ?? 0;

    // canvas y=0 -> v=1 (gola) | y=1024 -> v=0 (barra)
    const grad = ctx.createLinearGradient(0, 0, 0, 1024);
    grad.addColorStop(0.0, heatmapHex(sh));
    grad.addColorStop(0.32, heatmapHex(ch));
    grad.addColorStop(0.68, heatmapHex(wa));
    grad.addColorStop(1.0, heatmapHex(le));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 1024);
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 2;
    for (let y = 64; y < 1024; y += 96) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
    }
    return finish(1);
  }

  // Camiseta básica padronizada: cor sólida, sem estampas
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 1024, 1024);
  // Costuras laterais sutis (u = 0 e 0.5 -> laterais do corpo)
  ctx.fillStyle = "rgba(0,0,0,0.14)";
  for (const sx of [0, 510, 1020]) ctx.fillRect(sx, 0, 4, 1024);
  return finish(8);
}

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

function centerOf(pos: ArrayLike<number>, count: number) {
  const c = new THREE.Vector3();
  for (let k = 0; k < count; k++) c.add(new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]));
  return c.divideScalar(Math.max(1, count));
}

function addBand(
  group: THREE.Group,
  loop: LoopInfo,
  garmentCenter: THREE.Vector3,
  rings: BandRing[],
  material: THREE.Material,
  axisOverride?: THREE.Vector3,
) {
  const axis = axisOverride ?? loopAxis(loop.points, loop.centroid, garmentCenter);
  const mesh = new THREE.Mesh(buildLoopBand(loop.points, axis, rings), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
}

/** Peça simples (underwear / calção) definida por uma faixa de altura do tronco/pernas. */
function wrapHeightRange(
  surf: BodySurface,
  yMin: number,
  yMax: (x: number, z: number) => number,
  offset: (i: number) => number,
  passes: number,
  maxBridge: number,
  neckCut?: { y: number; r: number },
): WrapMesh | null {
  const xLimit = surf.shoulderAbsX * 1.7;
  const aboveNeck = (x: number, y: number, z: number) =>
    Boolean(neckCut && y > neckCut.y && Math.hypot(x, z - surf.neckZ) < neckCut.r);
  return wrapBody(surf, {
    inside: (i) => {
      if (surf.armSide[i] !== 0) return false;
      const x = surf.pos[i * 3];
      const y = surf.pos[i * 3 + 1];
      const z = surf.pos[i * 3 + 2];
      if (Math.abs(x) > xLimit) return false;
      return y >= yMin && y <= yMax(x, z) && !aboveNeck(x, y, z);
    },
    snap: (i, p) => {
      if (surf.armSide[i] !== 0 || Math.abs(p.x) > xLimit) return false;
      if (p.y < yMin) {
        if (yMin - p.y > 0.05) return false;
        p.y = yMin;
        return true;
      }
      const top = yMax(p.x, p.z);
      if (p.y > top) {
        if (p.y - top > 0.05) return false;
        p.y = top;
        return true;
      }
      return false;
    },
    offset,
    smoothPasses: passes,
    maxBridge,
  });
}

function meshFromWrap(w: WrapMesh, material: THREE.Material) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(w.pos, 3));
  geo.setIndex(w.index);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export interface BodyLines {
  /** altura (cena) da linha do busto/peito */
  bustY: number;
  /** cintura natural */
  waistY: number;
  /** linha do quadril */
  hipsY: number;
}

/* ------------------------------------------------------------------ */
/* Roupa íntima / base do manequim                                      */
/* ------------------------------------------------------------------ */

export interface UnderwearSet {
  bottom: THREE.Group;
  top: THREE.Group | null;
}

const UNDERWEAR_COLOR = 0x23272f;
const UNDERWEAR_TRIM = 0x1d1fd8;

export function buildUnderwear(surf: BodySurface, gender: Gender, lines: BodyLines): UnderwearSet {
  const fabric = fabricMaterial({ color: UNDERWEAR_COLOR, roughness: 0.7, sheen: 0.8, bumpScale: 0.35 });
  const trim = fabricMaterial({ color: UNDERWEAR_TRIM, roughness: 0.55, sheen: 0.5, bumpScale: 0.2 });

  // Cueca boxer (masculino) / short curto (feminino)
  const bottom = new THREE.Group();
  bottom.name = "UnderwearBottom";
  const topLine = gender === "masculino" ? lerp(lines.hipsY, lines.waistY, 0.42) : lerp(lines.hipsY, lines.waistY, 0.38);
  const legCut = surf.hipY - (surf.hipY - surf.kneeY) * (gender === "masculino" ? 0.3 : 0.24);
  const bw = wrapHeightRange(surf, legCut, () => topLine, () => 0.0026, 8, 0.008);
  if (bw) {
    bottom.add(meshFromWrap(bw, fabric));
    const center = centerOf(bw.pos, bw.count);
    const loops = findBoundaryLoops(bw.index, bw.count).map((l) => loopInfo(l, bw.pos));
    loops.sort((a, b) => b.centroid.y - a.centroid.y);
    if (loops[0]) {
      addBand(bottom, loops[0], center, [
        { a: 0.001, r: 0.0026 },
        { a: -0.034, r: 0.0026 },
      ], trim);
    }
    for (const leg of loops.slice(1)) {
      addBand(bottom, leg, center, [
        { a: 0.0005, r: 0.0016 },
        { a: -0.012, r: 0.0016 },
      ], fabric);
    }
  }

  // Top esportivo de cobertura total (feminino): cobre todo o busto em qualquer biotipo
  let top: THREE.Group | null = null;
  if (gender === "feminino") {
    top = new THREE.Group();
    top.name = "UnderwearTop";
    const built = buildTorsoGarment({
      surf,
      hemY: lines.bustY - 0.115,
      sleeveLen: 0,
      neck: { halfW: 0.092, front: 0.125, back: 0.085 },
      armholeX: surf.shoulderAbsX * 0.8,
      minOffset: 0.0032,
      looseR: () => 0,
      sleeveOffset: () => 0,
    });
    if (built) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(built.pos, 3));
      geo.setIndex(built.index);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, fabric);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      top.add(mesh);
      const center = centerOf(built.pos, built.vcount);
      const loops = findBoundaryLoops(built.index, built.vcount).map((l) => loopInfo(l, built.pos));
      loops.sort((a, b) => a.centroid.y - b.centroid.y);
      if (loops[0]) {
        addBand(top, loops[0], center, [
          { a: 0.001, r: 0.003 },
          { a: -0.032, r: 0.003 },
        ], trim, new THREE.Vector3(0, -1, 0));
      }
      for (const l of loops.slice(1)) {
        addBand(top, l, center, [
          { a: 0.001, r: 0.0018 },
          { a: -0.008, r: 0.0018 },
        ], trim);
      }
    }
  }

  return { bottom, top };
}

/* ------------------------------------------------------------------ */
/* Peça de tronco genérica (camiseta / top) ajustada ao corpo           */
/* ------------------------------------------------------------------ */

interface TorsoGarmentOptions {
  surf: BodySurface;
  /** altura final da barra (cena) */
  hemY: number;
  /** comprimento da manga a partir do ombro (0 = sem manga) */
  sleeveLen: number;
  neck: { halfW: number; front: number; back: number };
  /** regata/top: remove o ombro além deste |x| acima da axila */
  armholeX?: number;
  minOffset: number;
  /** folga radial além do contorno convexo do corpo na altura y (perímetro do corpo em m) */
  looseR: (y: number, bodyPerimeter: number) => number;
  /** offset extra da manga (s = distância do ombro) */
  sleeveOffset: (s: number) => number;
  /** offset mínimo extra sobre a cueca/short */
  overUnderwear?: number;
}

interface TorsoGarment {
  pos: number[];
  index: number[];
  vcount: number;
  topY: number;
  /** distância ao longo do braço desde o ombro (m) para vértices de manga; -1 no tronco */
  sleeveS: Float32Array;
  /** vértice do corpo de origem (-1 nos vértices extras da saia) */
  srcBody: Int32Array;
}

interface Slice {
  hull: [number, number][];
  perim: number;
}

function hullRadius(hullPts: [number, number][], dx: number, dz: number) {
  let best = 0;
  const m = hullPts.length;
  for (let j = 0; j < m; j++) {
    const [ax, az] = hullPts[j];
    const [bx, bz] = hullPts[(j + 1) % m];
    const ex = bx - ax;
    const ez = bz - az;
    const den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = (ax * ez - az * ex) / den;
    const u = (ax * dz - az * dx) / den;
    if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.max(best, t);
  }
  return best;
}

/** Fatias horizontais do corpo (contorno convexo + perímetro), usadas para caimento e folga. */
export class BodySlices {
  readonly y0: number;
  readonly step = 0.012;
  readonly slices: Slice[] = [];
  constructor(
    private s: BodySurface,
    yMin: number,
    yMax: number,
  ) {
    this.y0 = yMin;
    const n = Math.max(2, Math.ceil((yMax - yMin) / this.step) + 1);
    const xLimit = s.shoulderAbsX * 1.45;
    const buckets: [number, number][][] = Array.from({ length: n }, () => []);
    for (let i = 0; i < s.topo.count; i++) {
      if (s.armSide[i] !== 0) continue;
      const x = s.pos[i * 3];
      if (Math.abs(x) > xLimit) continue;
      const y = s.pos[i * 3 + 1];
      const bi = Math.round((y - yMin) / this.step);
      if (bi < 0 || bi >= n) continue;
      buckets[bi].push([x, s.pos[i * 3 + 2] - s.centerZ(yMin + bi * this.step)]);
    }
    for (let bi = 0; bi < n; bi++) {
      const hull = convexHull2D(buckets[bi]);
      let perim = 0;
      for (let j = 0; j < hull.length; j++) {
        const p = hull[j];
        const q = hull[(j + 1) % hull.length];
        perim += Math.hypot(q[0] - p[0], q[1] - p[1]);
      }
      this.slices.push({ hull, perim });
    }
  }
  private idx(y: number) {
    const f = clamp((y - this.y0) / this.step, 0, this.slices.length - 1);
    const i0 = Math.floor(f);
    return { i0, i1: Math.min(this.slices.length - 1, i0 + 1), t: f - i0 };
  }
  perimeter(y: number) {
    const { i0, i1, t } = this.idx(y);
    return lerp(this.slices[i0].perim, this.slices[i1].perim, t);
  }
  radius(y: number, ux: number, uz: number, fallback: number) {
    const { i0, i1, t } = this.idx(y);
    const a = this.slices[i0].hull.length > 2 ? hullRadius(this.slices[i0].hull, ux, uz) : fallback;
    const b = this.slices[i1].hull.length > 2 ? hullRadius(this.slices[i1].hull, ux, uz) : fallback;
    return lerp(a, b, t);
  }
}

function buildTorsoGarment(o: TorsoGarmentOptions, slicesIn?: BodySlices): TorsoGarment | null {
  const s = o.surf;
  const topY = lerp(s.shoulderY, s.neckY, 0.3);
  const hullTop = s.shoulderY - 0.15;
  // Acima do gancho a peça segue o corpo; abaixo dele cai reta como tecido de verdade
  const clipY = Math.max(o.hemY, s.crotchY + 0.1);
  const needsSkirt = o.hemY < clipY - 0.01;
  const slices = slicesIn ?? new BodySlices(s, Math.min(o.hemY, clipY) - 0.02, hullTop + 0.02);
  const xLimit = s.shoulderAbsX * 1.45;
  const sleeveLen = o.sleeveLen;

  const neckOpen = (x: number, y: number, z: number) => {
    if (y > topY + 0.06) return true; // cabeça / queixo
    if (y < s.shoulderY - 0.1) return false;
    const dz = z - s.neckZ;
    const ez = dz > 0 ? o.neck.front : o.neck.back;
    return (x / o.neck.halfW) ** 2 + (dz / ez) ** 2 < 1;
  };
  // Cava curva (regata/top): estreita na alça, abre suavemente até abaixo da axila
  const armholeLimit = (y: number) =>
    o.armholeX === undefined
      ? Infinity
      : lerp(o.armholeX, s.shoulderAbsX * 1.6, smoothstep(s.shoulderY - 0.035, s.shoulderY - 0.15, y));
  const armholeCut = (x: number, y: number) => Math.abs(x) > armholeLimit(y);
  const neckEllipse = (x: number, z: number) => {
    const dz = z - s.neckZ;
    const ez = dz > 0 ? o.neck.front : o.neck.back;
    return (x / o.neck.halfW) ** 2 + (dz / ez) ** 2;
  };

  const w = wrapBody(s, {
    inside: (i) => {
      const x = s.pos[i * 3];
      const y = s.pos[i * 3 + 1];
      const z = s.pos[i * 3 + 2];
      // sem manga: o início do braço (ombro/axila) conta como tronco e a cava decide o recorte
      const asTorso = s.armSide[i] !== 0 && sleeveLen <= 0 && s.armS[i] < 0.05;
      if (s.armSide[i] !== 0 && !asTorso) return sleeveLen > 0 && s.armS[i] <= sleeveLen && y > s.crotchY;
      if (y < clipY || (!asTorso && Math.abs(x) > xLimit)) return false;
      return !neckOpen(x, y, z) && !armholeCut(x, y);
    },
    snap: (i, pt) => {
      if (s.armSide[i] !== 0 && !(sleeveLen <= 0 && s.armS[i] < 0.05)) {
        if (sleeveLen <= 0) return false;
        const over = s.armS[i] - sleeveLen;
        if (over <= 0 || over > 0.06) return false;
        pt.x -= s.armTan[i * 3] * over;
        pt.y -= s.armTan[i * 3 + 1] * over;
        pt.z -= s.armTan[i * 3 + 2] * over;
        return true;
      }
      if (Math.abs(pt.x) > xLimit) return false;
      if (pt.y < clipY) {
        if (clipY - pt.y > 0.05) return false;
        pt.y = clipY;
        return true;
      }
      // Bordas limpas: leva o vértice até a linha do decote / da cava em vez de deixar dente ou furo
      if (pt.y > topY + 0.06) return false;
      if (neckOpen(pt.x, pt.y, pt.z)) {
        const e = neckEllipse(pt.x, pt.z);
        if (e < 0.45) return false;
        const k = 1 / Math.sqrt(e);
        pt.x *= k;
        pt.z = s.neckZ + (pt.z - s.neckZ) * k;
        return true;
      }
      if (armholeCut(pt.x, pt.y)) {
        const lim = armholeLimit(pt.y);
        if (Math.abs(pt.x) - lim > 0.04) return false;
        pt.x = Math.sign(pt.x) * lim;
        return true;
      }
      return false;
    },
    offset: (i) => {
      const y = s.pos[i * 3 + 1];
      if (s.armSide[i] !== 0) return o.minOffset + o.sleeveOffset(s.armS[i]);
      let off = o.minOffset;
      if (o.overUnderwear && y < s.hipY + 0.14) off = Math.max(off, o.overUnderwear);
      return off;
    },
    smoothPasses: 10,
    maxBridge: 0.03,
  });
  if (!w) return null;

  // 1) Contorno convexo de cada fatia + folga do tamanho escolhido (deslocamento horizontal)
  for (let k = 0; k < w.count; k++) {
    if (s.armSide[w.src[k]] !== 0) continue;
    const y = w.base[k * 3 + 1];
    if (y > hullTop + 0.1) continue;
    const x = w.base[k * 3];
    const dz = w.base[k * 3 + 2] - s.centerZ(y);
    const r = Math.hypot(x, dz) || 1;
    const ux = x / r;
    const uz = dz / r;
    const yy = Math.min(y, hullTop);
    const hullFade = 1 - smoothstep(hullTop - 0.06, hullTop, y);
    const looseFade = 1 - smoothstep(hullTop, hullTop + 0.1, y);
    const hr = slices.radius(yy, ux, uz, r);
    const add = Math.max(0, hr - r) * hullFade + o.looseR(yy, slices.perimeter(yy)) * looseFade;
    if (add > 0) {
      w.base[k * 3] += ux * add;
      w.base[k * 3 + 2] += uz * add;
    }
  }
  refreshWrapPositions(w);

  // 2) Caimento vertical: o tecido desce do ponto mais saliente (busto, barriga) em vez de entrar na dobra
  const bins = 72;
  const binned: number[][] = Array.from({ length: bins }, () => []);
  for (let k = 0; k < w.count; k++) {
    if (s.armSide[w.src[k]] !== 0) continue;
    const x = w.pos[k * 3];
    const y = w.pos[k * 3 + 1];
    if (y > s.shoulderY - 0.06) continue;
    const theta = Math.atan2(x, w.pos[k * 3 + 2] - s.centerZ(y));
    const a = Math.abs(theta);
    if (a > Math.PI * 0.3 && a < Math.PI * 0.7 && y > s.shoulderY - 0.17) continue;
    binned[Math.min(bins - 1, Math.floor(((theta + Math.PI) / (Math.PI * 2)) * bins))].push(k);
  }
  const push = new Float32Array(w.count);
  for (const bin of binned) {
    bin.sort((p, q) => w.pos[q * 3 + 1] - w.pos[p * 3 + 1]);
    let env = -Infinity;
    let prevY = 0;
    for (const k of bin) {
      const x = w.pos[k * 3];
      const y = w.pos[k * 3 + 1];
      const r = Math.hypot(x, w.pos[k * 3 + 2] - s.centerZ(y));
      const slope = y < s.hipY + 0.12 ? 0.12 : 0.4;
      env = Math.max(r, env - slope * (prevY - y));
      prevY = y;
      if (env > r + 1e-4) push[k] = Math.min(env - r, 0.08);
    }
  }
  const relaxed = new Float32Array(w.count);
  for (let pass = 0; pass < 8; pass++) {
    for (let k = 0; k < w.count; k++) {
      const a0 = w.adjStart[k];
      const e = w.adjStart[k + 1];
      let sum = 0;
      for (let j = a0; j < e; j++) sum += push[w.adjList[j]];
      const avg = e > a0 ? sum / (e - a0) : push[k];
      relaxed[k] = Math.max(push[k] * 0.96, push[k] * 0.4 + avg * 0.6);
    }
    push.set(relaxed);
  }
  for (let k = 0; k < w.count; k++) {
    if (push[k] < 1e-5) continue;
    const y = w.base[k * 3 + 1];
    const x = w.base[k * 3];
    const dz = w.base[k * 3 + 2] - s.centerZ(y);
    const r = Math.hypot(x, dz) || 1;
    w.base[k * 3] += (x / r) * push[k];
    w.base[k * 3 + 2] += (dz / r) * push[k];
  }
  refreshWrapPositions(w);
  smoothWrap(w, 10, 0.02);

  const pos: number[] = Array.from(w.pos);
  const index = w.index.slice();
  let vcount = w.count;

  // 3) Abaixo do gancho: tecido cai reto até a barra, por fora de glúteos e coxas
  if (needsSkirt) {
    const cz0 = s.centerZ(clipY);
    const loops = findBoundaryLoops(w.index, w.count)
      .map((l) => loopInfo(l, w.pos))
      .filter((l) => Math.abs(l.centroid.x) < 0.12 && l.centroid.y < s.hipY + 0.15);
    loops.sort((p, q) => p.centroid.y - q.centroid.y);
    const hem = loops[0];
    if (hem) {
      const ang = (k: number) => Math.atan2(w.pos[k * 3 + 2] - cz0, w.pos[k * 3]);
      const ring0 = Array.from(new Set(hem.idx)).sort((p, q) => ang(p) - ang(q));
      const m = ring0.length;
      const dirs = ring0.map((k) => {
        const dx = w.pos[k * 3];
        const dz = w.pos[k * 3 + 2] - cz0;
        const l = Math.hypot(dx, dz) || 1;
        return [dx / l, dz / l] as const;
      });
      let rad = ring0.map((k) => Math.hypot(w.pos[k * 3], w.pos[k * 3 + 2] - cz0));
      const span = clipY - o.hemY;
      const K = Math.max(3, Math.ceil(span / 0.018));
      let prevRing = ring0;
      for (let kk = 1; kk <= K; kk++) {
        const t = kk / K;
        const y = lerp(clipY, o.hemY, t);
        const per = slices.perimeter(y);
        const loose = o.looseR(y, per);
        // nunca menor que o anel acima (tecido não entra), nunca dentro de glúteos/coxas
        rad = rad.map((r, j) => {
          const body = slices.radius(y, dirs[j][0], dirs[j][1], r) + o.minOffset + 0.003 + loose;
          return Math.max(r, body);
        });
        // suaviza o contorno (convexo, sem bicos)
        for (let pass = 0; pass < 2; pass++) {
          rad = rad.map((r, j) => Math.max(r, (rad[(j - 1 + m) % m] + 2 * r + rad[(j + 1) % m]) / 4));
        }
        const ring: number[] = [];
        for (let j = 0; j < m; j++) {
          ring.push(vcount++);
          pos.push(dirs[j][0] * rad[j], y, cz0 + dirs[j][1] * rad[j]);
        }
        const a = new THREE.Vector3(pos[prevRing[0] * 3], pos[prevRing[0] * 3 + 1], pos[prevRing[0] * 3 + 2]);
        const b = new THREE.Vector3(pos[prevRing[1] * 3], pos[prevRing[1] * 3 + 1], pos[prevRing[1] * 3 + 2]);
        const d = new THREE.Vector3(pos[ring[0] * 3], pos[ring[0] * 3 + 1], pos[ring[0] * 3 + 2]);
        const nrm = b.clone().sub(a).cross(d.clone().sub(a));
        const flip = nrm.dot(new THREE.Vector3(a.x, 0, a.z - cz0)) < 0;
        for (let j = 0; j < m; j++) {
          const p0 = prevRing[j];
          const p1 = prevRing[(j + 1) % m];
          const q0 = ring[j];
          const q1 = ring[(j + 1) % m];
          if (!flip) index.push(p0, p1, q0, p1, q1, q0);
          else index.push(p0, q0, p1, p1, q0, q1);
        }
        prevRing = ring;
      }
    }
  }

  const sleeveS = new Float32Array(vcount).fill(-1);
  const srcBody = new Int32Array(vcount).fill(-1);
  for (let k = 0; k < w.count; k++) {
    const bi = w.src[k];
    srcBody[k] = bi;
    if (s.armSide[bi] !== 0 && s.armS[bi] >= 0.05) sleeveS[k] = s.armS[bi];
  }
  return { pos, index, vcount, topY, sleeveS, srcBody };
}

/* ------------------------------------------------------------------ */
/* Camiseta básica padronizada (mesma peça para todos os produtos)      */
/* ------------------------------------------------------------------ */

export const STANDARD_TEE_COLOR = "#1d4ed8";

export interface ShirtParams {
  surf: BodySurface;
  body: BodyMeasurements;
  fit: FitEvaluation;
  showHeatmap: boolean;
  /** cor escolhida pelo cliente (hex) */
  color?: string;
  /** tipo de peça (pesca = manga longa) */
  style?: GarmentType;
}

export function buildShirt(p: ShirtParams): THREE.Group {
  const { surf: s, body, fit, showHeatmap } = p;
  const style: GarmentType = p.style ?? "camiseta";
  const color = p.color || STANDARD_TEE_COLOR;
  const longSleeve = style === "pesca";
  const group = new THREE.Group();
  const g = fit.garment;

  const topY = lerp(s.shoulderY, s.neckY, 0.3);
  const hullTop = s.shoulderY - 0.15;
  const minHem = lerp(s.hipY, s.kneeY, 0.45);
  const slices = new BodySlices(s, minHem - 0.03, hullTop + 0.02);

  // Circunferência real da peça (largura plana x 2), igual do peito à barra (corte reto)
  const G = (g.widthCm * 2) / 100;

  // Peça menor que o corpo: o tecido estica na horizontal e encolhe no comprimento (sobe)
  let stretch = 1;
  for (let y = Math.max(minHem, s.crotchY + 0.1); y <= hullTop; y += 0.02) {
    stretch = Math.max(stretch, slices.perimeter(y) / G);
  }
  stretch = Math.max(stretch, (body.chest / 100) / G);
  const lenM = (g.heightCm / 100) / (1 + 1.15 * (stretch - 1));
  let hemY = Math.max(minHem, topY - Math.max(lenM, (g.heightCm / 100) * 0.62));
  // A barra não para onde o corpo é mais largo que o tecido aguenta: sobe até onde cabe
  while (hemY < hullTop - 0.2 && slices.perimeter(hemY) > G * 1.1) hemY += 0.01;

  // Manga curta (ou longa na camisa de pesca), também encurta quando a peça está apertada
  const sleeveCm = longSleeve ? (g.sleeveCm > 35 ? g.sleeveCm : 60) : g.sleeveCm > 35 ? 21 : g.sleeveCm;
  const sleeveLen = longSleeve
    ? clamp(sleeveCm / 100 / (1 + 0.4 * (stretch - 1)), 0.3, s.armLen * 0.78)
    : clamp(sleeveCm / 100 / (1 + 0.8 * (stretch - 1)), 0.09, s.armLen * 0.5);
  const armEase = clamp(((G - body.chest / 100) / (Math.PI * 2)) * 0.45, 0, 0.022);
  const tight = stretch > 1.0;

  const built = buildTorsoGarment(
    {
      surf: s,
      hemY,
      sleeveLen,
      neck: { halfW: 0.079, front: 0.1, back: 0.066 },
      minOffset: 0.0042,
      // Folga: diferença entre a circunferência da peça e a do corpo naquela altura
      looseR: (_y, per) => clamp(((G - per) / (Math.PI * 2)) * 0.8, 0, 0.07),
      sleeveOffset: (sv) => {
        const f = clamp(sv / Math.max(0.05, sleeveLen), 0, 1);
        return tight ? 0.001 : armEase + 0.01 * f * f;
      },
      overUnderwear: 0.0085,
    },
    slices,
  );
  if (!built) return group;
  const { pos, index, vcount, sleeveS, srcBody } = built;

  const geo = buildCylindricalGeometry(pos, vcount, index, (x, y, z) => {
    let a = Math.atan2(z - s.centerZ(y), x) / (Math.PI * 2);
    if (a < 0) a += 1;
    return [1 - a, clamp((y - hemY) / Math.max(0.1, topY - hemY), 0, 1)];
  });

  const styled = !showHeatmap && style !== "camiseta";
  // Peça com acabamentos: textura neutra (só costuras) e a cor vem por vértice
  const tex = createGarmentTexture(styled ? "#ffffff" : color, showHeatmap, fit);
  const shirtMat = fabricMaterial({ map: tex, roughness: 0.86, sheen: 0.7, bumpScale: 0.6 });
  if (styled) {
    // Acabamentos do tipo de peça por vértice
    const base = new THREE.Color(color);
    const ctx: StyleContext = { style, base, hullTop, hemY, neckZ: s.neckZ, centerZ: s.centerZ, sleeveLen };
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(posAttr.count * 3);
    const c = new THREE.Color();
    for (let k = 0; k < posAttr.count; k++) {
      const x = posAttr.getX(k);
      const y = posAttr.getY(k);
      const z = posAttr.getZ(k);
      const srcIdx = (geo.userData.sourceIndex as Int32Array | undefined)?.[k] ?? k;
      const sv = srcIdx < sleeveS.length ? sleeveS[srcIdx] : -1;
      styledVertexColor(ctx, c, x, y, z, { isSleeve: sv >= 0, s: Math.max(0, sv) });
      cols[k * 3] = c.r;
      cols[k * 3 + 1] = c.g;
      cols[k * 3 + 2] = c.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    shirtMat.vertexColors = true;
  }
  const shirt = new THREE.Mesh(geo, shirtMat);
  shirt.castShadow = true;
  shirt.receiveShadow = true;
  group.add(shirt);

  // Acabamentos: gola careca canelada, barra das mangas e barra inferior
  const metric = (key: string) => fit.metrics.find((m) => m.key === key)?.normalizedDelta ?? 0;
  const baseCol = new THREE.Color(color);
  const trimColor = (key: string, mul: number) =>
    showHeatmap ? new THREE.Color(heatmapHex(metric(key))) : baseCol.clone().multiplyScalar(mul);
  const collarMat = fabricMaterial({ color: trimColor("shoulders", 0.85), roughness: 0.8, bumpScale: 0.25 });
  const cuffMat = fabricMaterial({ color: trimColor("shoulders", 0.93), roughness: 0.84, bumpScale: 0.4 });
  const hemMat = fabricMaterial({ color: trimColor("length", 0.93), roughness: 0.84, bumpScale: 0.4 });

  const center = centerOf(pos, vcount);
  const loops = findBoundaryLoops(index, vcount).map((l) => loopInfo(l, pos));
  const neck = loops.filter((l) => Math.abs(l.centroid.x) < 0.1).sort((a, b) => b.centroid.y - a.centroid.y)[0];
  const hemLoop = loops
    .filter((l) => Math.abs(l.centroid.x) < 0.12 && l !== neck)
    .sort((a, b) => a.centroid.y - b.centroid.y)[0];
  const sleeves = loops.filter((l) => Math.abs(l.centroid.x) > s.shoulderAbsX * 0.9);

  if (neck) {
    addBand(group, neck, center, [
      { a: -0.006, r: 0.0022 },
      { a: 0.012, r: 0.0018 },
      { a: 0.0145, r: 0 },
      { a: 0.012, r: -0.0022 },
    ], collarMat, new THREE.Vector3(0, 1, 0));
  }
  for (const sl of sleeves) {
    addBand(group, sl, center, [
      { a: 0.0008, r: 0.0017 },
      { a: -0.024, r: 0.0017 },
    ], cuffMat);
  }
  if (hemLoop) {
    addBand(group, hemLoop, center, [
      { a: 0.0008, r: 0.0018 },
      { a: -0.026, r: 0.0018 },
    ], hemMat, new THREE.Vector3(0, -1, 0));
  }

  if (!showHeatmap) {
    group.add(
      buildStyleOverlays({
        style,
        pos: Float32Array.from(pos),
        count: vcount,
        sleeveS: (k) => sleeveS[k],
        sleeveSide: (k) => (srcBody[k] >= 0 ? s.armSide[srcBody[k]] : 0),
        armTangent: (k) => {
          const bi = Math.max(0, srcBody[k]);
          return new THREE.Vector3(s.armTan[bi * 3], s.armTan[bi * 3 + 1], s.armTan[bi * 3 + 2]);
        },
        base: new THREE.Color(color),
        hullTop,
        hemY,
        sleeveLen,
      }),
    );
  }

  // Extremidades da peça vestida (cotas de medida e recorte da roupa íntima), como na camiseta modelo
  let hemMinX = Infinity;
  let hemMaxX = -Infinity;
  let hemFrontZ = -Infinity;
  let torsoMaxX = 0;
  const seamPts: Record<1 | -1, THREE.Vector3 | null> = { 1: null, [-1]: null } as Record<1 | -1, THREE.Vector3 | null>;
  for (let k = 0; k < vcount; k++) {
    const x = pos[k * 3];
    const y = pos[k * 3 + 1];
    const z = pos[k * 3 + 2];
    if (sleeveS[k] >= 0) {
      if (sleeveS[k] < 0.08) {
        const side = (x >= 0 ? 1 : -1) as 1 | -1;
        const cur = seamPts[side];
        if (!cur || y > cur.y) seamPts[side] = new THREE.Vector3(x, y, z);
      }
      continue;
    }
    if (y < hullTop) torsoMaxX = Math.max(torsoMaxX, Math.abs(x));
    if (y < hemY + 0.03) {
      hemMinX = Math.min(hemMinX, x);
      hemMaxX = Math.max(hemMaxX, x);
      hemFrontZ = Math.max(hemFrontZ, z);
    }
  }
  const info: ShirtGeometryInfo = {
    topY,
    hemY,
    hemMinX: Number.isFinite(hemMinX) ? hemMinX : -0.2,
    hemMaxX: Number.isFinite(hemMaxX) ? hemMaxX : 0.2,
    hemFrontZ: Number.isFinite(hemFrontZ) ? hemFrontZ : 0.12,
    torsoMaxX,
    shoulderL: seamPts[1] ?? new THREE.Vector3(s.shoulderAbsX, s.shoulderY + 0.03, s.neckZ),
    shoulderR: seamPts[-1] ?? new THREE.Vector3(-s.shoulderAbsX, s.shoulderY + 0.03, s.neckZ),
    neckZ: s.neckZ,
  };
  group.userData.shirtInfo = info;

  return group;
}

/** Envoltória convexa 2D (monotone chain). */
function convexHull2D(points: [number, number][]): [number, number][] {
  if (points.length < 3) return points.slice();
  const pts = points.slice().sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]));
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: [number, number][] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}
