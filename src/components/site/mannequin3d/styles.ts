import * as THREE from "three";
import type { GarmentType } from "@/lib/mannequin";
import { clamp, smoothstep, type BodySurface } from "./wrap";

/**
 * Acabamentos por tipo de peça sobre a camiseta vestida no manequim:
 *  - polo: gola dobrada + carcela com botões;
 *  - esportivo: recortes laterais e punhos em cor de contraste;
 *  - profissional: faixas refletivas no tronco e nas mangas + bolso no peito;
 *  - pesca: manga longa (construída em garments.ts) com punhos em contraste;
 *  - camiseta: lisa.
 */

export interface StyleContext {
  style: GarmentType;
  base: THREE.Color;
  /** linha do peito (topo do tronco) e barra, em coordenadas da cena */
  hullTop: number;
  hemY: number;
  neckZ: number;
  centerZ: (y: number) => number;
  sleeveLen: number;
}

const WHITE = new THREE.Color(0xffffff);
const REFLECTIVE = new THREE.Color("#d9dde3");

/** Cor de contraste legível sobre a cor da peça (escurece cores claras, clareia cores escuras). */
export function contrastOf(base: THREE.Color) {
  const lum = 0.299 * base.r + 0.587 * base.g + 0.114 * base.b;
  return lum > 0.5 ? base.clone().multiplyScalar(0.42) : base.clone().lerp(WHITE, 0.78);
}

/** Cor de um vértice da peça conforme o tipo (vértice do tronco ou da manga). */
export function styledVertexColor(
  ctx: StyleContext,
  out: THREE.Color,
  x: number,
  y: number,
  z: number,
  sleeve: { isSleeve: boolean; s: number },
) {
  out.copy(ctx.base);
  const accent = contrastOf(ctx.base);
  const front = Math.cos(Math.atan2(x, z - ctx.centerZ(y)));

  // Faixas, punhos e bolso são geometria (buildStyleOverlays); aqui só os recortes laterais
  if ((ctx.style === "esportivo" || ctx.style === "pesca") && !sleeve.isSleeve) {
    const side = 1 - Math.abs(front);
    const panel = ctx.style === "esportivo" ? accent : ctx.base.clone().multiplyScalar(0.8);
    out.lerp(panel, smoothstep(0.8, 0.9, side));
  }
}

function fabric(color: THREE.Color) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.86,
    metalness: 0,
    sheen: 0.5,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color(0xffffff).multiplyScalar(0.25),
    side: THREE.DoubleSide,
  });
}

/**
 * Gola polo dobrada + carcela com 2 botões, construídas sobre a borda do decote da peça vestida.
 * `pos` são as posições finais (cena) e `torso(k)` diz se o vértice pertence ao tronco.
 */
