import * as THREE from "three";
import type { BodyMeasurements, FitEvaluation, GarmentType } from "@/lib/mannequin";
import { BodySlices, heatmapHex, STANDARD_TEE_COLOR } from "./garments";
import { buildPoloDetails, buildStyleOverlays, styledVertexColor, type StyleContext } from "./styles";
import { clamp, lerp, smoothstep, type BodySurface } from "./wrap";

/**
 * Camiseta básica real (MakeHuman "T-shirt basic", CC0) carregada de /manequins/camiseta-basica-*.glb.
 * O .glb já vem preso à malha do corpo (mesmos morph targets), então acompanha o biotipo.
 * Aqui ajustamos a peça ao TAMANHO escolhido: folga/aperto, comprimento (sobe quando apertada) e manga.
 */

export interface ShirtTextures {
  diffuse: THREE.Texture | null;
  bump: THREE.Texture | null;
}

export interface TemplateShirtParams {
  template: THREE.Mesh;
  weights: number[];
  xzScale: number;
  hScale: number;
  yOffset: number;
  surf: BodySurface;
  body: BodyMeasurements;
  fit: FitEvaluation;
  showHeatmap: boolean;
  textures: ShirtTextures;
  /** cor escolhida pelo cliente (hex); padrão: azul da marca */
  color?: string;
  /** tipo de peça: define acabamentos (gola polo, faixas refletivas, recortes...) */
  style?: GarmentType;
}

