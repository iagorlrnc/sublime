"use client";

import Link from "next/link";
import { useEffect } from "react";
import { PlatformMark } from "@/components/Logo";

/** Tela de erro amigável (site e painel) + envio do erro para o monitoramento. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    void fetch("/api/erros", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: error.message, digest: error.digest, path: window.location.pathname }),
      keepalive: true,
    }).catch(() => undefined);
  }, [error]);

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center bg-slate-50 px-6 py-16 text-center">
      <PlatformMark className="h-16 w-16" />
      <h1 className="mt-6 text-2xl font-extrabold">Algo deu errado por aqui</h1>
      <p className="mt-2 max-w-md text-slate-500">
        Nossa equipe já foi avisada. Tente de novo em instantes ou fale com a gente pelo WhatsApp.
      </p>
      {error.digest && <p className="mt-2 font-mono text-xs text-slate-400">Código: {error.digest}</p>}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="btn btn-primary">
          Tentar novamente
        </button>
        <Link href="/" className="btn btn-secondary">
          Voltar ao início
        </Link>
      </div>
    </div>
  );
}
