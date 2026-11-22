"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { BodyMeasurements, FitEvaluation, GarmentType, Gender } from "@/lib/mannequin";
import { buildBodySurface, clamp, lerp, type JointName, type Joints } from "./mannequin3d/wrap";
import { buildShirt, buildUnderwear, type BodyLines, type UnderwearSet } from "./mannequin3d/garments";
import { buildTemplateShirt, type ShirtGeometryInfo, type ShirtTextures } from "./mannequin3d/templateShirt";
import { buildShirtMeasurements } from "./mannequin3d/measurements";
import { createStudio, PEDESTAL_TOP_Y, type Studio } from "./mannequin3d/studio";

export type CameraPreset = "front" | "side" | "back";

interface Props {
  body: BodyMeasurements;
  dressed: boolean;
  garmentType: GarmentType;
  garmentColor: string;
  garmentName: string;
  fit: FitEvaluation | null;
  showHeatmap: boolean;
  showMeasures?: boolean;
  autoRotate: boolean;
  cameraPreset: CameraPreset;
  cameraTrigger: number;
}

interface CalRange {
  base: number;
  incr: number;
  decr: number;
}

interface MannequinMetadata {
  gender: Gender;
  morphNames: string[];
  joints: Joints;
  jointMorphDeltas: Joints[];
  calibration: {
    heightCm: number;
    chestY: number;
    waistY: number;
    hipsY: number;
    chest: CalRange;
    waist: CalRange;
    hips: CalRange;
    shoulders: CalRange;
  };
}

interface LoadedMannequin {
  root: THREE.Group;
  bodyMesh: THREE.Mesh;
  shortsMesh: THREE.Mesh | null;
  pantsMesh: THREE.Mesh | null;
  /** camiseta básica CC0 presa à malha do corpo (não fica na cena, serve de molde) */
  shirtTemplate: THREE.Mesh | null;
  meta: MannequinMetadata;
}

const MODEL_PATHS: Record<Gender, string> = {
  masculino: "/manequins/manequim-masculino.glb?v=6",
  feminino: "/manequins/manequim-feminino.glb?v=6",
};

const SHIRT_PATHS: Record<Gender, string> = {
  masculino: "/manequins/camiseta-basica-masculino.glb?v=2",
  feminino: "/manequins/camiseta-basica-feminino.glb?v=2",
};

/** Calcula os morphTargetInfluences a partir das medidas reais (cm) do usuário e da calibração do .glb. */
function computeMorphWeights(body: BodyMeasurements, meta: MannequinMetadata) {
  const cal = meta.calibration;
  const hScale = body.height / cal.heightCm;
  // Escala horizontal suave junto com a altura para manter cabeça/membros proporcionais
  const xzScale = lerp(1, hScale, 0.32);

  const pair = (targetCm: number, range: CalRange, maxIncr = 1.55, maxDecr = 1.35): [number, number] => {
    const adjustedBase = range.base * xzScale;
    const adjustedIncr = range.incr * xzScale;
    const adjustedDecr = range.decr * xzScale;
    if (targetCm >= adjustedBase) {
      const span = Math.max(4, adjustedIncr - adjustedBase);
      return [clamp((targetCm - adjustedBase) / span, 0, maxIncr), 0];
    }
    const span = Math.max(4, adjustedBase - adjustedDecr);
    return [0, clamp((adjustedBase - targetCm) / span, 0, maxDecr)];
  };

  const [chestIncr, chestDecr] = pair(body.chest, cal.chest, 1.55, 1.25);
  const [waistIncr, waistDecr] = pair(body.waist, cal.waist, 1.65, 1.2);
  const [hipsIncr, hipsDecr] = pair(body.hips, cal.hips, 1.5, 1.25);
  const [shIncr, shDecr] = pair(body.shoulders, cal.shoulders, 1.5, 1.35);
  const torsoIncr = body.torsoBias > 0 ? clamp(body.torsoBias / 5, 0, 1) : 0;
  const torsoDecr = body.torsoBias < 0 ? clamp(-body.torsoBias / 5, 0, 1) : 0;

  // Proporção anatômica automática de braços, pescoço e pernas acompanhando o biotipo do corpo
  const chestSigned = chestIncr - chestDecr;
  const waistSigned = waistIncr - waistDecr;
  const hipsSigned = hipsIncr - hipsDecr;
  const shSigned = shIncr - shDecr;

  const armSigned = chestSigned * 0.45 + waistSigned * 0.3 + shSigned * 0.25;
  const armsIncr = armSigned > 0 ? clamp(armSigned * 0.95, 0, 1.35) : 0;
  const armsDecr = armSigned < 0 ? clamp(-armSigned * 1.05, 0, 1.25) : 0;

  const legSigned = hipsSigned * 0.6 + waistSigned * 0.25 + chestSigned * 0.15;
  const legsIncr = legSigned > 0 ? clamp(legSigned * 0.95, 0, 1.35) : 0;
  const legsDecr = legSigned < 0 ? clamp(-legSigned * 1.05, 0, 1.25) : 0;

  return {
    weights: [
      chestIncr,
      chestDecr,
      waistIncr,
      waistDecr,
      hipsIncr,
      hipsDecr,
      shIncr,
      shDecr,
      torsoIncr,
      torsoDecr,
      armsIncr,
      armsDecr,
      legsIncr,
      legsDecr,
    ],
    hScale,
    xzScale,
  };
}

