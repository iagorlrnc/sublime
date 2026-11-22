"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

interface TurnstileApi {
  render: (el: HTMLElement, opts: { sitekey: string; language?: string; theme?: string }) => string;
  reset: (id?: string) => void;
  remove: (id?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/**
 * Cloudflare Turnstile (verificação anti-robô sem quebra-cabeças).
 * Só aparece quando NEXT_PUBLIC_TURNSTILE_SITE_KEY está definida.
 * O widget insere no formulário o campo oculto `cf-turnstile-response`.
 * Mude `resetKey` (ex.: a cada erro de envio) para gerar um novo token.
 */
export function TurnstileWidget({ resetKey = 0 }: { resetKey?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const [ready, setReady] = useState(() => typeof window !== "undefined" && Boolean(window.turnstile));

  useEffect(() => {
    if (!SITE_KEY || !ready || !ref.current || !window.turnstile) return;
    widgetId.current = window.turnstile.render(ref.current, { sitekey: SITE_KEY, language: "pt-br", theme: "light" });
    return () => {
      if (widgetId.current) window.turnstile?.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [ready]);

  useEffect(() => {
    if (resetKey > 0 && widgetId.current) window.turnstile?.reset(widgetId.current);
  }, [resetKey]);

  if (!SITE_KEY) return null;
  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={() => setReady(true)}
      />
      <div ref={ref} className="min-h-[65px]" />
    </>
  );
}

/** Caixa de aceite da Política de Privacidade (LGPD). */
export function PrivacyConsent({
  id,
  checked,
  onChange,
}: {
  id: string;
  checked?: boolean;
  onChange?: (v: boolean) => void;
}) {
  return (
    <label htmlFor={id} className="flex items-start gap-2.5 text-sm text-slate-600">
      <input
        id={id}
        name="consent"
        type="checkbox"
        required
        {...(onChange ? { checked: Boolean(checked), onChange: (e) => onChange(e.target.checked) } : {})}
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-brand-700"
      />
      <span>
        Li e concordo com a{" "}
        <Link href="/privacidade" target="_blank" className="font-semibold text-brand-700 underline underline-offset-2">
          Política de Privacidade
        </Link>{" "}
        e autorizo o uso dos meus dados para receber este orçamento. *
      </span>
    </label>
  );
}
