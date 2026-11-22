import { cn } from "@/lib/utils";
import { PLATFORM_NAME } from "@/lib/tenant";

/** Monograma da empresa: "63 Uniformes" -> "63", "Malharia São José" -> "MS". */
export function initialsOf(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  // Nome começando com número ("63 Uniformes", "63Uniformes") usa o número
  const digits = words[0].match(/^\d+/)?.[0];
  if (digits) return digits.slice(0, 3);
  return words
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

/** Marca da empresa (site e documentos): logo enviado no painel ou monograma com o nome. */
export function Logo({
  name,
  logoUrl,
  subtitle,
  className,
  light = false,
}: {
  name: string;
  logoUrl?: string | null;
  subtitle?: string | null;
  className?: string;
  light?: boolean;
}) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2.5", className)}>
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo enviado pela empresa (qualquer origem)
        <img src={logoUrl} alt="" className="h-11 w-11 shrink-0 rounded-full bg-white object-contain drop-shadow-sm" />
      ) : (
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-700 font-display text-base font-black text-white italic drop-shadow-sm"
        >
          {initialsOf(name)}
        </span>
      )}
      <span className="flex min-w-0 flex-col leading-none">
        <span className={cn("block max-w-[10rem] truncate font-display text-xl font-black tracking-tight uppercase italic sm:max-w-[14rem] lg:max-w-[11rem] xl:max-w-[16rem]", light ? "text-white" : "text-brand-700")}>
          {name}
        </span>
        {subtitle && (
          <span className={cn("mt-1 truncate text-[10px] font-semibold tracking-[0.2em] uppercase", light ? "text-brand-200" : "text-slate-500")}>
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}

/** Ícone da plataforma (cabide + camiseta). */
export function PlatformMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("shrink-0", className)} aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="#1D1FD8" />
      <path
        d="M17 14.5 12 17l-3 6 4.5 2 1.5-2.5V35h18V22.5l1.5 2.5L39 23l-3-6-5-2.5c-.8 2.3-3.9 4-7 4s-6.2-1.7-7-4Z"
        fill="#fff"
      />
      <path d="M20.5 26.5h7M20.5 30h4.5" stroke="#1D1FD8" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Logo da plataforma (landing, painéis). */
export function PlatformLogo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <PlatformMark className="h-10 w-10" />
      <span className={cn("font-display text-lg font-black tracking-tight", light ? "text-white" : "text-slate-900")}>
        {PLATFORM_NAME}
      </span>
    </span>
  );
}

