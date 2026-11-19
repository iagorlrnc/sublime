import Image from "next/image";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span className={cn("relative inline-block shrink-0 overflow-hidden rounded-full bg-white ring-1 ring-black/10", className)}>
      <Image src="/icons/logo.jpg" alt="" aria-hidden="true" fill sizes="80px" className="object-cover" priority />
    </span>
  );
}

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className="h-11 w-11 drop-shadow-sm" />
      <span className="flex flex-col leading-none">
        <span className={cn("font-display text-xl font-black tracking-[0.12em] uppercase", light ? "text-white" : "text-brand-700")}>
          Sublime
        </span>
        <span className={cn("mt-1 text-[10px] font-semibold tracking-[0.2em] uppercase", light ? "text-brand-300" : "text-slate-500")}>
          Uniformes · Palmas
        </span>
      </span>
    </span>
  );
}