export function buildPoloDetails(
  pos: Float32Array,
  count: number,
  torso: (k: number) => boolean,
  s: BodySurface,
  base: THREE.Color,
): THREE.Group {
  const group = new THREE.Group();
  const BINS = 56;
  const neckTop: (THREE.Vector3 | null)[] = new Array(BINS).fill(null);
  const cz = s.neckZ;

  // Borda do decote: em cada ângulo ao redor do pescoço, o ponto mais alto do tronco perto do pescoço
  for (let k = 0; k < count; k++) {
    if (!torso(k)) continue;
    const x = pos[k * 3];
    const y = pos[k * 3 + 1];
    const z = pos[k * 3 + 2];
    if (y < s.shoulderY - 0.09 || Math.hypot(x, z - cz) > 0.16) continue;
    let a = Math.atan2(x, z - cz) / (Math.PI * 2);
    if (a < 0) a += 1;
    const b = Math.floor(a * BINS) % BINS;
    const cur = neckTop[b];
    if (!cur || y > cur.y) neckTop[b] = new THREE.Vector3(x, y, z);
  }
  if (neckTop.filter(Boolean).length < BINS * 0.6) return group;
  // Preenche setores vazios com o vizinho
  for (let pass = 0; pass < 3; pass++) {
    for (let b = 0; b < BINS; b++) {
      if (!neckTop[b]) neckTop[b] = neckTop[(b + 1) % BINS] ?? neckTop[(b - 1 + BINS) % BINS];
    }
  }
  const pts = neckTop.map((p) => p!.clone());
  // Suaviza a linha do decote
  for (let pass = 0; pass < 2; pass++) {
    const prev = pts.map((p) => p.clone());
    for (let b = 0; b < BINS; b++) {
      pts[b] = prev[(b - 1 + BINS) % BINS].clone().add(prev[b].clone().multiplyScalar(2)).add(prev[(b + 1) % BINS]).multiplyScalar(0.25);
    }
  }

  // Gola: faixa em pé + aba dobrada para fora, aberta na frente (onde fica a carcela)
  const collarColor = base.clone().multiplyScalar(0.93);
  const verts: number[] = [];
  const idx: number[] = [];
  const open = 0.075; // fração da volta aberta na frente (ângulo ~0)
  const ordered: number[] = [];
  for (let i = 0; i <= BINS; i++) {
    const t = i / BINS;
    if (t < open / 2 || t > 1 - open / 2) continue;
    ordered.push(i % BINS);
  }
  // começa logo à esquerda da abertura e dá a volta por trás
  for (const b of ordered) {
    const p = pts[b];
    const out = new THREE.Vector3(p.x, 0, p.z - cz).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    const back = clamp(-(p.z - cz) / 0.08, 0, 1); // gola um pouco mais alta atrás
    const stand = 0.022 + 0.008 * back;
    const r0 = p.clone().addScaledVector(out, 0.003);
    const r1 = p.clone().addScaledVector(up, stand).addScaledVector(out, 0.004);
    const r2 = p.clone().addScaledVector(up, stand - 0.004).addScaledVector(out, 0.016);
    const r3 = p.clone().addScaledVector(up, -0.018 - 0.006 * back).addScaledVector(out, 0.03);
    verts.push(r0.x, r0.y, r0.z, r1.x, r1.y, r1.z, r2.x, r2.y, r2.z, r3.x, r3.y, r3.z);
  }
  const rows = 4;
  for (let i = 0; i < ordered.length - 1; i++) {
    for (let r = 0; r < rows - 1; r++) {
      const a = i * rows + r;
      const b = (i + 1) * rows + r;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const collarGeo = new THREE.BufferGeometry();
  collarGeo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  collarGeo.setIndex(idx);
  collarGeo.computeVertexNormals();
  const collar = new THREE.Mesh(collarGeo, fabric(collarColor));
  collar.castShadow = true;
  collar.name = "PoloCollar";
  group.add(collar);

  // Carcela: faixa na frente, do decote até ~13 cm abaixo, seguindo a superfície da peça
  const frontNeck = pts[0];
  const placketTop = frontNeck.y - 0.004;
  const placketLen = 0.13;
  const halfW = 0.017;
  const frontZAt = (y: number) => {
    let best = -Infinity;
    for (let k = 0; k < count; k++) {
      if (!torso(k)) continue;
      if (Math.abs(pos[k * 3]) > 0.03 || Math.abs(pos[k * 3 + 1] - y) > 0.012) continue;
      best = Math.max(best, pos[k * 3 + 2]);
    }
    return Number.isFinite(best) ? best : frontNeck.z;
  };
  const pv: number[] = [];
  const pi: number[] = [];
  const steps = 8;
  const zs: number[] = [];
  for (let j = 0; j <= steps; j++) {
    const y = placketTop - (placketLen * j) / steps;
    const z = frontZAt(y) + 0.0025;
    zs.push(z);
    pv.push(-halfW, y, z, halfW, y, z);
  }
  for (let j = 0; j < steps; j++) {
    const a = j * 2;
    pi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const placketGeo = new THREE.BufferGeometry();
  placketGeo.setAttribute("position", new THREE.Float32BufferAttribute(pv, 3));
  placketGeo.setIndex(pi);
  placketGeo.computeVertexNormals();
  const placket = new THREE.Mesh(placketGeo, fabric(base.clone().multiplyScalar(0.9)));
  placket.name = "PoloPlacket";
  group.add(placket);

  const buttonMat = new THREE.MeshStandardMaterial({ color: contrastOf(base).lerp(WHITE, 0.4), roughness: 0.35, metalness: 0.05 });
  for (const f of [0.3, 0.72]) {
    const j = Math.round(f * steps);
    const button = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.0025, 16), buttonMat);
    button.rotation.x = Math.PI / 2;
    button.position.set(0, placketTop - placketLen * (j / steps), zs[j] + 0.0015);
    button.name = "PoloButton";
    group.add(button);
  }

  return group;
}

/* ------------------------------------------------------------------ */
/* Faixas e bolso em geometria (nítidos mesmo em malhas pouco densas)   */
/* ------------------------------------------------------------------ */

/**
 * Faixa (anel) ao redor de um conjunto de pontos da peça, perpendicular a `axis`:
 * para cada ângulo usa o ponto mais afastado do eixo, assim a faixa fica sempre por fora do tecido.
 */
export function ribbonAround(points: THREE.Vector3[], axis: THREE.Vector3, halfW: number, material: THREE.Material, gap = 0.0025) {
  if (points.length < 8) return null;
  const ax = axis.clone().normalize();
  const center = points.reduce((c, p) => c.add(p), new THREE.Vector3()).divideScalar(points.length);
  const u = new THREE.Vector3(1, 0, 0);
  if (Math.abs(u.dot(ax)) > 0.9) u.set(0, 0, 1);
  u.sub(ax.clone().multiplyScalar(u.dot(ax))).normalize();
  const v = ax.clone().cross(u).normalize();

  const BINS = 32;
  const rad = new Float32Array(BINS).fill(0);
  for (const p of points) {
    const d = p.clone().sub(center);
    const a = Math.atan2(d.dot(v), d.dot(u));
    const b = Math.floor(((a / (Math.PI * 2) + 1) % 1) * BINS) % BINS;
    rad[b] = Math.max(rad[b], Math.hypot(d.dot(u), d.dot(v)));
  }
  const known = Array.from(rad).filter((r) => r > 0);
  if (known.length < BINS * 0.3) return null;
  // Setores sem ponto: interpola entre os vizinhos conhecidos mais próximos
  const filled = Float32Array.from(rad);
  for (let b = 0; b < BINS; b++) {
    if (rad[b]) continue;
    let l = 1;
    while (!rad[(b - l + BINS) % BINS]) l++;
    let r = 1;
    while (!rad[(b + r) % BINS]) r++;
    filled[b] = (rad[(b - l + BINS) % BINS] * r + rad[(b + r) % BINS] * l) / (l + r);
  }
  rad.set(filled);
  for (let pass = 0; pass < 2; pass++) {
    const prev = Float32Array.from(rad);
    for (let b = 0; b < BINS; b++) rad[b] = Math.max(prev[b], (prev[(b - 1 + BINS) % BINS] + 2 * prev[b] + prev[(b + 1) % BINS]) / 4);
  }

  const pos: number[] = [];
  const idx: number[] = [];
  for (let b = 0; b <= BINS; b++) {
    const bb = b % BINS;
    const a = ((bb + 0.5) / BINS) * Math.PI * 2;
    const dir = u.clone().multiplyScalar(Math.cos(a)).add(v.clone().multiplyScalar(Math.sin(a)));
    const r = rad[bb] + gap;
    for (const side of [-1, 1]) {
      const p = center.clone().addScaledVector(dir, r).addScaledVector(ax, side * halfW);
      pos.push(p.x, p.y, p.z);
    }
  }
  for (let b = 0; b < BINS; b++) {
    const i = b * 2;
    idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  return mesh;
}

/** Material de faixa refletiva (cinza prateado com leve brilho). */
export function reflectiveMaterial() {
  return new THREE.MeshStandardMaterial({
    color: REFLECTIVE,
    roughness: 0.32,
    metalness: 0.55,
    emissive: new THREE.Color("#3a3f46"),
    side: THREE.DoubleSide,
  });
}

/**
 * Acabamentos em geometria sobre a peça vestida (posições finais em `pos`):
 *  - profissional: 2 faixas refletivas no tronco, 1 em cada manga e bolso no peito;
 *  - esportivo: punhos em cor de contraste.
 */
export function buildStyleOverlays(o: {
  style: GarmentType;
  pos: Float32Array;
  count: number;
  /** -1 = tronco; >= 0 = distância ao longo do braço (m) */
  sleeveS: (k: number) => number;
  /** lado do braço (+1 / -1) para vértices de manga */
  sleeveSide: (k: number) => number;
  armTangent: (k: number) => THREE.Vector3;
  base: THREE.Color;
  hullTop: number;
  hemY: number;
  sleeveLen: number;
}): THREE.Group {
  const group = new THREE.Group();
  const { pos, count } = o;
  const P = (k: number) => new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);

  const torsoNear = (y: number, tol: number) => {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k < count; k++) if (o.sleeveS(k) < 0 && Math.abs(pos[k * 3 + 1] - y) < tol) pts.push(P(k));
    return pts;
  };
  const sleeveNear = (side: number, sv: number, tol: number) => {
    const pts: THREE.Vector3[] = [];
    const axis = new THREE.Vector3();
    for (let k = 0; k < count; k++) {
      const s = o.sleeveS(k);
      if (s < 0 || o.sleeveSide(k) !== side || Math.abs(s - sv) > tol) continue;
      pts.push(P(k));
      axis.add(o.armTangent(k));
    }
    return { pts, axis: axis.lengthSq() > 0 ? axis.normalize() : new THREE.Vector3(side, -0.6, 0).normalize() };
  };

  if (o.style === "profissional") {
    const mat = reflectiveMaterial();
    const span = o.hullTop - o.hemY;
    for (const f of [0.24, 0.52]) {
      const band = ribbonAround(torsoNear(o.hemY + span * f, 0.035), new THREE.Vector3(0, 1, 0), 0.022, mat);
      if (band) group.add(band);
    }
    for (const side of [1, -1]) {
      const { pts, axis } = sleeveNear(side, o.sleeveLen * 0.55, 0.035);
      const band = ribbonAround(pts, axis, 0.016, mat);
      if (band) group.add(band);
    }
    group.add(buildChestPocket(pos, count, (k) => o.sleeveS(k) < 0, o.hullTop, o.base));
  }

  if (o.style === "esportivo" || o.style === "pesca") {
    const mat = new THREE.MeshPhysicalMaterial({ color: contrastOf(o.base), roughness: 0.8, side: THREE.DoubleSide });
    for (const side of [1, -1]) {
      const { pts, axis } = sleeveNear(side, o.sleeveLen - 0.022, 0.03);
      const cuff = ribbonAround(pts, axis, 0.014, mat, 0.0018);
      if (cuff) group.add(cuff);
    }
  }

  return group;
}

