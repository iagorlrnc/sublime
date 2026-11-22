import type { Product } from "./types";

export type Gender = "masculino" | "feminino";

export type GarmentType = "camiseta" | "polo" | "pesca" | "esportivo" | "profissional";

export interface BodyMeasurements {
  gender: Gender;
  height: number; // cm
  shoulders: number; // cm (largura de ombro a ombro)
  chest: number; // cm (circunferência do peito/busto)
  waist: number; // cm (circunferência da cintura)
  hips: number; // cm (circunferência do quadril)
  torsoBias: number; // cm (-5 a +5 ajuste de tronco curto/longo)
}

export interface BodyPreset {
  id: string;
  label: string;
  values: Omit<BodyMeasurements, "gender">;
}

export const BODY_PRESETS: Record<Gender, BodyPreset[]> = {
  masculino: [
    { id: "magro", label: "Magro", values: { height: 173, shoulders: 42, chest: 88, waist: 74, hips: 90, torsoBias: 0 } },
    { id: "padrao", label: "Médio", values: { height: 176, shoulders: 45, chest: 98, waist: 84, hips: 96, torsoBias: 0 } },
    { id: "atletico", label: "Atlético", values: { height: 181, shoulders: 50, chest: 108, waist: 84, hips: 100, torsoBias: 1 } },
    { id: "robusto", label: "Plus", values: { height: 180, shoulders: 51, chest: 118, waist: 108, hips: 114, torsoBias: 1 } },
  ],
  feminino: [
    { id: "petite", label: "Pequeno", values: { height: 158, shoulders: 36, chest: 82, waist: 64, hips: 90, torsoBias: -1 } },
    { id: "padrao", label: "Médio", values: { height: 165, shoulders: 39, chest: 90, waist: 72, hips: 98, torsoBias: 0 } },
    { id: "curvilineo", label: "Curvilíneo", values: { height: 168, shoulders: 41, chest: 100, waist: 78, hips: 110, torsoBias: 0 } },
    { id: "plus", label: "Plus", values: { height: 168, shoulders: 44, chest: 114, waist: 98, hips: 122, torsoBias: 1 } },
  ],
};

export const INFANTIL_PRESETS: BodyPreset[] = [
  { id: "inf-4", label: "4 anos", values: { height: 105, shoulders: 27, chest: 58, waist: 54, hips: 60, torsoBias: 0 } },
  { id: "inf-8", label: "8 anos", values: { height: 128, shoulders: 32, chest: 68, waist: 60, hips: 70, torsoBias: 0 } },
  { id: "inf-12", label: "12 anos", values: { height: 150, shoulders: 37, chest: 78, waist: 68, hips: 82, torsoBias: 0 } },
];

export interface SliderBounds {
  height: [number, number];
  shoulders: [number, number];
  chest: [number, number];
  waist: [number, number];
  hips: [number, number];
}

export function isKidsProduct(product: Product): boolean {
  const numericSizes = product.sizes.filter((s) => /^\d+$/.test(s.trim()));
  const text = `${product.name} ${product.slug}`.toLowerCase();
  return text.includes("infantil") || (product.sizes.length > 0 && numericSizes.length === product.sizes.length);
}

export function getSliderBounds(gender: Gender, kids: boolean): SliderBounds {
  if (kids) {
    return {
      height: [90, 165],
      shoulders: [24, 42],
      chest: [50, 92],
      waist: [46, 84],
      hips: [52, 96],
    };
  }
  if (gender === "feminino") {
    return {
      height: [145, 195],
      shoulders: [33, 50],
      chest: [74, 130],
      waist: [54, 120],
      hips: [78, 140],
    };
  }
  return {
    height: [150, 205],
    shoulders: [36, 58],
    chest: [78, 138],
    waist: [62, 132],
    hips: [80, 136],
  };
}

export function getDefaultBody(gender: Gender, kids: boolean): BodyMeasurements {
  if (kids) return { gender, ...INFANTIL_PRESETS[1].values };
  return { gender, ...BODY_PRESETS[gender][1].values };
}

