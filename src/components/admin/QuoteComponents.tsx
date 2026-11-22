"use client";

import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { updateQuote, updateQuoteItemPrices, updateQuoteStatus } from "@/app/admin/actions/quotes";
import { FormMessage, SubmitButton } from "@/components/admin/ui";
import { formatMoney, formatSizeGrid } from "@/lib/quote";
import type { ActionResult, QuoteItem, QuoteRequest, QuoteStatus } from "@/lib/types";
import { QUOTE_STATUS, cn } from "@/lib/utils";

const STATUS_LIST = Object.keys(QUOTE_STATUS) as QuoteStatus[];

export function QuoteStatusSelect({ id, status }: { id: string; status: QuoteStatus }) {
  const [value, setValue] = useState<QuoteStatus>(status);
  const [pending, setPending] = useState(false);

  return (
    <div className="inline-flex items-center gap-1.5">
      <select
        value={value}
        disabled={pending}
        aria-label="Status do orçamento"
        onChange={async (e) => {
          const next = e.target.value as QuoteStatus;
          setValue(next);
          setPending(true);
          const res = await updateQuoteStatus(id, next);
          setPending(false);
          if (!res.ok) {
            setValue(value);
            window.alert(res.error);
          }
        }}
        className={cn(
          "cursor-pointer rounded-full border-0 px-3 py-1 text-xs font-bold ring-1 ring-inset focus:ring-2 focus:ring-brand-500",
          QUOTE_STATUS[value].className,
        )}
      >
        {STATUS_LIST.map((s) => (
          <option key={s} value={s} className="bg-white text-slate-900">
            {QUOTE_STATUS[s].label}
          </option>
        ))}
      </select>
      {pending && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />}
    </div>
  );
}

export function QuoteEditForm({ quote }: { quote: QuoteRequest }) {
  const [state, action] = useActionState<ActionResult | null, FormData>(updateQuote, null);

  return (
    <form action={action} className="card space-y-4 p-6">
      <input type="hidden" name="id" value={quote.id} />
      <h2 className="text-lg font-extrabold">Acompanhamento interno</h2>
      <FormMessage state={state} />
      <div>
        <label className="label" htmlFor="q-status">Status do atendimento</label>
        <select id="q-status" name="status" defaultValue={quote.status} className="input">
          {STATUS_LIST.map((s) => (
            <option key={s} value={s}>
              {QUOTE_STATUS[s].label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="q-notes">Anotações internas</label>
        <textarea
          id="q-notes"
          name="notes"
          rows={5}
          defaultValue={quote.notes ?? ""}
          className="input"
          placeholder="Ex.: Orçamento de R$ 1.200 enviado via WhatsApp, aguardando aprovação da arte..."
        />
      </div>
      <SubmitButton className="w-full">Salvar acompanhamento</SubmitButton>
    </form>
  );
}

/** Tabela de itens do orçamento, com edição dos valores unitários. */
export function QuoteItemsEditor({ quoteId, items, editable }: { quoteId: string; items: QuoteItem[]; editable: boolean }) {
  const [state, action] = useActionState<ActionResult | null, FormData>(updateQuoteItemPrices, null);
  const [prices, setPrices] = useState<string[]>(() => items.map((i) => formatMoney(i.unit_price)));

  const parse = (v: string) => {
    const n = Number(v.trim().replace(/\./g, "").replace(",", "."));
    return v.trim() === "" || !Number.isFinite(n) ? null : n;
  };
  const totals = items.map((item, i) => {
    const p = parse(prices[i] ?? "");
    return p === null ? null : p * item.quantity;
  });
  const allPriced = totals.every((t) => t !== null);
  const grand = totals.reduce<number>((sum, t) => sum + (t ?? 0), 0);

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={quoteId} />
      <FormMessage state={state} />

      {/* Celular: cartões */}
      <ul className="space-y-3 md:hidden">
        {items.map((item, i) => (
          <li key={i} className="rounded-xl border border-slate-200 p-3">
            <p className="font-bold break-words text-slate-900">
              {i + 1}. {item.product_name}
            </p>
            <p className="text-xs text-slate-500">{[item.fabric, item.color ? `Cor: ${item.color}` : null].filter(Boolean).join(" · ")}</p>
            <p className="mt-2 text-sm text-slate-700">
              <span className="font-semibold">Grade:</span> {formatSizeGrid(item.sizes, " · ")}
            </p>
            <div className="mt-2 flex items-end justify-between gap-3">
              <div className="text-sm">
                <span className="font-semibold">{item.quantity}</span> pçs
              </div>
              <label className="flex items-center gap-1.5 text-xs text-slate-500">
                R$
                <input
                  name={editable ? `price_${i}` : undefined}
                  value={prices[i] ?? ""}
                  onChange={(e) => setPrices((p) => p.map((v, j) => (j === i ? e.target.value : v)))}
                  disabled={!editable}
                  inputMode="decimal"
                  placeholder="0,00"
                  className="input w-24 py-1.5 text-right text-sm"
                  aria-label={`Valor unitário do item ${i + 1}`}
                />
              </label>
            </div>
            <p className="mt-1 text-right text-xs text-slate-500">
              Total: <strong className="text-slate-800">{totals[i] === null ? "—" : `R$ ${formatMoney(totals[i])}`}</strong>
            </p>
          </li>
        ))}
      </ul>

      {/* Desktop: tabela */}
      <div className="hidden overflow-x-auto md:block">
        <table className="table-base">
          <thead>
            <tr>
              <th>Nº</th>
              <th>Descrição</th>
              <th>Tam. / grade</th>
              <th className="text-center">Qtd.</th>
              <th className="text-right">Unit. (R$)</th>
              <th className="text-right">Total (R$)</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, i) => (
              <tr key={i}>
                <td className="text-xs text-slate-500">{i + 1}</td>
                <td className="max-w-xs">
                  <p className="font-semibold text-slate-900">{item.product_name}</p>
                  <p className="text-xs text-slate-500">{[item.fabric, item.color ? `Cor: ${item.color}` : null].filter(Boolean).join(" · ")}</p>
                </td>
                <td className="text-xs whitespace-pre-line text-slate-700">{formatSizeGrid(item.sizes, "\n")}</td>
                <td className="text-center font-semibold">{item.quantity}</td>
                <td className="text-right">
                  <input
                    name={editable ? `price_${i}` : undefined}
                    value={prices[i] ?? ""}
                    onChange={(e) => setPrices((p) => p.map((v, j) => (j === i ? e.target.value : v)))}
                    disabled={!editable}
                    inputMode="decimal"
                    placeholder="0,00"
                    className="input ml-auto w-24 py-1.5 text-right text-sm"
                    aria-label={`Valor unitário do item ${i + 1}`}
                  />
                </td>
                <td className="text-right font-semibold whitespace-nowrap">{totals[i] === null ? "—" : formatMoney(totals[i])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-600">
          {items.reduce((s, i) => s + i.quantity, 0)} peças · Total:{" "}
          <strong className="text-slate-900">{allPriced ? `R$ ${formatMoney(grand)}` : "a definir"}</strong>
        </p>
        {editable && <SubmitButton className="w-full sm:w-auto">Salvar valores</SubmitButton>}
      </div>
    </form>
  );
}
