"use client";

import Link from "next/link";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { validGaId, validPixelId } from "@/lib/analytics-ids";

/**
 * Google Analytics 4 + Meta Pixel carregados SOMENTE após o consentimento do visitante (LGPD).
 * Nos sites das empresas, os IDs vêm das configurações de cada empresa (recurso do plano);
 * na landing da plataforma, de NEXT_PUBLIC_GA_ID / NEXT_PUBLIC_META_PIXEL_ID.
 * Sem nenhum ID, nem o aviso de cookies aparece.
 */

// Só aceita IDs no formato esperado (vão dentro de scripts inline)
// Consentimento por site (cada subdomínio tem o próprio armazenamento)
const STORAGE_KEY = "cookie-consent";
const OPEN_EVENT = "app:open-cookie-preferences";

type Consent = "granted" | "denied" | null;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

function readConsent(): Consent {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return null;
  }
}

function saveConsent(v: Exclude<Consent, null>) {
  try {
    window.localStorage.setItem(STORAGE_KEY, v);
  } catch {
    /* navegação privada: vale só nesta visita */
  }
}

/** Registra uma conversão (pedido de orçamento enviado) nas ferramentas ativas. */
export function trackLead(params: { value?: number; items?: number } = {}) {
  window.gtag?.("event", "generate_lead", { currency: "BRL", ...params });
  window.fbq?.("track", "Lead", params.value ? { currency: "BRL", value: params.value } : undefined);
}

export function Analytics({ gaId, pixelId }: { gaId?: string | null; pixelId?: string | null }) {
  const GA_ID = validGaId(gaId);
  const PIXEL_ID = validPixelId(pixelId);
  const ENABLED = Boolean(GA_ID || PIXEL_ID);
  const [consent, setConsent] = useState<Consent>(null);
  const [showBanner, setShowBanner] = useState(false);
  const pathname = usePathname();
  const firstPath = useRef(true);

  useEffect(() => {
    if (!ENABLED) return;
    const c = readConsent();
    setConsent(c);
    setShowBanner(c === null);
    const open = () => setShowBanner(true);
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, [ENABLED]);

  // Meta Pixel: PageView nas navegações do lado do cliente (o GA4 já mede pelo histórico)
  useEffect(() => {
    if (firstPath.current) {
      firstPath.current = false;
      return;
    }
    if (consent === "granted") window.fbq?.("track", "PageView");
  }, [pathname, consent]);

  if (!ENABLED) return null;

  const choose = (v: Exclude<Consent, null>) => {
    saveConsent(v);
    setShowBanner(false);
    if (v === "denied" && consent === "granted") {
      // Já carregado nesta visita: recarrega para descarregar os scripts
      window.location.reload();
      return;
    }
    setConsent(v);
  };

  return (
    <>
      {consent === "granted" && GA_ID && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
          <Script id="ga4-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${GA_ID}',{anonymize_ip:true});`}
          </Script>
        </>
      )}
      {consent === "granted" && PIXEL_ID && (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${PIXEL_ID}');fbq('track','PageView');`}
        </Script>
      )}

      {showBanner && (
        <div
          role="dialog"
          aria-live="polite"
          aria-label="Aviso de cookies"
          className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-3xl rounded-2xl bg-white p-4 shadow-2xl ring-1 ring-slate-200 sm:inset-x-6 sm:bottom-6 sm:p-5"
        >
          <p className="text-sm leading-relaxed text-slate-600">
            Usamos cookies de estatística e publicidade (Google Analytics e Meta) para entender como o site é usado e melhorar
            nossas campanhas. Eles só são ativados com a sua permissão.{" "}
            <Link href="/privacidade" className="font-semibold text-brand-700 underline underline-offset-2">
              Saiba mais
            </Link>
          </p>
          <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => choose("denied")} className="btn btn-secondary">
              Recusar
            </button>
            <button type="button" onClick={() => choose("granted")} className="btn btn-primary">
              Aceitar
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/** Link do rodapé para reabrir o aviso de cookies. */
export function CookiePreferencesButton({ className, enabled }: { className?: string; enabled: boolean }) {
  if (!enabled) return null;
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))} className={className}>
      Preferências de cookies
    </button>
  );
}
