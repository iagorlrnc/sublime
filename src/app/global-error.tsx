"use client";

import { useEffect } from "react";

/** Último recurso: erro no layout raiz. Precisa renderizar <html> e <body> próprios. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    void fetch("/api/erros", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: error.message, digest: error.digest, path: window.location.pathname }),
      keepalive: true,
    }).catch(() => undefined);
  }, [error]);

  return (
    <html lang="pt-BR">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0, background: "#f8fafc" }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 24 }}>Algo deu errado</h1>
          <p style={{ color: "#64748b" }}>Nossa equipe já foi avisada. Tente novamente em instantes.</p>
          <button
            type="button"
            onClick={reset}
            style={{ marginTop: 16, padding: "10px 18px", borderRadius: 10, border: 0, background: "#1d1fd8", color: "#fff", fontWeight: 700, cursor: "pointer" }}
          >
            Tentar novamente
          </button>
        </div>
      </body>
    </html>
  );
}