/** Bolso chapado no peito esquerdo de quem veste (+x), acompanhando a frente da peça. */
function buildChestPocket(pos: Float32Array, count: number, torso: (k: number) => boolean, hullTop: number, base: THREE.Color) {
  const x0 = 0.04;
  const x1 = 0.125;
  const y1 = hullTop - 0.035;
  const y0 = hullTop - 0.155;
  // Altura da frente da peça: média ponderada (gaussiana) dos vértices frontais próximos -> superfície lisa
  const front: number[] = [];
  for (let k = 0; k < count; k++) {
    if (torso(k) && pos[k * 3 + 2] > 0 && Math.abs(pos[k * 3 + 1] - (y0 + y1) / 2) < 0.15 && pos[k * 3] > -0.02 && pos[k * 3] < 0.2) front.push(k);
  }
  const zAt = (x: number, y: number) => {
    let sw = 0;
    let sz = 0;
    let maxZ = -Infinity;
    for (const k of front) {
      const d2 = (pos[k * 3] - x) ** 2 + (pos[k * 3 + 1] - y) ** 2;
      if (d2 > 0.0025) continue;
      const w = Math.exp(-d2 / 0.0004);
      sw += w;
      sz += w * pos[k * 3 + 2];
      maxZ = Math.max(maxZ, pos[k * 3 + 2]);
    }
    return sw > 0 ? Math.max(sz / sw, maxZ - 0.006) : Number.NaN;
  };
  const NX = 5;
  const NY = 6;
  const v: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= NY; j++) {
    for (let i = 0; i <= NX; i++) {
      const x = x0 + ((x1 - x0) * i) / NX;
      const y = y0 + ((y1 - y0) * j) / NY;
      const z = zAt(x, y);
      v.push(x, y, (Number.isFinite(z) ? z : 0.1) + 0.005);
    }
  }
  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i;
      idx.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const pocket = new THREE.Mesh(geo, fabric(base.clone().multiplyScalar(0.82)));
  pocket.name = "ChestPocket";
  return pocket;
}
