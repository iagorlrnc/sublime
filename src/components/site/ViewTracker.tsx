"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

/** Registra uma visualização do produto (uma vez por sessão do navegador; o banco limita a 1 por dia por visitante). */
export function ViewTracker({ companyId, slug }: { companyId: string; slug: string }) {
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!url || url.includes("SEU-PROJETO")) return;
    const key = `viewed:${slug}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* navegação privada: segue sem marcar */
    }
    createClient()
      .rpc("increment_product_view", { p_company: companyId, p_slug: slug })
      .then(() => undefined);
  }, [companyId, slug]);
  return null;
}
