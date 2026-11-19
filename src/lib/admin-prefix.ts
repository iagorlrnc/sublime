"use client";

import { usePathname } from "next/navigation";

export function useAdminPrefix(): string {
  const pathname = usePathname();
  return pathname === "/admin" || pathname.startsWith("/admin/") ? "/admin" : "";
}

