"use client";

import { usePathname } from "next/navigation";

/** Prefixo do painel no navegador ("" no subdomínio app.*, "/admin" por caminho). */
export function useAdminPrefix(): string {
  const pathname = usePathname();
  return pathname === "/admin" || pathname.startsWith("/admin/") ? "/admin" : "";
}

/** Prefixo do painel dev no navegador ("" no subdomínio dev.*, "/dev" por caminho). */
export function useDevPrefix(): string {
  const pathname = usePathname();
  return pathname === "/dev" || pathname.startsWith("/dev/") ? "/dev" : "";
}
