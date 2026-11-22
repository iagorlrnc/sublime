"use client";

import { useActionState, useEffect, useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { submitQuote, type QuoteFormState } from "@/app/s/[tenant]/actions";
import { PrivacyConsent, TurnstileWidget } from "@/components/site/FormGuards";
import { trackLead } from "@/components/site/Analytics";

interface Props {
  productId?: string;
  productName?: string;
  sizes?: string[];
  source?: string;
  compact?: boolean;
}

const initial: QuoteFormState = { status: "idle" };

export function QuoteForm({ productId, productName, sizes = [], source = "site_contato", compact }: Props) {
  const [state, action, pending] = useActionState(submitQuote, initial);
  const [captchaReset, setCaptchaReset] = useState(0);

  // Token do Turnstile vale para um envio: gera outro quando o servidor recusa
  useEffect(() => {
    if (state.status === "error") setCaptchaReset((n) => n + 1);
    if (state.status === "success") trackLead();
  }, [state]);

  if (state.status === "success") {
    return (
      <div className="flex flex-col items-center rounded-2xl bg-emerald-50 p-8 text-center ring-1 ring-emerald-200">
        <CheckCircle2 className="h-12 w-12 text-emerald-600" />
        <p className="mt-3 text-lg font-bold text-emerald-900">Obrigado!</p>
        <p className="mt-1 text-sm text-emerald-800">{state.message}</p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="product_id" value={productId ?? ""} />
      <input type="hidden" name="product_name" value={productName ?? ""} />
      <input type="hidden" name="source" value={source} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      <div className={compact ? "grid gap-4" : "grid gap-4 sm:grid-cols-2"}>
        <div>
          <label className="label" htmlFor="q-name">Nome *</label>
          <input id="q-name" name="name" required className="input" placeholder="Seu nome" />
        </div>
        <div>
          <label className="label" htmlFor="q-phone">WhatsApp *</label>
          <input id="q-phone" name="phone" required className="input" placeholder="(63) 90000-0000" inputMode="tel" />
        </div>
        <div>
          <label className="label" htmlFor="q-email">E-mail</label>
          <input id="q-email" name="email" type="email" className="input" placeholder="voce@email.com" />
        </div>
        <div>
          <label className="label" htmlFor="q-company">Empresa / Equipe</label>
          <input id="q-company" name="company" className="input" placeholder="Opcional" />
        </div>
        <div>
          <label className="label" htmlFor="q-qty">Quantidade de peças</label>
          <input id="q-qty" name="quantity" type="number" min={1} className="input" placeholder="Ex.: 30" />
        </div>
        <div>
          <label className="label" htmlFor="q-sizes">Tamanhos</label>
          <input
            id="q-sizes"
            name="sizes"
            className="input"
            placeholder={sizes.length ? `Ex.: 10 ${sizes[1] ?? sizes[0]}, 5 ${sizes[2] ?? sizes[0]}` : "Ex.: 10 M, 5 G"}
          />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="q-msg">Mensagem</label>
        <textarea
          id="q-msg"
          name="message"
          rows={compact ? 3 : 4}
          className="input resize-none"
          placeholder={productName ? `Tenho interesse em "${productName}"...` : "Conte um pouco sobre o que você precisa"}
        />
      </div>

      <PrivacyConsent id="q-consent" />
      <TurnstileWidget resetKey={captchaReset} />

      {state.status === "error" && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 ring-1 ring-red-200">{state.message}</p>
      )}

      <button type="submit" disabled={pending} className="btn btn-primary w-full btn-lg">
        {pending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
        {pending ? "Enviando..." : "Enviar pedido de orçamento"}
      </button>
      <p className="text-center text-xs text-slate-500">Responderemos em até 1 dia útil. Seus dados estão seguros.</p>
    </form>
  );
}