/** Calcula as posições finais (em espaço de cena / metros) das articulações após morphs + escala. */
function computeMorphedJoints(
  meta: MannequinMetadata,
  weights: number[],
  xzScale: number,
  hScale: number,
  yOffset: number,
): Joints {
  const out = {} as Joints;
  for (const key of Object.keys(meta.joints) as JointName[]) {
    let [x, y, z] = meta.joints[key];
    for (let mi = 0; mi < weights.length; mi++) {
      const w = weights[mi];
      if (!w) continue;
      const d = meta.jointMorphDeltas[mi]?.[key];
      if (d) {
        x += d[0] * w;
        y += d[1] * w;
        z += d[2] * w;
      }
    }
    out[key] = [x * xzScale, y * hScale + yOffset, z * xzScale];
  }
  return out;
}

function disposeGroup(group: THREE.Object3D) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        // bumpMap de malha é compartilhado (cache do módulo) e não é descartado aqui
        if ("map" in m && m.map instanceof THREE.Texture) m.map.dispose();
        m.dispose();
      }
    }
  });
}

export function MannequinCanvas3D({
  body,
  dressed,
  garmentType,
  garmentColor,
  fit,
  showHeatmap,
  showMeasures = true,
  autoRotate,
  cameraPreset,
  cameraTrigger,
}: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const studioRef = useRef<Studio | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const targetCamPosRef = useRef<THREE.Vector3 | null>(null);
  const cacheRef = useRef<Partial<Record<Gender, LoadedMannequin>>>({});
  const activeGenderRef = useRef<Gender | null>(null);
  const garmentGroupRef = useRef<THREE.Group | null>(null);
  const underwearRef = useRef<{ key: string; set: UnderwearSet } | null>(null);
  const shirtTexRef = useRef<ShirtTextures>({ diffuse: null, bump: null });
  const [modelVersion, setModelVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // 1. Inicialização única da cena WebGL + estúdio
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(36, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 40);
    camera.position.set(0, 1.05, 3.25);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    // recorte da roupa íntima por baixo da camiseta (nada "atravessa" o tecido)
    renderer.localClippingEnabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    container.appendChild(renderer.domElement);

    const studio = createStudio(scene, renderer);

    // Texturas de malha da camiseta básica (tecido + relevo)
    const texLoader = new THREE.TextureLoader();
    const loadTex = (url: string, srgb: boolean) =>
      texLoader.load(url, (t) => {
        t.flipY = false;
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.anisotropy = 8;
        t.needsUpdate = true;
      });
    shirtTexRef.current = {
      diffuse: null, // cor sólida padronizada: só o relevo da malha é usado
      bump: loadTex("/manequins/camiseta-basica-relevo.webp", false),
    };
    studioRef.current = studio;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 1.4;
    controls.maxDistance = 6;
    controls.minPolarAngle = Math.PI * 0.2;
    controls.maxPolarAngle = Math.PI * 0.53;
    controls.target.set(0, 0.96, 0);
    controls.autoRotateSpeed = 1.4;
    controlsRef.current = controls;

    const onStart = () => {
      targetCamPosRef.current = null;
    };
    controls.addEventListener("start", onStart);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let frameId = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      if (targetCamPosRef.current) {
        camera.position.lerp(targetCamPosRef.current, 0.1);
        if (camera.position.distanceTo(targetCamPosRef.current) < 0.02) targetCamPosRef.current = null;
      }
      studio.update(clock.getElapsedTime());
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const cache = cacheRef.current;
    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener("start", onStart);
      controls.dispose();
      for (const ref of [garmentGroupRef.current, underwearRef.current?.set.bottom, underwearRef.current?.set.top]) {
        if (ref) {
          scene.remove(ref);
          disposeGroup(ref);
        }
      }
      garmentGroupRef.current = null;
      underwearRef.current = null;
      for (const key of Object.keys(cache) as Gender[]) {
        const m = cache[key];
        if (m) {
          scene.remove(m.root);
          disposeGroup(m.root);
          delete cache[key];
        }
      }
      studio.dispose();
      studioRef.current = null;
      activeGenderRef.current = null;
      sceneRef.current = null;
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, []);

  // 2. Carrega o arquivo .glb correspondente (masculino ou feminino) da pasta /manequins
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const gender = body.gender;
    let cancelled = false;

    const attachModel = (model: LoadedMannequin) => {
      for (const g of ["masculino", "feminino"] as Gender[]) {
        const cached = cacheRef.current[g];
        if (cached) cached.root.visible = g === gender;
      }
      if (model.root.parent !== scene) scene.add(model.root);
      model.root.visible = true;
      activeGenderRef.current = gender;
      setModelVersion((v) => v + 1);
      setLoading(false);
      setLoadError(null);
    };

    const cached = cacheRef.current[gender];
    if (cached) {
      attachModel(cached);
      return;
    }

    setLoading(true);
    setLoadError(null);
    // Modelos comprimidos com EXT_meshopt_compression (scripts/compress-mannequins.mjs)
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    Promise.all([
      loader.loadAsync(MODEL_PATHS[gender]),
      loader.loadAsync(SHIRT_PATHS[gender]).catch((e) => {
        console.warn("Camiseta básica .glb indisponível, usando a procedural:", e);
        return null;
      }),
    ]).then(
      ([gltf, shirtGltf]) => {
        if (cancelled) {
          disposeGroup(gltf.scene);
          if (shirtGltf) disposeGroup(shirtGltf.scene);
          return;
        }
        let shirtTemplate: THREE.Mesh | null = null;
        shirtGltf?.scene.traverse((o) => {
          if (!shirtTemplate && o instanceof THREE.Mesh) shirtTemplate = o;
        });
        const root = (gltf.scene.getObjectByName("MannequinRoot") ?? gltf.scene.children[0]) as THREE.Group;
        const bodyMesh = root.getObjectByName("HumanBody") as THREE.Mesh;
        const shortsMesh = (root.getObjectByName("StudioShorts") as THREE.Mesh) ?? null;
        const pantsMesh = (root.getObjectByName("StudioPants") as THREE.Mesh) ?? null;
        const meta = root.userData as MannequinMetadata;

        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            obj.frustumCulled = false;
          }
        });
        // Bermuda/calça antigas do .glb são substituídas pela roupa íntima procedural justa ao corpo
        if (shortsMesh) shortsMesh.visible = false;
        if (pantsMesh) pantsMesh.visible = false;

        // Acabamento acetinado de manequim de vitrine
        const skin = bodyMesh.material as THREE.MeshStandardMaterial;
        if (skin && "roughness" in skin) {
          skin.color.multiplyScalar(0.86);
          skin.roughness = 0.42;
          skin.metalness = 0.02;
          skin.envMapIntensity = 0.9;
        }
        root.position.y = PEDESTAL_TOP_Y;

        const loaded: LoadedMannequin = { root, bodyMesh, shortsMesh, pantsMesh, shirtTemplate, meta };
        cacheRef.current[gender] = loaded;
        attachModel(loaded);
      },
      (err) => {
        if (cancelled) return;
        console.error("Erro ao carregar .glb do manequim:", err);
        setLoadError("Não foi possível carregar o modelo 3D.");
        setLoading(false);
      },
    );

    return () => {
      cancelled = true;
    };
  }, [body.gender]);

  // 3. Atualiza rotação automática
  useEffect(() => {
    if (controlsRef.current) controlsRef.current.autoRotate = autoRotate;
  }, [autoRotate]);

  // 4. Move câmera para preset (Frente / Lateral / Costas)
  useEffect(() => {
    if (!controlsRef.current) return;
    const targetY = Math.max(0.6, (body.height / 100) * 0.54);
    controlsRef.current.target.set(0, targetY, 0);
    // Telas estreitas (retrato): afasta a câmera para o corpo e as medidas caberem na largura
    const aspect = cameraRef.current?.aspect ?? 1;
    const narrowFactor = aspect < 0.8 ? Math.min(1.4, 0.8 / aspect) : 1;
    // Palco baixo (celular): um pouco mais de respiro para as etiquetas não cobrirem a cabeça
    const shortStage = (mountRef.current?.clientHeight ?? 600) < 420 ? 1.12 : 1;
    const dist = Math.max(2.5, (body.height / 176) * 3.25) * narrowFactor * shortStage;
    if (cameraPreset === "front") targetCamPosRef.current = new THREE.Vector3(0, targetY + 0.12, dist);
    else if (cameraPreset === "side") targetCamPosRef.current = new THREE.Vector3(dist, targetY + 0.12, 0.25);
    else targetCamPosRef.current = new THREE.Vector3(0, targetY + 0.12, -dist);
  }, [cameraPreset, cameraTrigger, body.height]);

  // 5. Aplica morphs + roupa íntima base + peça selecionada ajustada à superfície real do corpo
  useEffect(() => {
    const scene = sceneRef.current;
    const mannequin = cacheRef.current[body.gender];
    if (!scene || !mannequin || activeGenderRef.current !== body.gender) return;

    const { root, bodyMesh, meta } = mannequin;
    const { weights, hScale, xzScale } = computeMorphWeights(body, meta);

    root.scale.set(xzScale, hScale, xzScale);
    root.position.y = PEDESTAL_TOP_Y;

    for (const mesh of [bodyMesh, mannequin.shortsMesh, mannequin.pantsMesh]) {
      if (!mesh || !mesh.morphTargetInfluences) continue;
      const limit = Math.min(weights.length, mesh.morphTargetInfluences.length);
      for (let i = 0; i < limit; i++) mesh.morphTargetInfluences[i] = weights[i];
    }

    studioRef.current?.setHeightMarker(body.height);

    const joints = computeMorphedJoints(meta, weights, xzScale, hScale, PEDESTAL_TOP_Y);
    const surf = buildBodySurface(bodyMesh, weights, xzScale, hScale, PEDESTAL_TOP_Y, joints);
    const cal = meta.calibration;
    const toScene = (y: number) => y * hScale + PEDESTAL_TOP_Y;
    const lines: BodyLines = { bustY: toScene(cal.chestY), waistY: toScene(cal.waistY), hipsY: toScene(cal.hipsY) };

    // Roupa íntima (cueca boxer / short curto + top) — sempre presente, reconstruída só quando o corpo muda
    const uwKey = JSON.stringify(body);
    if (underwearRef.current?.key !== uwKey) {
      if (underwearRef.current) {
        for (const g of [underwearRef.current.set.bottom, underwearRef.current.set.top]) {
          if (g) {
            scene.remove(g);
            disposeGroup(g);
          }
        }
      }
      const set = buildUnderwear(surf, body.gender, lines);
      scene.add(set.bottom);
      if (set.top) scene.add(set.top);
      underwearRef.current = { key: uwKey, set };
    }

    if (garmentGroupRef.current) {
      scene.remove(garmentGroupRef.current);
      disposeGroup(garmentGroupRef.current);
      garmentGroupRef.current = null;
    }

    // Cueca/short sempre visível; o top feminino fica por baixo da camiseta quando vestida
    const uw = underwearRef.current.set;
    uw.bottom.visible = true;
    if (uw.top) uw.top.visible = !dressed;
    const setUnderwearClip = (plane: THREE.Plane | null) => {
      uw.bottom.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          const m = o.material as THREE.Material;
          m.clippingPlanes = plane ? [plane] : null;
          m.needsUpdate = true;
        }
      });
    };
    setUnderwearClip(null);

    // Peça no tamanho real escolhido, na cor do cliente e com os acabamentos do tipo de produto
    if (dressed && fit) {
      const garment = new THREE.Group();
      // Camiseta real (CC0) ajustada ao tamanho; manga longa (pesca) e reserva usam a peça procedural
      const longSleeve = garmentType === "pesca";
      garment.add(
        mannequin.shirtTemplate && !longSleeve
          ? buildTemplateShirt({
              template: mannequin.shirtTemplate,
              weights,
              xzScale,
              hScale,
              yOffset: PEDESTAL_TOP_Y,
              surf,
              body,
              fit,
              showHeatmap,
              textures: shirtTexRef.current,
              color: garmentColor,
              style: garmentType,
            })
          : buildShirt({ surf, body, fit, showHeatmap, color: garmentColor, style: garmentType }),
      );
      const info = (garment.children[0]?.userData.shirtInfo ?? null) as ShirtGeometryInfo | null;
      if (info) {
        // Cueca/short só aparece abaixo da barra: por baixo do tecido ela é recortada
        setUnderwearClip(new THREE.Plane(new THREE.Vector3(0, -1, 0), info.hemY + 0.012));
        if (showMeasures) {
          garment.add(
            buildShirtMeasurements(info, {
              size: fit.size,
              heightCm: fit.garment.heightCm,
              widthCm: fit.garment.widthCm,
              shoulderCm: fit.garment.shoulderCm,
              shoulderEstimated: !fit.garment.fromChart.shoulder,
            }),
          );
        }
      }
      scene.add(garment);
      garmentGroupRef.current = garment;
    }

    if (controlsRef.current) {
      controlsRef.current.target.y = Math.max(0.6, (body.height / 100) * 0.54);
    }
  }, [body, dressed, fit, showHeatmap, showMeasures, modelVersion, garmentType, garmentColor]);

  return (
    <div className="relative h-full w-full">
      <div
        ref={mountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="Visualização interativa do manequim virtual 3D"
      />
      {loading && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink-950/60 backdrop-blur-xs">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-200 border-t-brand-500" />
          <p className="text-sm font-semibold text-white">Carregando manequim 3D realista...</p>
        </div>
      )}
      {loadError && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-red-300">
          {loadError}
        </div>
      )}
    </div>
  );
}