export function buildTemplateShirt(p: TemplateShirtParams): THREE.Group {
  const { template, weights, xzScale, hScale, yOffset, surf: s, body, fit, showHeatmap, textures } = p;
  const style: GarmentType = p.style ?? "camiseta";
  const g = fit.garment;
  const group = new THREE.Group();

  const src = template.geometry;
  const posAttr = src.attributes.position as THREE.BufferAttribute;
  const morphs = (src.morphAttributes.position ?? []) as THREE.BufferAttribute[];
  const n = posAttr.count;

  // 1) Posição da camiseta já deformada pelo biotipo (mesmos morphs do corpo)
  const P = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    let x = posAttr.getX(i);
    let y = posAttr.getY(i);
    let z = posAttr.getZ(i);
    for (let mi = 0; mi < weights.length; mi++) {
      const w = weights[mi];
      const m = morphs[mi];
      if (!w || !m) continue;
      x += m.getX(i) * w;
      y += m.getY(i) * w;
      z += m.getZ(i) * w;
    }
    P[i * 3] = x * xzScale;
    P[i * 3 + 1] = y * hScale + yOffset;
    P[i * 3 + 2] = z * xzScale;
  }

  // 2) Cada vértice da camiseta herda a classificação (tronco/manga) do ponto mais próximo do corpo
  const cand: number[] = [];
  for (let i = 0; i < s.topo.count; i++) {
    if (s.pos[i * 3 + 1] > s.crotchY - 0.1) cand.push(i);
  }
  const near = new Int32Array(n);
  for (let k = 0; k < n; k++) {
    const x = P[k * 3];
    const y = P[k * 3 + 1];
    const z = P[k * 3 + 2];
    let best = Infinity;
    let bi = 0;
    for (const i of cand) {
      const dx = s.pos[i * 3] - x;
      const dy = s.pos[i * 3 + 1] - y;
      const dz = s.pos[i * 3 + 2] - z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < best) {
        best = d;
        bi = i;
      }
    }
    near[k] = bi;
  }
  const isSleeve = (k: number) => s.armSide[near[k]] !== 0;

  // Medidas naturais da peça modelada
  const topY = lerp(s.shoulderY, s.neckY, 0.3);
  const hullTop = s.shoulderY - 0.15;
  let hem0 = Infinity;
  let sleeve0 = 0;
  for (let k = 0; k < n; k++) {
    if (isSleeve(k)) sleeve0 = Math.max(sleeve0, s.armS[near[k]]);
    else hem0 = Math.min(hem0, P[k * 3 + 1]);
  }
  const minHem = lerp(s.hipY, s.kneeY, 0.45);
  const slices = new BodySlices(s, Math.min(minHem, hem0) - 0.03, hullTop + 0.02);

  // Perímetro natural da camiseta na altura do peito (contorno convexo dos vértices do tronco)
  const chestY = hullTop - 0.02;
  const ring: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    if (isSleeve(k) || Math.abs(P[k * 3 + 1] - chestY) > 0.025) continue;
    ring.push([P[k * 3], P[k * 3 + 2] - s.centerZ(chestY)]);
  }
  const G0 = Math.max(0.5, hullPerimeter(ring));

  // 3) Tamanho escolhido: circunferência real da peça (largura plana x 2)
  const G = (g.widthCm * 2) / 100;
  let stretch = Math.max(1, body.chest / 100 / G);
  for (let y = Math.max(minHem, s.crotchY + 0.1); y <= hullTop; y += 0.02) {
    stretch = Math.max(stretch, slices.perimeter(y) / G);
  }
  // Apertada: o tecido estica na horizontal e "sobe" (fica curta)
  const lenM = g.heightCm / 100 / (1 + 1.15 * (stretch - 1));
  let hemY = Math.max(minHem, topY - Math.max(lenM, (g.heightCm / 100) * 0.62));
  while (hemY < hullTop - 0.2 && slices.perimeter(hemY) > G * 1.1) hemY += 0.01;

  const sleeveCm = g.sleeveCm > 35 ? 21 : g.sleeveCm;
  const sleeveTarget = clamp(sleeveCm / 100 / (1 + 0.8 * (stretch - 1)), 0.08, s.armLen * 0.5);
  const sleeveK = sleeve0 > 0.02 ? sleeveTarget / sleeve0 : 1;
  const radialDelta = ((G - G0) / (Math.PI * 2)) * 0.85;
  const armEase = clamp(radialDelta * 0.35, -0.01, 0.018);

  // Mapeamento vertical: do peito para baixo a peça estica/encolhe até a barra desejada.
  // A barra original é curva; medimos a borda inferior por ângulo para deixar a barra reta (como a peça real).
  const anchorY = hullTop;
  const BINS = 16;
  const angleBin = (x: number, y: number, z: number) => {
    let a = Math.atan2(x, z - s.centerZ(y)) / (Math.PI * 2);
    if (a < 0) a += 1;
    return a * BINS;
  };
  const bottom = new Float32Array(BINS).fill(Infinity);
  for (let k = 0; k < n; k++) {
    if (isSleeve(k) || P[k * 3 + 1] > anchorY - 0.06) continue;
    const b = Math.floor(angleBin(P[k * 3], P[k * 3 + 1], P[k * 3 + 2])) % BINS;
    bottom[b] = Math.min(bottom[b], P[k * 3 + 1]);
  }
  // setores sem vértice ou muito altos não podem gerar esticamento extremo
  for (let b = 0; b < BINS; b++) bottom[b] = Number.isFinite(bottom[b]) ? Math.min(bottom[b], hem0 + 0.08) : hem0;
  for (let pass = 0; pass < 2; pass++) {
    const prev = Float32Array.from(bottom);
    for (let b = 0; b < BINS; b++) {
      bottom[b] = (prev[(b - 1 + BINS) % BINS] + 2 * prev[b] + prev[(b + 1) % BINS]) / 4;
    }
  }
  const bottomAt = (x: number, y: number, z: number) => {
    const f = angleBin(x, y, z);
    const b0 = Math.floor(f) % BINS;
    const b1 = (b0 + 1) % BINS;
    return lerp(bottom[b0], bottom[b1], f - Math.floor(f));
  };

  const out = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) {
    let x = P[k * 3];
    let y = P[k * 3 + 1];
    let z = P[k * 3 + 2];
    const bi = near[k];
    if (isSleeve(k)) {
      // Manga: comprimento ao longo do braço + folga/aperto em torno do braço
      const sv = s.armS[bi];
      const shift = sv * (sleeveK - 1);
      const f = smoothstep(0, 0.06, sv);
      x += s.armTan[bi * 3] * shift * f;
      y += s.armTan[bi * 3 + 1] * shift * f;
      z += s.armTan[bi * 3 + 2] * shift * f;
      const e = armEase * smoothstep(0.02, 0.08, sv);
      x += s.nrm[bi * 3] * e;
      y += s.nrm[bi * 3 + 1] * e;
      z += s.nrm[bi * 3 + 2] * e;
      // nunca dentro do braço
      const bx = s.pos[bi * 3];
      const by = s.pos[bi * 3 + 1];
      const bz = s.pos[bi * 3 + 2];
      const along = (x - bx) * s.nrm[bi * 3] + (y - by) * s.nrm[bi * 3 + 1] + (z - bz) * s.nrm[bi * 3 + 2];
      if (along < 0.004) {
        const fix = 0.004 - along;
        x += s.nrm[bi * 3] * fix;
        y += s.nrm[bi * 3 + 1] * fix;
        z += s.nrm[bi * 3 + 2] * fix;
      }
    } else {
      if (y < anchorY) {
        const b = Math.min(anchorY - 0.05, bottomAt(x, y, z));
        y = anchorY - (anchorY - y) * ((anchorY - hemY) / (anchorY - b));
      }
      // Folga horizontal (peça maior = solta; menor = colada), nunca dentro do corpo
      const cz = s.centerZ(y);
      const dz = z - cz;
      const r = Math.hypot(x, dz) || 1;
      const ux = x / r;
      const uz = dz / r;
      const fade = 1 - smoothstep(hullTop, hullTop + 0.08, y);
      let r2 = r + radialDelta * fade;
      if (y <= hullTop + 0.02) {
        const bodyR = slices.radius(Math.min(y, hullTop), ux, uz, r);
        r2 = Math.max(r2, bodyR + 0.0045);
      } else {
        r2 = Math.max(r2, r - 0.002);
      }
      x = ux * r2;
      z = cz + uz * r2;
    }
    out[k * 3] = x;
    out[k * 3 + 1] = y;
    out[k * 3 + 2] = z;
  }

  // 4) Colisão final: nenhum ponto do tecido pode ficar dentro da pele (empurra pela normal do corpo)
  const bodyCand: number[] = [];
  for (let i = 0; i < s.topo.count; i++) {
    const y = s.pos[i * 3 + 1];
    if (y > s.crotchY - 0.35 && y < s.neckY + 0.02 && (s.armSide[i] === 0 || s.armS[i] < 0.4)) bodyCand.push(i);
  }
  for (let pass = 0; pass < 2; pass++) {
    for (let k = 0; k < n; k++) {
      const x = out[k * 3];
      const y = out[k * 3 + 1];
      const z = out[k * 3 + 2];
      let best = Infinity;
      let bi = -1;
      for (const i of bodyCand) {
        const dy = s.pos[i * 3 + 1] - y;
        if (dy > 0.06 || dy < -0.06) continue;
        const dx = s.pos[i * 3] - x;
        const dz = s.pos[i * 3 + 2] - z;
        const d = dx * dx + dy * dy + dz * dz;
        if (d < best) {
          best = d;
          bi = i;
        }
      }
      if (bi < 0) continue;
      const nx = s.nrm[bi * 3];
      const ny = s.nrm[bi * 3 + 1];
      const nz = s.nrm[bi * 3 + 2];
      const along = (x - s.pos[bi * 3]) * nx + (y - s.pos[bi * 3 + 1]) * ny + (z - s.pos[bi * 3 + 2]) * nz;
      // por cima da cueca/short na região do quadril
      // malha da camiseta é mais grossa que a do corpo: folga extra no busto para nada "furar" o tecido
      const bust = !isSleeve(k) && nz > 0.45 && y > hullTop - 0.24 && y < hullTop + 0.04;
      const minGap = y < s.hipY + 0.18 ? 0.02 : isSleeve(k) ? 0.008 : bust ? 0.016 : 0.007;
      if (along < minGap) {
        const fix = minGap - along;
        out[k * 3] += nx * fix;
        out[k * 3 + 1] += ny * fix;
        out[k * 3 + 2] += nz * fix;
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(out, 3));
  if (src.attributes.uv) geo.setAttribute("uv", src.attributes.uv.clone());
  if (src.index) geo.setIndex(src.index.clone());
  geo.computeVertexNormals();

  // Cor: a escolhida pelo cliente com os acabamentos do tipo de peça, ou mapa de calor por altura
  const colors = new Float32Array(n * 3);
  const metric = (key: string) => fit.metrics.find((m) => m.key === key)?.normalizedDelta ?? 0;
  const heat = [
    new THREE.Color(heatmapHex(metric("shoulders"))),
    new THREE.Color(heatmapHex(metric("chest"))),
    new THREE.Color(heatmapHex(metric("waist"))),
    new THREE.Color(heatmapHex(metric("length"))),
  ];
  const base = new THREE.Color(p.color || STANDARD_TEE_COLOR);
  const styleCtx: StyleContext = { style, base, hullTop, hemY, neckZ: s.neckZ, centerZ: s.centerZ, sleeveLen: sleeveTarget };
  const c = new THREE.Color();
  for (let k = 0; k < n; k++) {
    if (showHeatmap) {
      const t = isSleeve(k) ? 0 : clamp((topY - out[k * 3 + 1]) / Math.max(0.1, topY - hemY), 0, 1) * 3;
      const i0 = Math.min(2, Math.floor(t));
      c.copy(heat[i0]).lerp(heat[i0 + 1], t - i0);
    } else {
      styledVertexColor(styleCtx, c, out[k * 3], out[k * 3 + 1], out[k * 3 + 2], {
        isSleeve: isSleeve(k),
        s: s.armS[near[k]] * sleeveK,
      });
    }
    colors[k * 3] = c.r;
    colors[k * 3 + 1] = c.g;
    colors[k * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.MeshPhysicalMaterial({
    // cor sólida: só o relevo da malha vem da textura (o mapa de cor tem contornos claros nas costuras)
    color: 0xffffff,
    bumpMap: textures.bump,
    bumpScale: 2.2,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0,
    sheen: 0.6,
    sheenRoughness: 0.75,
    sheenColor: new THREE.Color(0xffffff).multiplyScalar(0.3),
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = "TShirt";
  group.add(mesh);

  if (style === "polo" && !showHeatmap) {
    group.add(buildPoloDetails(out, n, (k) => !isSleeve(k), s, base));
  }
  if (!showHeatmap) {
    group.add(
      buildStyleOverlays({
        style,
        pos: out,
        count: n,
        sleeveS: (k) => (isSleeve(k) ? s.armS[near[k]] * sleeveK : -1),
        sleeveSide: (k) => s.armSide[near[k]],
        armTangent: (k) => new THREE.Vector3(s.armTan[near[k] * 3], s.armTan[near[k] * 3 + 1], s.armTan[near[k] * 3 + 2]),
        base,
        hullTop,
        hemY,
        sleeveLen: sleeveTarget,
      }),
    );
  }

  // Extremidades reais da peça já vestida (para cotas de medida e recorte da roupa íntima)
  let hemMinX = Infinity;
  let hemMaxX = -Infinity;
  let hemFrontZ = -Infinity;
  let torsoMaxX = 0;
  for (let k = 0; k < n; k++) {
    if (isSleeve(k)) continue;
    const x = out[k * 3];
    const y = out[k * 3 + 1];
    const z = out[k * 3 + 2];
    if (y < hullTop) torsoMaxX = Math.max(torsoMaxX, Math.abs(x));
    if (y < hemY + 0.03) {
      hemMinX = Math.min(hemMinX, x);
      hemMaxX = Math.max(hemMaxX, x);
      hemFrontZ = Math.max(hemFrontZ, z);
    }
  }
  const seam = (side: number): THREE.Vector3 => {
    let best: THREE.Vector3 | null = null;
    for (let k = 0; k < n; k++) {
      if (!isSleeve(k) || Math.sign(out[k * 3]) !== side || s.armS[near[k]] > 0.035) continue;
      if (!best || out[k * 3 + 1] > best.y) best = new THREE.Vector3(out[k * 3], out[k * 3 + 1], out[k * 3 + 2]);
    }
    return best ?? new THREE.Vector3(side * s.shoulderAbsX, s.shoulderY + 0.03, s.neckZ);
  };
  const info: ShirtGeometryInfo = {
    topY,
    hemY,
    hemMinX: Number.isFinite(hemMinX) ? hemMinX : -0.2,
    hemMaxX: Number.isFinite(hemMaxX) ? hemMaxX : 0.2,
    hemFrontZ: Number.isFinite(hemFrontZ) ? hemFrontZ : 0.12,
    torsoMaxX,
    shoulderL: seam(1),
    shoulderR: seam(-1),
    neckZ: s.neckZ,
  };
  group.userData.shirtInfo = info;
  return group;
}

export interface ShirtGeometryInfo {
  topY: number;
  hemY: number;
  hemMinX: number;
  hemMaxX: number;
  hemFrontZ: number;
  torsoMaxX: number;
  shoulderL: THREE.Vector3;
  shoulderR: THREE.Vector3;
  neckZ: number;
}

function hullPerimeter(points: [number, number][]) {
  if (points.length < 3) return 0;
  const pts = points.slice().sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]));
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (const q of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: [number, number][] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const q = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  upper.pop();
  lower.pop();
  const hull = lower.concat(upper);
  let per = 0;
  for (let j = 0; j < hull.length; j++) {
    const a = hull[j];
    const b = hull[(j + 1) % hull.length];
    per += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return per;
}
