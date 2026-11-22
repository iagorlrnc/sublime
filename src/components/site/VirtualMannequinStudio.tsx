"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardPlus,
  Flame,
  RotateCcw,
  RotateCw,
  Ruler,
  Shirt,
  Sliders,
  User,
} from "lucide-react";
import type { CameraPreset } from "@/components/site/MannequinCanvas3D";
import { WhatsAppIcon } from "@/components/icons";
import { useQuoteCart } from "@/components/site/QuoteCartProvider";
import {
  BODY_PRESETS,
  INFANTIL_PRESETS,
  detectGarmentType,
  evaluateFit,
  getDefaultBody,
  getSliderBounds,
  isKidsProduct,
  recommendBestSize,
  type BodyMeasurements,
  type FitMetricResult,
  type FitTone,
  type Gender,
} from "@/lib/mannequin";
import type { Product } from "@/lib/types";
import { cn, whatsappLink } from "@/lib/utils";

const MannequinCanvas3D = dynamic(
  () => import("@/components/site/MannequinCanvas3D").then((m) => m.MannequinCanvas3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-slate-400">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-200 border-t-brand-700" />
        <p className="text-sm font-medium">Carregando manequim 3D...</p>
      </div>
    ),
  },
);

interface Props {
  product: Product;
  whatsapp: string | null;
  storeName: string;
}

const TONE_BADGE: Record<FitTone, string> = {
  danger: "bg-red-100 text-red-700 ring-red-200",
  warn: "bg-amber-100 text-amber-800 ring-amber-200",
  ideal: "bg-emerald-100 text-emerald-700 ring-emerald-200",
  info: "bg-sky-100 text-sky-700 ring-sky-200",
};

const TONE_DOT: Record<FitTone, string> = {
  danger: "bg-red-600 ring-red-200",
  warn: "bg-amber-500 ring-amber-200",
  ideal: "bg-emerald-600 ring-emerald-200",
  info: "bg-sky-500 ring-sky-200",
};

function SliderRow({
  label,
  value,
  min,
  max,
  unit = "cm",
  hint,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  hint?: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label className="text-sm font-semibold text-slate-800">
          {label}
          {hint && <span className="ml-1.5 text-xs font-normal text-slate-400">{hint}</span>}
        </label>
        <span className="shrink-0 rounded-lg bg-brand-50 px-2.5 py-0.5 whitespace-nowrap font-display text-sm font-extrabold text-brand-700 tabular-nums">
          {value > 0 && unit === "cm*" ? `+${value} cm` : `${value} ${unit.replace("*", "")}`}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-brand-700"
      />
      <div className="flex justify-between text-[11px] text-slate-400 tabular-nums">
        <span>{min} {unit.replace("*", "")}</span>
        <span>{max} {unit.replace("*", "")}</span>
      </div>
    </div>
  );
}

function FitStatusBar({ metric }: { metric: FitMetricResult }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-bold text-slate-900">{metric.label}</p>
        <span className={cn("badge", TONE_BADGE[metric.tone])}>{metric.statusLabel}</span>
      </div>

      {/* Barra graduada de status */}
      <div className="relative mt-3.5 mb-2">
        <div className="grid h-2.5 w-full grid-cols-5 overflow-hidden rounded-full bg-slate-100">
          <div className="bg-red-300/80" />
          <div className="bg-amber-300/80" />
          <div className="bg-emerald-400/90" />
          <div className="bg-sky-300/80" />
          <div className="bg-blue-400/80" />
        </div>
        {/* Marcador animado */}
        <span
          className={cn(
            "absolute top-1/2 h-4.5 w-4.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md ring-4 transition-all duration-300",
            TONE_DOT[metric.tone],
          )}
          style={{ left: `${metric.position}%` }}
        />
      </div>

      <div className="flex justify-between text-[11px] font-medium text-slate-400">
        <span>{metric.leftLabel}</span>
        <span className="font-semibold text-emerald-700">{metric.centerLabel}</span>
        <span>{metric.rightLabel}</span>
      </div>
      <p className="mt-2 text-xs text-slate-500">{metric.detail}</p>
    </div>
  );
}

