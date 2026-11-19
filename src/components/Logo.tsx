import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={cn("shrink-0", className)} aria-hidden="true">
      <circle cx="100" cy="100" r="100" fill="#1D1FD8" />
      <path d="M58 70 C 90 52, 130 50, 158 58 L 150 66 C 124 60, 92 62, 64 76 Z" fill="#ffffff" />
      <text
        x="100"
        y="128"
        textAnchor="middle"
        fontFamily="var(--font-montserrat), Arial Black, Arial, sans-serif"
        fontWeight={900}
        fontStyle="italic"
        fontSize={68}
        fill="#ffffff"
        letterSpacing={-3}
      >
        63
      </text>
      <text
        x="100"
        y="156"
        textAnchor="middle"
        fontFamily="var(--font-montserrat), Arial, sans-serif"
        fontWeight={800}
        fontSize={17}
        fill="#ffffff"
        letterSpacing={1.5}
      >
        UNIFORMES
      </text>
    </svg>
  );
}

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className="h-11 w-11 drop-shadow-sm" />
      <span className="flex flex-col leading-none">
        <span className={cn("font-display text-xl font-black italic tracking-tight", light ? "text-white" : "text-brand-700")}>
          63 UNIFORMES
        </span>
        <span className={cn("mt-1 text-[10px] font-semibold tracking-[0.2em] uppercase", light ? "text-brand-200" : "text-slate-500")}>
          Palmas · Tocantins
        </span>
      </span>
    </span>
  );
}
