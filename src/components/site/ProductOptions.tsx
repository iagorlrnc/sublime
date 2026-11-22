"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, ClipboardPlus, FileText, Minus, Plus, Ruler } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons";
import { useQuoteCart } from "@/components/site/QuoteCartProvider";
import type { Product } from "@/lib/types";
import { cn, whatsappLink } from "@/lib/utils";

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function ProductOptions({
  product,
  whatsapp,
  storeName,
  showMannequin = true,
}: {
  product: Product;
  whatsapp: string | null;
  storeName: string;
  showMannequin?: boolean;
}) {
  const [color, setColor] = useState(product.colors[0]?.name ?? "");
  const [size, setSize] = useState("");
  const [qty, setQty] = useState(Math.max(product.min_quantity ?? 1, 1));
  const [pageUrl, setPageUrl] = useState("");
  const { add, count, ready } = useQuoteCart();

  useEffect(() => setPageUrl(window.location.href), []);

  const measurements = product.size_chart.rows.find((r) => r.size === size);

  const message = [
    `Olá, ${storeName}! Tenho interesse no produto:`,
    `*${product.name}*`,
    color && `Cor: ${color}`,
    size && `Tamanho: ${size}`,
    `Quantidade: ${qty}`,
    pageUrl,
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <div className="mt-8 space-y-7">
      {product.colors.length > 0 && (
        <div>
          <p className="text-sm font-bold text-slate-900">
            Cor: <span className="font-medium text-slate-500">{color}</span>
          </p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {product.colors.map((c) => (
              <button
                key={c.name}
                type="button"
                title={c.name}
                onClick={() => setColor(c.name)}
                className={cn(
                  "relative flex h-10 w-10 items-center justify-center rounded-full ring-2 ring-offset-2 transition",
                  color === c.name ? "ring-brand-700" : "ring-slate-200 hover:ring-slate-400",
                )}
                style={{ backgroundColor: c.hex }}
                aria-label={c.name}
                aria-pressed={color === c.name}
              >
                {color === c.name && (
                  <Check className={cn("h-4 w-4", ["#ffffff", "#fff", "#facc15"].includes(c.hex.toLowerCase()) ? "text-slate-900" : "text-white")} />
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {product.sizes.length > 0 && (
        <div>
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-slate-900">
              Tamanho: <span className="font-medium text-slate-500">{size || "selecione"}</span>
            </p>
            {product.size_chart.rows.length > 0 && (
              <button
                type="button"
                onClick={() => scrollToSection("medidas")}
                className="flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"
              >
                <Ruler className="h-4 w-4" /> Tabela de medidas
              </button>
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {product.sizes.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSize(s === size ? "" : s)}
                className={cn(
                  "min-w-12 rounded-xl border-2 px-3 py-2.5 text-sm font-bold transition",
                  size === s ? "border-brand-700 bg-brand-700 text-white" : "border-slate-200 text-slate-700 hover:border-brand-300",
                )}
                aria-pressed={size === s}
              >
                {s}
              </button>
            ))}
          </div>

          {measurements && (
            <div className="mt-4 animate-fade-up rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-100">
              <p className="text-xs font-bold tracking-wide text-brand-800 uppercase">Medidas do tamanho {size}</p>
              <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3">
                {product.size_chart.columns.map((col, i) => (
                  <div key={col}>
                    <dt className="text-xs text-brand-700/80">{col}</dt>
                    <dd className="font-display text-lg font-extrabold text-brand-900">{measurements.values[i] || "—"}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      )}

      <div>
        <p className="text-sm font-bold text-slate-900">Quantidade</p>
        <div className="mt-3 flex items-center gap-3">
          <div className="flex items-center rounded-xl border-2 border-slate-200">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="p-3 text-slate-600 hover:text-brand-700" aria-label="Diminuir">
              <Minus className="h-4 w-4" />
            </button>
            <input
              type="number"
              min={1}
              value={qty}
              onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
              className="w-16 border-0 bg-transparent text-center font-bold focus:outline-none [&::-webkit-inner-spin-button]:appearance-none"
              aria-label="Quantidade"
            />
            <button type="button" onClick={() => setQty((q) => q + 1)} className="p-3 text-slate-600 hover:text-brand-700" aria-label="Aumentar">
              <Plus className="h-4 w-4" />
            </button>
          </div>
          {product.min_quantity && product.min_quantity > 1 && (
            <span className="text-xs text-slate-500">Mínimo de {product.min_quantity} peças</span>
          )}
        </div>
      </div>

      {/* Link para Manequim Virtual 3D (recurso do plano) */}
      {showMannequin && (
      <Link
        href={`/produtos/${product.slug}/manequim`}
        className="group flex flex-col justify-between gap-3 rounded-2xl border border-brand-200 bg-brand-50/70 px-5 py-4 transition hover:border-brand-300 hover:bg-brand-50 sm:flex-row sm:items-center"
      >
        <div>
          <p className="text-sm font-bold text-slate-900">Manequim virtual 3D</p>
          <p className="mt-0.5 text-xs text-slate-600">
            Ajuste suas medidas e veja qual tamanho fica na medida.
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-brand-700">
          Testar agora <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </Link>
      )}

      <div className="space-y-3">
        <button
          type="button"
          onClick={() => add({ product, color: color || null, size: size || null, quantity: qty })}
          className="btn btn-primary btn-lg w-full"
        >
          <ClipboardPlus className="h-5 w-5" /> Adicionar ao orçamento
        </button>
        {product.sizes.length > 0 && !size && (
          <p className="text-center text-xs text-slate-500">Sem tamanho selecionado, o item entra como &quot;A definir&quot; — dá para ajustar a grade no orçamento.</p>
        )}
        <div className="flex flex-col gap-3 sm:flex-row">
          <a href={whatsappLink(whatsapp, message)} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp btn-lg flex-1">
            <WhatsAppIcon className="h-5 w-5" /> Pedir pelo WhatsApp
          </a>
          {ready && count > 0 ? (
            <Link href="/orcamento" className="btn btn-secondary btn-lg flex-1">
              <FileText className="h-5 w-5" /> Ver orçamento ({count})
            </Link>
          ) : (
            <button type="button" onClick={() => scrollToSection("orcamento")} className="btn btn-secondary btn-lg flex-1">
              <FileText className="h-5 w-5" /> Solicitar orçamento
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
