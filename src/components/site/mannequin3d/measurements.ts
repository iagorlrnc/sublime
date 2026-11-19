import * as THREE from "three";
import type { ShirtGeometryInfo } from "./templateShirt";

/**
 * Cotas de medida desenhadas sobre a camiseta vestida (comprimento, largura da base e ombro),
 * com os valores reais da tabela de medidas cadastrada pelo administrador.
 */

export interface ShirtMeasureValues {
  size: string;
  heightCm: number;
  widthCm: number;
  shoulderCm: number;
  shoulderEstimated: boolean;
}

const LINE_COLOR = 0x7dd3fc;

function pillSprite(title: string, value: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext("2d")!;
  const r = 44;
  ctx.fillStyle = "rgba(7,11,24,0.86)";
  ctx.beginPath();
  ctx.roundRect(6, 6, 500, 148, r);
  ctx.fill();
  ctx.strokeStyle = "rgba(125,211,252,0.85)";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#93c5fd";
  ctx.font = "700 40px Inter, Arial, sans-serif";
  ctx.fillText(title.toUpperCase(), 256, 62);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 58px Inter, Arial, sans-serif";
  ctx.fillText(value, 256, 126);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, fog: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.27, 0.084, 1);
  sprite.renderOrder = 20;
  return sprite;
}

/** Linha de cota com traços nas pontas. */
function dimension(a: THREE.Vector3, b: THREE.Vector3, tickDir: THREE.Vector3) {
  const t = tickDir.clone().normalize().multiplyScalar(0.018);
  const pts = [a, b, a.clone().add(t), a.clone().sub(t), b.clone().add(t), b.clone().sub(t)];
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = new THREE.LineBasicMaterial({ color: LINE_COLOR, depthTest: false, transparent: true, opacity: 0.95 });
  const lines = new THREE.LineSegments(geo, mat);
  lines.renderOrder = 19;
  return lines;
}

export function buildShirtMeasurements(info: ShirtGeometryInfo, v: ShirtMeasureValues): THREE.Group {
  const group = new THREE.Group();
  group.name = "ShirtMeasurements";
  const frontZ = info.hemFrontZ + 0.03;

  // Comprimento (ponto alto do ombro até a barra), na lateral da peça
  const sideX = info.torsoMaxX + 0.08; // lado oposto à régua de altura
  const hTop = new THREE.Vector3(sideX, info.topY, frontZ - 0.04);
  const hBottom = new THREE.Vector3(sideX, info.hemY, frontZ - 0.04);
  group.add(dimension(hTop, hBottom, new THREE.Vector3(1, 0, 0)));
  const guide = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(info.shoulderL.x, info.topY, frontZ - 0.04),
    hTop,
  ]);
  const dashed = new THREE.Line(
    guide,
    new THREE.LineDashedMaterial({ color: LINE_COLOR, dashSize: 0.012, gapSize: 0.01, depthTest: false, transparent: true, opacity: 0.6 }),
  );
  dashed.computeLineDistances();
  dashed.renderOrder = 19;
  group.add(dashed);
  const hLabel = pillSprite("Comprimento", `${v.heightCm} cm`);
  hLabel.position.set(sideX + 0.15, (info.topY + info.hemY) / 2, frontZ - 0.04);
  group.add(hLabel);

  // Largura da base (barra), medida plana da tabela
  const wy = info.hemY - 0.035;
  const wl = new THREE.Vector3(info.hemMinX, wy, frontZ);
  const wr = new THREE.Vector3(info.hemMaxX, wy, frontZ);
  group.add(dimension(wl, wr, new THREE.Vector3(0, 1, 0)));
  const wLabel = pillSprite("Largura", `${v.widthCm} cm`);
  wLabel.position.set(0, wy - 0.065, frontZ);
  group.add(wLabel);

  // Ombro a ombro (costura do ombro)
  const sy = Math.max(info.shoulderL.y, info.shoulderR.y) + 0.035;
  const sz = Math.max(info.shoulderL.z, info.shoulderR.z, info.neckZ) + 0.05;
  const sl = new THREE.Vector3(info.shoulderR.x, sy, sz);
  const sr = new THREE.Vector3(info.shoulderL.x, sy, sz);
  group.add(dimension(sl, sr, new THREE.Vector3(0, 1, 0)));
  const sLabel = pillSprite(v.shoulderEstimated ? "Ombro (aprox.)" : "Ombro", `${v.shoulderCm} cm`);
  sLabel.position.set(0, sy + 0.065, sz);
  group.add(sLabel);

  return group;
}
