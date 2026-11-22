"use client";

import { usePathname } from "next/navigation";
import { WhatsAppIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

export function WhatsAppFloat({ href }: { href: string }) {
  const pathname = usePathname();
  // No manequim o botão flutuante cobriria os controles no celular (a página já tem o botão de pedido)
  const onMannequin = pathname?.endsWith("/manequim");

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Fale conosco pelo WhatsApp"
      className={cn(
        "group fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-full bg-[#25D366] p-3.5 text-white shadow-2xl shadow-green-700/40 transition hover:scale-105 sm:right-5 sm:bottom-5 sm:p-4",
        onMannequin && "max-lg:hidden",
      )}
      style={{ marginBottom: "env(safe-area-inset-bottom)" }}
    >
      <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-[#25D366] opacity-30" />
      <WhatsAppIcon className="h-6 w-6 sm:h-7 sm:w-7" />
      <span className="hidden max-w-0 overflow-hidden text-sm font-semibold whitespace-nowrap transition-all duration-300 group-hover:max-w-xs sm:inline">
        Fale conosco
      </span>
    </a>
  );
}
