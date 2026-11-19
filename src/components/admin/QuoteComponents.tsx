"use client";

import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { updateQuote, updateQuoteStatus } from "@/app/admin/actions/quotes";
import { FormMessage, SubmitButton } from "@/components/admin/ui";
import type { ActionResult, QuoteRequest, QuoteStatus } from "@/lib/types";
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
