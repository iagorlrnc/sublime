import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * Estúdio 3D do provador: ciclorama com gradiente, piso refletivo com grade sutil,
 * barras de LED ao fundo, iluminação de estúdio e plataforma giratória com anel de LED.
 */

export const PEDESTAL_TOP_Y = 0.075;

export interface Studio {
  update: (timeSec: number) => void;
  setHeightMarker: (heightCm: number) => void;
  dispose: () => void;
}

function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext("2d")! };
}

function floorTexture() {
  const { c, ctx } = makeCanvas(2048, 2048);
  const mid = 1024;
  ctx.fillStyle = "#0a0a0a";
  ctx.fillRect(0, 0, 2048, 2048);
  // Poça de luz central
  const pool = ctx.createRadialGradient(mid, mid, 60, mid, mid, 900);
  pool.addColorStop(0, "rgba(96,125,220,0.22)");
  pool.addColorStop(0.35, "rgba(60,80,170,0.10)");
  pool.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, 2048, 2048);
  // Grade sutil (0.5 m) desvanecendo com a distância
  const pxPerM = 2048 / 14;
  for (let i = -14; i <= 14; i++) {
    const p = mid + i * pxPerM * 0.5;
    const a = Math.max(0, 0.11 - Math.abs(i) * 0.008);
    ctx.strokeStyle = `rgba(148,163,184,${a})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 2048);
    ctx.moveTo(0, p);
    ctx.lineTo(2048, p);
    ctx.stroke();
  }
  const vignette = ctx.createRadialGradient(mid, mid, 300, mid, mid, 1024);
  vignette.addColorStop(0, "rgba(10,15,29,0)");
  vignette.addColorStop(1, "rgba(10,15,29,0.85)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, 2048, 2048);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function pedestalTopTexture() {
  const { c, ctx } = makeCanvas(1024, 1024);
  const mid = 512;
  const g = ctx.createRadialGradient(mid, mid, 0, mid, mid, 512);
  g.addColorStop(0, "#232323");
  g.addColorStop(0.85, "#171717");
  g.addColorStop(1, "#0e0e0e");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 1024);
  // Acabamento escovado (anéis concêntricos finos)
  for (let r = 8; r < 512; r += 3) {
    ctx.strokeStyle = `rgba(255,255,255,${0.012 + (r % 9 === 0 ? 0.012 : 0)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(mid, mid, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Anéis guia
  for (const [r, a] of [
    [470, 0.32],
    [330, 0.12],
  ] as const) {
    ctx.strokeStyle = `rgba(96,165,250,${a})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(mid, mid, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Marcações de graus na borda
  for (let i = 0; i < 72; i++) {
    const ang = (i / 72) * Math.PI * 2;
    const big = i % 6 === 0;
    const r1 = 478;
    const r2 = big ? 505 : 494;
    ctx.strokeStyle = big ? "rgba(191,219,254,0.55)" : "rgba(148,163,184,0.3)";
    ctx.lineWidth = big ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(mid + Math.cos(ang) * r1, mid + Math.sin(ang) * r1);
    ctx.lineTo(mid + Math.cos(ang) * r2, mid + Math.sin(ang) * r2);
    ctx.stroke();
  }
  // Indicador frontal
  ctx.fillStyle = "rgba(96,165,250,0.9)";
  ctx.beginPath();
  ctx.moveTo(mid, 1024 - 18);
  ctx.lineTo(mid - 14, 1024 - 44);
  ctx.lineTo(mid + 14, 1024 - 44);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function glowTexture(inner: string, outer: string) {
  const { c, ctx } = makeCanvas(512, 512);
  const g = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
  g.addColorStop(0, inner);
  g.addColorStop(0.55, inner);
  g.addColorStop(0.62, outer);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function labelSprite(text: string, color = "#d4d4d4", scale = 0.11) {
  const { c, ctx } = makeCanvas(256, 96);
  ctx.font = "700 52px Inter, Arial, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, 8, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scale * (256 / 96), scale, 1);
  return sprite;
}

export function createStudio(scene: THREE.Scene, renderer: THREE.WebGLRenderer): Studio {
  const root = new THREE.Group();
  root.name = "Studio";
  scene.add(root);

  // Ambiente PBR (reflexos suaves no tecido, pele e plataforma)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.28;
  pmrem.dispose();

  scene.background = new THREE.Color(0x070b16);
  scene.fog = new THREE.Fog(0x0c1328, 5, 12);

  // Céu/ciclorama em gradiente
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(16, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color(0x070b18) },
        horizon: { value: new THREE.Color(0x0d1430) },
        bottom: { value: new THREE.Color(0x0a0f1d) },
        glow: { value: new THREE.Color(0x2f43c9) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; uniform vec3 glow;
        varying vec3 vDir;
        void main() {
          float h = vDir.y;
          vec3 col = h > 0.05 ? mix(horizon, top, smoothstep(0.05, 0.75, h)) : mix(horizon, bottom, smoothstep(0.05, -0.3, h));
          float g = pow(max(dot(normalize(vDir), normalize(vec3(0.0, 0.18, -1.0))), 0.0), 6.0);
          col += glow * g * 0.07;
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  sky.renderOrder = -1;
  root.add(sky);

  // Piso
  const floorTex = floorTexture();
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(7, 96),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.38, metalness: 0.45, envMapIntensity: 0.6 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  // Barras de LED verticais ao redor do estúdio (visíveis de qualquer ângulo)
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x3b5bff, transparent: true, opacity: 0.55, toneMapped: false });
  const ledGlowTex = glowTexture("rgba(80,110,255,0.55)", "rgba(40,60,200,0.12)");
  const ledGlowMat = new THREE.MeshBasicMaterial({
    map: ledGlowTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.5,
  });
  const leds: THREE.Mesh[] = [];
  for (const deg of [-150, -105, -62, -28, 28, 62, 105, 150]) {
    const a = THREE.MathUtils.degToRad(deg);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 3.4, 0.035), ledMat);
    bar.position.set(Math.sin(a) * 6.05, 1.95, -Math.cos(a) * 6.05);
    root.add(bar);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 4.2), ledGlowMat);
    halo.position.set(Math.sin(a) * 6.0, 1.95, -Math.cos(a) * 6.0);
    halo.lookAt(0, 1.95, 0);
    root.add(halo);
    leds.push(bar);
  }

  // Iluminação de estúdio
  const hemi = new THREE.HemisphereLight(0xdbe4ff, 0x0b1020, 0.45);
  root.add(hemi);

  const key = new THREE.SpotLight(0xfff6ec, 24, 0, 0.5, 0.65, 2);
  key.position.set(1.7, 3.8, 2.7);
  key.target.position.set(0, 0.9, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 9;
  root.add(key, key.target);

  const top = new THREE.SpotLight(0xe0e7ff, 7, 0, 0.42, 0.9, 2);
  top.position.set(0, 4.2, 0.4);
  top.target.position.set(0, 0, 0);
  root.add(top, top.target);

  const fill = new THREE.DirectionalLight(0xc7d2fe, 0.55);
  fill.position.set(-3, 2.2, 1.8);
  root.add(fill);

  const rimL = new THREE.DirectionalLight(0x60a5fa, 1.3);
  rimL.position.set(-2.2, 2.8, -2.8);
  root.add(rimL);

  const rimR = new THREE.DirectionalLight(0x818cf8, 0.85);
  rimR.position.set(2.4, 2.2, -2.6);
  root.add(rimR);

  // Plataforma (duas camadas com chanfro + vão de LED)
  const profile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.7, 0),
    new THREE.Vector2(0.712, 0.006),
    new THREE.Vector2(0.712, 0.03),
    new THREE.Vector2(0.7, 0.036),
    new THREE.Vector2(0.628, 0.036),
    new THREE.Vector2(0.622, 0.044),
    new THREE.Vector2(0.636, 0.048),
    new THREE.Vector2(0.636, PEDESTAL_TOP_Y - 0.006),
    new THREE.Vector2(0.628, PEDESTAL_TOP_Y),
    new THREE.Vector2(0, PEDESTAL_TOP_Y),
  ];
  const pedestal = new THREE.Mesh(
    new THREE.LatheGeometry(profile, 128),
    new THREE.MeshPhysicalMaterial({
      color: 0x161c2e,
      metalness: 0.6,
      roughness: 0.3,
      clearcoat: 0.7,
      clearcoatRoughness: 0.25,
    }),
  );
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  root.add(pedestal);

  const topTex = pedestalTopTexture();
  const topDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.628, 128),
    new THREE.MeshPhysicalMaterial({
      map: topTex,
      metalness: 0.35,
      roughness: 0.42,
      clearcoat: 0.5,
      clearcoatRoughness: 0.35,
    }),
  );
  topDisc.rotation.x = -Math.PI / 2;
  topDisc.position.y = PEDESTAL_TOP_Y + 0.0006;
  topDisc.receiveShadow = true;
  root.add(topDisc);

  const ledRingMat = new THREE.MeshBasicMaterial({ color: 0x5b8cff, toneMapped: false });
  const ledRing = new THREE.Mesh(new THREE.TorusGeometry(0.626, 0.0042, 10, 160), ledRingMat);
  ledRing.rotation.x = Math.PI / 2;
  ledRing.position.y = 0.041;
  root.add(ledRing);

  const baseLine = new THREE.Mesh(
    new THREE.TorusGeometry(0.705, 0.0018, 8, 160),
    new THREE.MeshBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.55, toneMapped: false }),
  );
  baseLine.rotation.x = Math.PI / 2;
  baseLine.position.y = 0.031;
  root.add(baseLine);

  // Halo de luz no piso ao redor da plataforma
  const haloTex = glowTexture("rgba(0,0,0,0)", "rgba(70,110,255,0.55)");
  const haloMat = new THREE.MeshBasicMaterial({
    map: haloTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.8,
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), haloMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.0015;
  root.add(halo);

  // Régua vertical de altura (0 a 200 cm)
  const ruler = new THREE.Group();
  ruler.position.set(-0.6, PEDESTAL_TOP_Y, -0.2);
  const rulerMat = new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.45 });
  const rulerPts: THREE.Vector3[] = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 2.05, 0)];
  for (let cm = 0; cm <= 200; cm += 10) {
    const y = cm / 100;
    const len = cm % 50 === 0 ? 0.07 : 0.035;
    rulerPts.push(new THREE.Vector3(0, y, 0), new THREE.Vector3(len, y, 0));
    if (cm % 50 === 0 && cm > 0) {
      const lbl = labelSprite(`${cm}`, "#a3a3a3", 0.06);
      lbl.position.set(-0.07, y, 0);
      ruler.add(lbl);
    }
  }
  ruler.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(rulerPts), rulerMat));
  root.add(ruler);

  // Marcador da altura do manequim
  const markerMat = new THREE.LineDashedMaterial({
    color: 0x60a5fa,
    dashSize: 0.03,
    gapSize: 0.02,
    transparent: true,
    opacity: 0.8,
  });
  const markerLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.56, 0, 0.2)]),
    markerMat,
  );
  markerLine.computeLineDistances();
  const marker = new THREE.Group();
  marker.add(markerLine);
  let markerLabel: THREE.Sprite | null = null;
  ruler.add(marker);

  const setHeightMarker = (heightCm: number) => {
    marker.position.y = heightCm / 100;
    if (markerLabel) {
      marker.remove(markerLabel);
      markerLabel.material.map?.dispose();
      markerLabel.material.dispose();
    }
    markerLabel = labelSprite(`${Math.round(heightCm)} cm`, "#e5e5e5", 0.065);
    markerLabel.position.set(0.2, 0.045, 0.08);
    marker.add(markerLabel);
  };

  const update = (t: number) => {
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.6);
    haloMat.opacity = 0.62 + pulse * 0.25;
    ledRingMat.color.setHSL(0.62, 0.95, 0.6 + pulse * 0.08);
    ledGlowMat.opacity = 0.42 + 0.12 * Math.sin(t * 0.7);
  };

  const dispose = () => {
    scene.remove(root);
    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
      for (const mat of mats) {
        const withMap = mat as THREE.MeshBasicMaterial;
        withMap.map?.dispose();
        mat.dispose();
      }
    });
    envRT.dispose();
    scene.environment = null;
    scene.fog = null;
  };

  return { update, setHeightMarker, dispose };
}
