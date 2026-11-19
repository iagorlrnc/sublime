"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

/** Registra uma visualização do produto (uma vez por sessão do navegador). */
export function ViewTracker({ slug }: { slug: string }) {
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!url || url.includes("SEU-PROJETO")) return;
    const key = `viewed:${slug}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    createClient().rpc("increment_product_view", { p_slug: slug }).then(() => undefined);
  }, [slug]);
  return null;
}
