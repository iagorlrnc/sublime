"use client";

import Link from "next/link";
import { useEffect } from "react";
import { CheckCircle2, ClipboardList, X } from "lucide-react";
import { useQuoteCart } from "@/components/site/QuoteCartProvider";
import { formatSizeGrid, itemQuantity } from "@/lib/quote";
import { cn } from "@/lib/utils";

/** Ícone do orçamento no cabeçalho, com contador de itens. */
export function QuoteCartButton({ className }: { className?: string }) {
  const { count, ready } = useQuoteCart();
  return (
    <Link
      href="/orcamento"
      className={cn("relative inline-flex items-center gap-2 rounded-lg p-2 text-slate-700 transition hover:bg-slate-100 hover:text-brand-700", className)}
      aria-label={count > 0 ? `Meu orçamento: ${count} ${count === 1 ? "item" : "itens"}` : "Meu orçamento"}
    >
      <ClipboardList className="h-6 w-6" />
      <span className="hidden text-sm font-semibold xl:inline">Orçamento</span>
      {ready && count > 0 && (
        <span className="absolute -top-0.5 left-6 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-700 px-1 text-[11px] leading-none font-bold text-white ring-2 ring-white">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}

/** Aviso exibido depois de "Adicionar ao orçamento". */
export function QuoteAddedToast() {
  const { lastAdded, dismissLastAdded, count } = useQuoteCart();

  useEffect(() => {
    if (!lastAdded) return;
    const t = window.setTimeout(dismissLastAdded, 6000);
    return () => window.clearTimeout(t);
  }, [lastAdded, dismissLastAdded]);

  if (!lastAdded) return null;
  const { line } = lastAdded;

  return (
    <div
      role="status"
      aria-live="polite"
      key={lastAdded.at}
      className="fixed inset-x-4 bottom-24 z-50 animate-fade-up rounded-2xl bg-white p-4 shadow-2xl ring-1 ring-slate-200 sm:inset-x-auto sm:top-24 sm:right-6 sm:bottom-auto sm:w-96"
    >
      <div className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-900">Adicionado ao orçamento</p>
          <p className="mt-0.5 truncate text-sm text-slate-600">{line.product_name}</p>
          <p className="text-xs text-slate-500">
            {[line.color, formatSizeGrid(line.sizes, ", "), `${itemQuantity(line.sizes)} pçs`].filter(Boolean).join(" · ")}
          </p>
        </div>
        <button type="button" onClick={dismissLastAdded} className="-m-1 rounded-lg p-1 text-slate-400 hover:text-slate-700" aria-label="Fechar aviso">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={dismissLastAdded} className="btn btn-secondary btn-sm">
          Continuar
        </button>
        <Link href="/orcamento" onClick={dismissLastAdded} className="btn btn-primary btn-sm">
          Ver orçamento ({count})
        </Link>
      </div>
    </div>
  );
}