export function VirtualMannequinStudio({ product, whatsapp, storeName }: Props) {
  const kids = useMemo(() => isKidsProduct(product), [product]);
  const garmentType = useMemo(() => detectGarmentType(product), [product]);
  const availableSizes = useMemo(() => {
    if (product.sizes.length) return product.sizes;
    const fromChart = product.size_chart?.rows?.map((r) => r.size).filter(Boolean) ?? [];
    return fromChart.length ? fromChart : ["P", "M", "G", "GG", "XG"];
  }, [product]);

  const { add: addToQuote } = useQuoteCart();
  const [step, setStep] = useState<"body" | "tryon">("body");
  const [body, setBody] = useState<BodyMeasurements>(() => getDefaultBody("masculino", kids));
  const [selectedSize, setSelectedSize] = useState<string>(availableSizes[Math.floor(availableSizes.length / 2)] ?? "M");
  const [selectedColor, setSelectedColor] = useState(product.colors[0] ?? { name: "Azul Royal", hex: "#1D1FD8" });
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showMeasures, setShowMeasures] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("front");
  const [cameraTrigger, setCameraTrigger] = useState(0);

  const bounds = useMemo(() => getSliderBounds(body.gender, kids), [body.gender, kids]);
  const presets = kids ? INFANTIL_PRESETS : BODY_PRESETS[body.gender];

  const recommendation = useMemo(() => recommendBestSize(body, product), [body, product]);
  const fit = useMemo(() => evaluateFit(body, product, selectedSize), [body, product, selectedSize]);

  const switchGender = (gender: Gender) => {
    if (gender === body.gender) return;
    setBody(getDefaultBody(gender, kids));
  };

  const confirmBodyAndDress = () => {
    if (recommendation) {
      setSelectedSize(recommendation.size);
    }
    setStep("tryon");
    setCameraPreset("front");
    setCameraTrigger((n) => n + 1);
    // No celular o palco fica acima do painel: volta ao topo para ver a peça vestida
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const triggerPreset = (preset: CameraPreset) => {
    setAutoRotate(false);
    setCameraPreset(preset);
    setCameraTrigger((n) => n + 1);
  };

  const waMessage = [
    `Olá, ${storeName}! Testei no Manequim Virtual 3D e quero pedir:`,
    `*${product.name}*`,
    `Tamanho: ${selectedSize} (${fit.overallLabel})`,
    selectedColor?.name ? `Cor: ${selectedColor.name}` : null,
    `Medidas informadas: ${body.gender === "feminino" ? "Feminino" : "Masculino"}, ${body.height} cm, peito ${body.chest} cm, cintura ${body.waist} cm.`,
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <div className="container-page py-5 sm:py-8">
      {/* Topo */}
      <div className="mb-4 flex flex-col justify-between gap-3 sm:mb-6 sm:flex-row sm:items-center sm:gap-4">
        <div>
          <Link
            href={`/produtos/${product.slug}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-brand-700"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" /> <span className="line-clamp-1">Voltar para {product.name}</span>
          </Link>
          <h1 className="mt-1.5 flex items-center gap-2.5 text-xl font-black tracking-tight sm:text-3xl">
            Manequim Virtual 3D
          </h1>
        </div>

        {/* Indicador de etapas */}
        <div className="flex w-full items-center gap-1.5 rounded-2xl bg-slate-100 p-1.5 sm:w-auto sm:gap-2">
          <button
            type="button"
            onClick={() => setStep("body")}
            className={cn(
              "flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap transition sm:flex-none sm:px-4 sm:text-sm",
              step === "body" ? "bg-white text-brand-700 shadow-sm" : "text-slate-600 hover:text-slate-900",
            )}
          >
            <span className={cn("flex h-5 w-5 items-center justify-center rounded-full text-[11px]", step === "body" ? "bg-brand-700 text-white" : "bg-emerald-600 text-white")}>
              {step === "tryon" ? <Check className="h-3 w-3" /> : "1"}
            </span>
            Configurar corpo
          </button>
          <button
            type="button"
            onClick={confirmBodyAndDress}
            className={cn(
              "flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap transition sm:flex-none sm:px-4 sm:text-sm",
              step === "tryon" ? "bg-white text-brand-700 shadow-sm" : "text-slate-600 hover:text-slate-900",
            )}
          >
            <span className={cn("flex h-5 w-5 items-center justify-center rounded-full text-[11px]", step === "tryon" ? "bg-brand-700 text-white" : "bg-slate-300 text-slate-700")}>
              2
            </span>
            Provar roupa
          </button>
        </div>
      </div>

      {/* Layout principal: Palco 3D + Painel de controles */}
      <div className="flex flex-col gap-4 sm:gap-6 lg:grid lg:grid-cols-[1.25fr_1fr] xl:grid-cols-[1.35fr_1fr]">
        {/* PALCO 3D */}
        <div className="mannequin-stage relative flex flex-col overflow-hidden border-slate-200 bg-gradient-to-b from-slate-900 via-ink-950 to-slate-900 shadow-xl max-sm:-mx-4 max-sm:border-y sm:rounded-3xl sm:border">
          <div className="bg-grid pointer-events-none absolute inset-0 opacity-35" />

          {/* Badges superiores do palco */}
          <div className="pointer-events-none absolute top-3 right-3 left-3 z-10 flex flex-wrap items-center justify-between gap-1.5 sm:top-4 sm:right-4 sm:left-4 sm:gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white ring-1 ring-white/15 backdrop-blur sm:px-3 sm:text-xs">
                {body.gender === "feminino" ? "Manequim Feminino" : "Manequim Masculino"} · {body.height} cm
              </span>
              {step === "tryon" && (
                <span className="rounded-full bg-brand-700 px-2.5 py-1 text-[11px] font-bold text-white shadow sm:px-3 sm:text-xs">
                  Vestindo: {selectedSize}
                </span>
              )}
            </div>
            {step === "tryon" && (
              <span className={cn("badge shadow backdrop-blur", TONE_BADGE[fit.overallTone])}>
                {fit.overallLabel}
              </span>
            )}
          </div>

          {/* Canvas WebGL 3D */}
          <div className="relative min-h-0 flex-1">
            <MannequinCanvas3D
              body={body}
              dressed={step === "tryon"}
              garmentType={garmentType}
              garmentColor={selectedColor.hex}
              garmentName={product.name}
              fit={step === "tryon" ? fit : null}
              showHeatmap={step === "tryon" && showHeatmap}
              showMeasures={step === "tryon" && showMeasures}
              autoRotate={autoRotate}
              cameraPreset={cameraPreset}
              cameraTrigger={cameraTrigger}
            />
          </div>

          {/* Medidas reais da peça (tabela cadastrada pelo administrador) */}
          {step === "tryon" && showMeasures && (
            <div className="pointer-events-none absolute top-14 left-4 z-10 hidden w-[200px] rounded-2xl sm:block bg-ink-950/80 p-3 text-white ring-1 ring-white/15 backdrop-blur">
              <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-sky-300 uppercase">
                <Ruler className="h-3.5 w-3.5" /> Medidas da peça · {selectedSize}
              </p>
              <dl className="mt-2 space-y-1 text-xs">
                {(
                  [
                    ["Comprimento", fit.garment.heightCm, fit.garment.fromChart.height],
                    ["Largura (base)", fit.garment.widthCm, fit.garment.fromChart.width],
                    ["Ombro a ombro", fit.garment.shoulderCm, fit.garment.fromChart.shoulder],
                    ["Manga", fit.garment.sleeveCm, fit.garment.fromChart.sleeve],
                  ] as const
                ).map(([label, value, real]) => (
                  <div key={label} className="flex items-baseline justify-between gap-2">
                    <dt className="text-slate-300">{label}</dt>
                    <dd className="font-bold tabular-nums">
                      {value} cm{!real && <span className="ml-1 text-[10px] font-medium text-slate-400">aprox.</span>}
                    </dd>
                  </div>
                ))}
              </dl>
              {!product.size_chart?.rows?.length && (
                <p className="mt-2 text-[10px] leading-snug text-slate-400">
                  Produto sem tabela de medidas cadastrada: valores aproximados.
                </p>
              )}
            </div>
          )}

          {/* Legenda do Mapa de Ajuste (Heatmap) */}
          {step === "tryon" && showHeatmap && (
            <div className="pointer-events-none absolute right-3 bottom-16 left-3 z-10 flex justify-center sm:right-4 sm:bottom-20 sm:left-4">
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-full bg-ink-950/80 px-3 py-1.5 text-[10px] font-semibold sm:px-4 sm:text-[11px] text-white ring-1 ring-white/15 backdrop-blur">
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Apertado</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Justo</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Na medida</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue-400" /> Largo</span>
              </div>
            </div>
          )}

          {/* Barra inferior de câmera */}
          <div className="relative z-10 flex items-center justify-between gap-1.5 border-t border-white/10 bg-ink-950/75 px-3 py-2.5 backdrop-blur sm:gap-2 sm:px-4 sm:py-3">
            <div className="flex items-center gap-1 sm:gap-1.5">
              {(
                [
                  ["front", "Frente"],
                  ["side", "Lateral"],
                  ["back", "Costas"],
                ] as const
              ).map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => triggerPreset(preset)}
                  className={cn(
                    "rounded-lg px-2.5 py-2 text-xs font-semibold transition sm:px-3 sm:py-1.5",
                    cameraPreset === preset && !autoRotate
                      ? "bg-brand-700 text-white"
                      : "bg-white/10 text-slate-200 hover:bg-white/20",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5">
              {step === "tryon" && (
                <button
                  type="button"
                  onClick={() => setShowMeasures((v) => !v)}
                  aria-label="Mostrar medidas"
                  aria-pressed={showMeasures}
                  title="Medidas"
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition sm:px-3 sm:py-1.5",
                    showMeasures ? "bg-sky-500 text-white" : "bg-white/10 text-slate-200 hover:bg-white/20",
                  )}
                >
                  <Ruler className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Medidas</span>
                </button>
              )}
              {step === "tryon" && (
                <button
                  type="button"
                  onClick={() => setShowHeatmap((v) => !v)}
                  aria-label="Mapa de ajuste"
                  aria-pressed={showHeatmap}
                  title="Mapa de ajuste"
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition sm:px-3 sm:py-1.5",
                    showHeatmap ? "bg-emerald-500 text-white" : "bg-white/10 text-slate-200 hover:bg-white/20",
                  )}
                >
                  <Flame className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Mapa de ajuste</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                aria-label="Girar 360°"
                aria-pressed={autoRotate}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition sm:px-3 sm:py-1.5",
                  autoRotate ? "bg-sky-400 text-ink-950" : "bg-white/10 text-slate-200 hover:bg-white/20",
                )}
              >
                <RotateCw className={cn("h-3.5 w-3.5", autoRotate && "animate-spin")} /> 360°
              </button>
            </div>
          </div>
        </div>

        {/* PAINEL DE CONTROLES (Etapa 1 ou Etapa 2) */}
        <div className="min-w-0 space-y-4 sm:space-y-5">
          {step === "body" ? (
            <div className="card space-y-5 p-4 sm:space-y-6 sm:p-6">
              <div>
                <span className="eyebrow">Etapa 1 de 2</span>
                <h2 className="mt-2.5 text-lg font-extrabold sm:text-xl">Monte o formato do seu corpo</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Ajuste o modelo e as medidas abaixo em tempo real. Depois confirme para vestir{" "}
                  <strong className="text-slate-800">{product.name}</strong> no manequim.
                </p>
              </div>

              {/* Seletor Masculino / Feminino */}
              <div>
                <p className="label">Modelo do manequim</p>
                <div className="grid grid-cols-2 gap-2 sm:gap-3">
                  {(
                    [
                      ["masculino", "Masculino", "Ombros largos e tronco reto"],
                      ["feminino", "Feminino", "Busto, cintura marcada e quadril"],
                    ] as const
                  ).map(([g, title, desc]) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => switchGender(g)}
                      className={cn(
                        "flex flex-col items-start rounded-2xl border-2 p-3 text-left transition sm:p-4",
                        body.gender === g
                          ? "border-brand-700 bg-brand-50/70"
                          : "border-slate-200 bg-white hover:border-brand-200",
                      )}
                    >
                      <span className="flex items-center gap-2 font-bold text-slate-900">
                        <User className={cn("h-4 w-4", body.gender === g ? "text-brand-700" : "text-slate-400")} />
                        {title}
                      </span>
                      <span className="mt-1 text-xs text-slate-500">{desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Presets rápidos */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">Biotipos rápidos</p>
                  <button
                    type="button"
                    onClick={() => setBody(getDefaultBody(body.gender, kids))}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-brand-700"
                  >
                    <RotateCcw className="h-3 w-3" /> Resetar
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 min-[420px]:grid-cols-4">
                  {presets.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setBody({ gender: body.gender, ...p.values })}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sliders anatômicos */}
              <div className="space-y-4 border-t border-slate-100 pt-5">
                <SliderRow
                  label="Altura"
                  value={body.height}
                  min={bounds.height[0]}
                  max={bounds.height[1]}
                  onChange={(height) => setBody((b) => ({ ...b, height }))}
                />
                <SliderRow
                  label="Largura dos ombros"
                  hint="(ombro a ombro)"
                  value={body.shoulders}
                  min={bounds.shoulders[0]}
                  max={bounds.shoulders[1]}
                  onChange={(shoulders) => setBody((b) => ({ ...b, shoulders }))}
                />
                <SliderRow
                  label={body.gender === "feminino" ? "Busto (contorno)" : "Peito / Tórax (contorno)"}
                  value={body.chest}
                  min={bounds.chest[0]}
                  max={bounds.chest[1]}
                  onChange={(chest) => setBody((b) => ({ ...b, chest }))}
                />
                <SliderRow
                  label="Cintura (contorno)"
                  value={body.waist}
                  min={bounds.waist[0]}
                  max={bounds.waist[1]}
                  onChange={(waist) => setBody((b) => ({ ...b, waist }))}
                />
                <SliderRow
                  label="Quadril (contorno)"
                  value={body.hips}
                  min={bounds.hips[0]}
                  max={bounds.hips[1]}
                  onChange={(hips) => setBody((b) => ({ ...b, hips }))}
                />
                <SliderRow
                  label="Proporção do tronco"
                  hint="(curto ↔ longo)"
                  value={body.torsoBias}
                  min={-5}
                  max={5}
                  unit="cm*"
                  onChange={(torsoBias) => setBody((b) => ({ ...b, torsoBias }))}
                />
              </div>

              <button type="button" onClick={confirmBodyAndDress} className="btn btn-primary btn-lg w-full px-4 text-sm sm:px-7 sm:text-base">
                <Shirt className="h-5 w-5" /> Confirmar corpo e vestir a peça
              </button>
            </div>
          ) : (
            <>
              {/* Medidas da peça (no celular ficam fora do palco para não cobrir o manequim) */}
              {showMeasures && (
                <div className="rounded-2xl bg-ink-950 p-4 text-white sm:hidden">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-sky-300 uppercase">
                    <Ruler className="h-3.5 w-3.5" /> Medidas da peça · {selectedSize}
                  </p>
                  <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    {(
                      [
                        ["Comprimento", fit.garment.heightCm, fit.garment.fromChart.height],
                        ["Largura (base)", fit.garment.widthCm, fit.garment.fromChart.width],
                        ["Ombro a ombro", fit.garment.shoulderCm, fit.garment.fromChart.shoulder],
                        ["Manga", fit.garment.sleeveCm, fit.garment.fromChart.sleeve],
                      ] as const
                    ).map(([label, value, real]) => (
                      <div key={label}>
                        <dt className="text-slate-400">{label}</dt>
                        <dd className="font-bold tabular-nums">
                          {value} cm{!real && <span className="ml-1 text-[10px] font-medium text-slate-400">aprox.</span>}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {!product.size_chart?.rows?.length && (
                    <p className="mt-2 text-[10px] leading-snug text-slate-400">
                      Produto sem tabela de medidas cadastrada: valores aproximados.
                    </p>
                  )}
                </div>
              )}

              {/* Veredito geral + Recomendação */}
              <div className="card space-y-5 p-4 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="eyebrow">Etapa 2 de 2 · Provador</span>
                    <h2 className="mt-2 text-lg font-extrabold break-words sm:text-xl">{product.name}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep("body")}
                    className="btn btn-secondary btn-sm shrink-0"
                  >
                    <Sliders className="h-3.5 w-3.5" /> Editar corpo
                  </button>
                </div>

                {/* Tamanho recomendado */}
                {recommendation && (
                  <div className="flex flex-col gap-3 rounded-2xl bg-brand-50 px-4 py-3 ring-1 ring-brand-100 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-brand-700" />
                      <p className="text-sm text-brand-950">
                        Tamanho recomendado para seu corpo:{" "}
                        <strong className="font-display text-base font-black text-brand-700">
                          {recommendation.size}
                        </strong>
                        {recommendation.overallTone === "danger" && (
                          <span className="mt-0.5 block text-xs font-semibold text-red-700">
                            Maior opção disponível, mas ainda pode não servir bem nas suas medidas.
                          </span>
                        )}
                      </p>
                    </div>
                    {selectedSize !== recommendation.size && (
                      <button
                        type="button"
                        onClick={() => setSelectedSize(recommendation.size)}
                        className="btn btn-primary btn-sm shrink-0 self-start sm:self-auto"
                      >
                        Vestir {recommendation.size}
                      </button>
                    )}
                  </div>
                )}

                {/* Seletor de tamanhos */}
                <div>
                  <p className="label">Experimente outros tamanhos</p>
                  <div className="flex flex-wrap gap-2">
                    {availableSizes.map((s) => {
                      const active = selectedSize === s;
                      const isRec = recommendation?.size === s;
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setSelectedSize(s)}
                          className={cn(
                            "relative min-w-13 rounded-xl border-2 px-3.5 py-2.5 text-sm font-extrabold transition",
                            active
                              ? "border-brand-700 bg-brand-700 text-white shadow-md shadow-brand-700/25"
                              : "border-slate-200 bg-white text-slate-700 hover:border-brand-300",
                          )}
                        >
                          {s}
                          {isRec && (
                            <span
                              title="Recomendado"
                              className={cn(
                                "absolute -top-2 -right-2 rounded-full px-1.5 py-0.5 text-[9px] font-black text-white shadow",
                                recommendation?.overallTone === "danger" ? "bg-amber-500" : "bg-emerald-500",
                              )}
                            >
                              {recommendation?.overallTone === "danger" ? "MELHOR" : "IDEAL"}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Seletor de cor */}
                {product.colors.length > 0 && (
                  <div>
                    <p className="label">
                      Cor da peça: <span className="font-normal text-slate-500">{selectedColor.name}</span>
                    </p>
                    <div className="flex flex-wrap gap-2.5">
                      {product.colors.map((c) => {
                        const active = selectedColor.name === c.name;
                        return (
                          <button
                            key={c.name}
                            type="button"
                            title={c.name}
                            onClick={() => setSelectedColor(c)}
                            className={cn(
                              "flex h-9 w-9 items-center justify-center rounded-full ring-2 ring-offset-2 transition",
                              active ? "ring-brand-700" : "ring-slate-200 hover:ring-slate-400",
                            )}
                            style={{ backgroundColor: c.hex }}
                            aria-label={c.name}
                          >
                            {active && (
                              <Check
                                className={cn(
                                  "h-4 w-4",
                                  ["#ffffff", "#fff", "#facc15"].includes(c.hex.toLowerCase()) ? "text-slate-900" : "text-white",
                                )}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Resumo do ajuste atual */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900">
                      Avaliação do tamanho <span className="text-brand-700">{selectedSize}</span>
                    </p>
                    <span className={cn("badge", TONE_BADGE[fit.overallTone])}>{fit.overallLabel}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-600">{fit.overallTip}</p>
                </div>
              </div>

              {/* Barras de status detalhadas */}
              <div className="space-y-3">
                <h3 className="flex items-center gap-2 text-sm font-extrabold tracking-wide text-slate-700 uppercase">
                  <Ruler className="h-4 w-4 text-brand-700" /> Barras de caimento por região
                </h3>
                {fit.metrics.map((m) => (
                  <FitStatusBar key={m.key} metric={m} />
                ))}
              </div>

              {/* Ações finais */}
              <div className="flex flex-col gap-3 pb-2 sm:flex-row sm:flex-wrap sm:pb-0">
                <button
                  type="button"
                  onClick={() => addToQuote({ product, color: product.colors.length ? selectedColor.name : null, size: selectedSize, quantity: 1 })}
                  className="btn btn-primary btn-lg w-full sm:flex-1"
                >
                  <ClipboardPlus className="h-5 w-5" /> Adicionar {selectedSize} ao orçamento
                </button>
                <a
                  href={whatsappLink(whatsapp, waMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-whatsapp btn-lg flex-1"
                >
                  <WhatsAppIcon className="h-5 w-5" /> Pedir tamanho {selectedSize}
                </a>
                <Link href={`/produtos/${product.slug}`} className="btn btn-secondary btn-lg">
                  Voltar ao produto
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