export function detectGarmentType(product: Product): GarmentType {
  const text = `${product.name} ${product.slug} ${product.category?.name ?? ""} ${product.fabric ?? ""}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (text.includes("pesca") || text.includes("manga longa") || text.includes("uv50")) return "pesca";
  if (text.includes("polo") || text.includes("piquet")) return "polo";
  if (text.includes("futebol") || text.includes("esportiv") || text.includes("calcao") || text.includes("ciclismo")) return "esportivo";
  if (text.includes("refletiv") || text.includes("brim") || text.includes("profissional")) return "profissional";
  return "camiseta";
}

export interface GarmentMetrics {
  widthCm: number; // largura plana (axila a axila)
  heightCm: number; // comprimento (ombro até barra)
  sleeveCm: number; // comprimento da manga
  shoulderCm: number; // largura de ombro estimada ou real
  /** quais medidas vieram da tabela cadastrada pelo administrador (o resto é estimado) */
  fromChart: { width: boolean; height: boolean; sleeve: boolean; shoulder: boolean };
  shortsWaistMinCm?: number;
  shortsWaistMaxCm?: number;
  shortsLengthCm?: number;
  hasShorts: boolean;
}

const FALLBACK_SIZES: Record<string, { width: number; height: number; sleeve: number }> = {
  PP: { width: 48, height: 66, sleeve: 19 },
  P: { width: 50, height: 70, sleeve: 20 },
  M: { width: 53, height: 72, sleeve: 21 },
  G: { width: 56, height: 74, sleeve: 22 },
  GG: { width: 59, height: 76, sleeve: 23 },
  XG: { width: 62, height: 78, sleeve: 24 },
  XGG: { width: 65, height: 80, sleeve: 25 },
  EXG: { width: 68, height: 82, sleeve: 26 },
  "2": { width: 30, height: 40, sleeve: 13 },
  "4": { width: 33, height: 44, sleeve: 14 },
  "6": { width: 36, height: 48, sleeve: 15 },
  "8": { width: 38, height: 52, sleeve: 16 },
  "10": { width: 41, height: 56, sleeve: 17 },
  "12": { width: 44, height: 60, sleeve: 18 },
  "14": { width: 46, height: 63, sleeve: 19 },
};

function parseFirstNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const m = raw.replace(",", ".").match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

function parseRange(raw: string | undefined): [number, number] | null {
  if (!raw) return null;
  const nums = raw.replace(/,/g, ".").match(/\d+(\.\d+)?/g);
  if (!nums || !nums.length) return null;
  if (nums.length >= 2) return [Number(nums[0]), Number(nums[1])];
  const n = Number(nums[0]);
  return [n - 4, n + 4];
}

export function extractGarmentMetrics(product: Product, size: string): GarmentMetrics {
  const norm = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

  const garmentType = detectGarmentType(product);
  const cols = (product.size_chart?.columns ?? []).map(norm);
  const row = product.size_chart?.rows?.find((r) => r.size.trim().toUpperCase() === size.trim().toUpperCase());

  const fb = FALLBACK_SIZES[size.trim().toUpperCase()] ?? FALLBACK_SIZES.M;
  let widthCm = fb.width;
  let heightCm = fb.height;
  let sleeveCm = garmentType === "pesca" ? Math.max(58, fb.sleeve * 3) : fb.sleeve;
  let shoulderCm: number | null = null;
  let shortsWaistMinCm: number | undefined;
  let shortsWaistMaxCm: number | undefined;
  let shortsLengthCm: number | undefined;
  const fromChart = { width: false, height: false, sleeve: false, shoulder: false };

  if (row) {
    cols.forEach((col, i) => {
      const val = row.values[i];
      if (!val) return;
      if (col.includes("cintura")) {
        const range = parseRange(val);
        if (range) {
          shortsWaistMinCm = range[0];
          shortsWaistMaxCm = range[1];
        }
      } else if (col.includes("calcao") && (col.includes("comp") || col.includes("alt"))) {
        const n = parseFirstNumber(val);
        if (n) shortsLengthCm = n;
      } else if (col.includes("ombro")) {
        const n = parseFirstNumber(val);
        if (n) {
          shoulderCm = n;
          fromChart.shoulder = true;
        }
      } else if (col.includes("largura") && !col.includes("calcao")) {
        const n = parseFirstNumber(val);
        if (n) {
          widthCm = n;
          fromChart.width = true;
        }
      } else if ((col.includes("altura") || col.includes("comprimento")) && !col.includes("calcao")) {
        const n = parseFirstNumber(val);
        if (n) {
          heightCm = n;
          fromChart.height = true;
        }
      } else if (col.includes("manga")) {
        const n = parseFirstNumber(val);
        if (n) {
          sleeveCm = n;
          fromChart.sleeve = true;
        }
      }
    });
  }

  return {
    widthCm,
    heightCm,
    sleeveCm,
    shoulderCm: shoulderCm ?? Math.round(widthCm * 0.85),
    fromChart,
    shortsWaistMinCm,
    shortsWaistMaxCm,
    shortsLengthCm,
    hasShorts: garmentType === "esportivo" && (Boolean(shortsWaistMinCm) || product.name.toLowerCase().includes("futebol")),
  };
}

export type FitTone = "danger" | "warn" | "ideal" | "info";

export interface FitMetricResult {
  key: string;
  label: string;
  statusLabel: string;
  tone: FitTone;
  /** 0 = muito curta/apertada, 50 = na medida, 100 = muito comprida/larga */
  position: number;
  leftLabel: string;
  centerLabel: string;
  rightLabel: string;
  detail: string;
  /** -1 (muito apertado/curto) .. 0 (ideal) .. +1 (muito largo/comprido) */
  normalizedDelta: number;
}

export interface FitEvaluation {
  size: string;
  metrics: FitMetricResult[];
  overallLabel: string;
  overallTone: FitTone;
  overallTip: string;
  score: number; // 0..100 (quanto mais perto de 100, melhor o caimento)
  garment: GarmentMetrics;
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

export function getIdealGarmentLength(body: BodyMeasurements, kids: boolean): number {
  if (kids) {
    return Math.round(36 + (body.height - 95) * 0.48 + body.torsoBias);
  }
  const base = body.gender === "feminino" ? 65.5 : 68.5;
  return Math.round((base + (body.height - 168) * 0.44 + body.torsoBias) * 10) / 10;
}

function evaluateCircumferenceFit(
  key: string,
  label: string,
  garmentCirc: number,
  bodyCirc: number,
  idealEase: number,
  tolerance: number,
): FitMetricResult {
  const ease = garmentCirc - bodyCirc; // folga em cm
  const diffFromIdeal = ease - idealEase;
  const normalized = clamp(diffFromIdeal / (tolerance * 2.4), -1, 1);
  const position = clamp(50 + normalized * 46, 4, 96);

  let statusLabel: string;
  let tone: FitTone;
  if (ease < 1) {
    statusLabel = "Muito apertada";
    tone = "danger";
  } else if (ease < idealEase - tolerance * 0.75) {
    statusLabel = "Apertada";
    tone = "warn";
  } else if (ease < idealEase - tolerance * 0.3) {
    statusLabel = "Justa";
    tone = "info";
  } else if (ease <= idealEase + tolerance * 0.65) {
    statusLabel = "Na medida";
    tone = "ideal";
  } else if (ease <= idealEase + tolerance * 1.45) {
    statusLabel = "Folgada";
    tone = "info";
  } else {
    statusLabel = "Larga";
    tone = "warn";
  }

  const sign = ease >= 0 ? `+${Math.round(ease)}` : `${Math.round(ease)}`;
  return {
    key,
    label,
    statusLabel,
    tone,
    position,
    leftLabel: "Apertada",
    centerLabel: "Na medida",
    rightLabel: "Larga",
    detail: `Peça: ${Math.round(garmentCirc)} cm · Corpo: ${Math.round(bodyCirc)} cm (${sign} cm)`,
    normalizedDelta: normalized,
  };
}

export function evaluateFit(body: BodyMeasurements, product: Product, size: string): FitEvaluation {
  const kids = isKidsProduct(product);
  const garment = extractGarmentMetrics(product, size);
  const garmentCirc = garment.widthCm * 2;

  // 1. Peito / Largura
  const chestMetric = evaluateCircumferenceFit(
    "chest",
    body.gender === "feminino" ? "Busto / Largura" : "Peito / Largura",
    garmentCirc,
    body.chest,
    kids ? 8 : 10,
    kids ? 6 : 8,
  );

  // 2. Cintura
  const waistMetric = evaluateCircumferenceFit(
    "waist",
    "Cintura",
    garmentCirc * 0.98,
    body.waist,
    kids ? 10 : 14,
    kids ? 8 : 10,
  );

  // 3. Comprimento (Altura)
  const idealLen = getIdealGarmentLength(body, kids);
  const lenDiff = garment.heightCm - idealLen;
  const lenNorm = clamp(lenDiff / 12, -1, 1);
  const lenPos = clamp(50 + lenNorm * 46, 4, 96);
  let lenStatus: string;
  let lenTone: FitTone;
  if (lenDiff < -5) {
    lenStatus = "Muito curta";
    lenTone = "danger";
  } else if (lenDiff < -2) {
    lenStatus = "Curta";
    lenTone = "warn";
  } else if (lenDiff <= 4.5) {
    lenStatus = "Na medida";
    lenTone = "ideal";
  } else if (lenDiff <= 9) {
    lenStatus = "Comprida";
    lenTone = "info";
  } else {
    lenStatus = "Muito comprida";
    lenTone = "warn";
  }
  const lenSign = lenDiff >= 0 ? `+${Math.round(lenDiff)}` : `${Math.round(lenDiff)}`;
  const lengthMetric: FitMetricResult = {
    key: "length",
    label: "Comprimento",
    statusLabel: lenStatus,
    tone: lenTone,
    position: lenPos,
    leftLabel: "Curta",
    centerLabel: "Na medida",
    rightLabel: "Comprida",
    detail: `Peça: ${garment.heightCm} cm · Ideal p/ ${body.height} cm: ${Math.round(idealLen)} cm (${lenSign} cm)`,
    normalizedDelta: lenNorm,
  };

  // 4. Ombros
  const shoulderDiff = garment.shoulderCm - body.shoulders;
  const shoulderNorm = clamp((shoulderDiff - 1) / 8, -1, 1);
  const shoulderPos = clamp(50 + shoulderNorm * 46, 4, 96);
  let shStatus: string;
  let shTone: FitTone;
  if (shoulderDiff < -3.5) {
    shStatus = "Estreita";
    shTone = "danger";
  } else if (shoulderDiff < -1.2) {
    shStatus = "Justa";
    shTone = "warn";
  } else if (shoulderDiff <= 3.5) {
    shStatus = "Na medida";
    shTone = "ideal";
  } else if (shoulderDiff <= 6.5) {
    shStatus = "Caída";
    shTone = "info";
  } else {
    shStatus = "Larga";
    shTone = "warn";
  }
  const shSign = shoulderDiff >= 0 ? `+${Math.round(shoulderDiff)}` : `${Math.round(shoulderDiff)}`;
  const shoulderMetric: FitMetricResult = {
    key: "shoulders",
    label: "Ombros",
    statusLabel: shStatus,
    tone: shTone,
    position: shoulderPos,
    leftLabel: "Estreita",
    centerLabel: "Na medida",
    rightLabel: "Larga",
    detail: `Peça: ~${garment.shoulderCm} cm · Seus ombros: ${body.shoulders} cm (${shSign} cm)`,
    normalizedDelta: shoulderNorm,
  };

  const metrics: FitMetricResult[] = [chestMetric, waistMetric, lengthMetric, shoulderMetric];

  // 5. Calção (se for uniforme esportivo com tabela de calção)
  if (garment.hasShorts && garment.shortsWaistMinCm && garment.shortsWaistMaxCm) {
    const mid = (garment.shortsWaistMinCm + garment.shortsWaistMaxCm) / 2;
    const diff = mid - body.waist;
    const normShorts = clamp(diff / 14, -1, 1);
    let sStatus: string;
    let sTone: FitTone;
    if (body.waist > garment.shortsWaistMaxCm + 4) {
      sStatus = "Apertado";
      sTone = "danger";
    } else if (body.waist > garment.shortsWaistMaxCm) {
      sStatus = "Justo";
      sTone = "warn";
    } else if (body.waist >= garment.shortsWaistMinCm) {
      sStatus = "Na medida";
      sTone = "ideal";
    } else if (body.waist >= garment.shortsWaistMinCm - 6) {
      sStatus = "Folgado";
      sTone = "info";
    } else {
      sStatus = "Largo";
      sTone = "warn";
    }
    metrics.push({
      key: "shorts",
      label: "Calção (Cintura)",
      statusLabel: sStatus,
      tone: sTone,
      position: clamp(50 + normShorts * 46, 4, 96),
      leftLabel: "Apertado",
      centerLabel: "Na medida",
      rightLabel: "Largo",
      detail: `Faixa: ${garment.shortsWaistMinCm}–${garment.shortsWaistMaxCm} cm · Sua cintura: ${body.waist} cm`,
      normalizedDelta: normShorts,
    });
  }

  // Pontuação geral (penaliza mais o apertado/curto que o levemente folgado)
  const penalty =
    Math.abs(chestMetric.normalizedDelta) * (chestMetric.normalizedDelta < 0 ? 45 : 30) +
    Math.abs(lengthMetric.normalizedDelta) * (lengthMetric.normalizedDelta < 0 ? 35 : 22) +
    Math.abs(waistMetric.normalizedDelta) * (waistMetric.normalizedDelta < 0 ? 25 : 12) +
    Math.abs(shoulderMetric.normalizedDelta) * 18;
  const score = Math.round(clamp(100 - penalty, 5, 100));

  let overallLabel: string;
  let overallTone: FitTone;
  let overallTip: string;

  if (chestMetric.tone === "danger" || waistMetric.tone === "danger") {
    overallLabel = "Muito apertada";
    overallTone = "danger";
    overallTip = "A peça ficou justa demais no tórax ou cintura. Experimente um tamanho maior.";
  } else if (lengthMetric.tone === "danger") {
    overallLabel = "Muito curta";
    overallTone = "danger";
    overallTip = "A barra subiu acima da linha ideal do quadril. Experimente um tamanho maior.";
  } else if (score >= 82) {
    overallLabel = "Na medida ideal!";
    overallTone = "ideal";
    overallTip = "Excelente equilíbrio entre largura, comprimento e conforto para o seu corpo.";
  } else if (chestMetric.normalizedDelta < -0.3 || lengthMetric.normalizedDelta < -0.3) {
    overallLabel = lengthMetric.normalizedDelta < chestMetric.normalizedDelta ? "Um pouco curta" : "Um pouco justa";
    overallTone = "warn";
    overallTip = "Serve rente ao corpo. Se preferir mais liberdade de movimento, teste o tamanho acima.";
  } else if (chestMetric.normalizedDelta > 0.55 || lengthMetric.normalizedDelta > 0.55) {
    overallLabel = "Larga / Oversized";
    overallTone = "warn";
    overallTip = "Ficou bem solta e comprida. Para caimento mais alinhado, teste um tamanho menor.";
  } else {
    overallLabel = "Confortável / Soltinha";
    overallTone = "info";
    overallTip = "Caimento mais solto e confortável. Ideal se você não gosta da peça justa.";
  }

  return {
    size,
    metrics,
    overallLabel,
    overallTone,
    overallTip,
    score,
    garment,
  };
}

export function recommendBestSize(body: BodyMeasurements, product: Product): FitEvaluation | null {
  const sizes = product.sizes.length ? product.sizes : product.size_chart?.rows?.map((r) => r.size) ?? [];
  if (!sizes.length) return null;
  const kids = isKidsProduct(product);
  const chestEase = kids ? 8 : 10;
  const waistEase = kids ? 10 : 14;
  const idealLen = getIdealGarmentLength(body, kids);

  // Custo contínuo (sem clamp): desempata quando todos os tamanhos saturam
  // a pontuação (ex.: corpo maior que o maior tamanho → todos com score mínimo).
  const rawCost = (ev: FitEvaluation): number => {
    const g = ev.garment;
    const circ = g.widthCm * 2;
    const chestDiff = circ - body.chest - chestEase;
    const waistDiff = circ * 0.98 - body.waist - waistEase;
    const lenDiff = g.heightCm - idealLen;
    const shDiff = g.shoulderCm - body.shoulders - 1;
    const w = (d: number, tight: number, loose: number) => Math.abs(d) * (d < 0 ? tight : loose);
    return w(chestDiff, 4.5, 3) + w(waistDiff, 2.5, 1.2) + w(lenDiff, 3.5, 2.2) + Math.abs(shDiff) * 1.8;
  };

  let best: FitEvaluation | null = null;
  let bestCost = Infinity;
  for (const s of sizes) {
    const ev = evaluateFit(body, product, s);
    const cost = rawCost(ev);
    if (!best || ev.score > best.score || (ev.score === best.score && cost < bestCost)) {
      best = ev;
      bestCost = cost;
    }
  }
  return best;
}
