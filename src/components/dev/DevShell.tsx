"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Building2, ExternalLink, Gauge, Layers, LogOut, Menu, ShieldCheck, X } from "lucide-react";
import { PlatformMark } from "@/components/Logo";
import { devSignOut } from "@/app/dev/actions";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Visão geral", icon: Gauge },
  { href: "/empresas", label: "Empresas", icon: Building2 },
  { href: "/planos", label: "Planos", icon: Layers },
  { href: "/acessos", label: "Acessos", icon: ShieldCheck },
];

/** Layout do painel dev (controle da plataforma). */
export function DevShell({
  user,
  platformName,
  landing,
  children,
}: {
  user: { name: string; email: string };
  platformName: string;
  landing: string;
  children: React.ReactNode;
}) {
  const rawPath = usePathname();
  const base = rawPath === "/dev" || rawPath.startsWith("/dev/") ? "/dev" : "";
  const pathname = rawPath.replace(/^\/dev(?=\/|$)/, "") || "/";
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  const current = NAV.find((i) => isActive(i.href));

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-3 px-5">
        <PlatformMark className="h-9 w-9" />
        <div className="min-w-0 leading-tight">
          <p className="truncate font-display text-sm font-black text-white">{platformName}</p>
          <p className="text-[11px] text-amber-300">Painel dev</p>
        </div>
      </div>
      <nav className="flex-1 space-y-0.5 px-3 py-4">
        {NAV.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href === "/" ? base || "/" : `${base}${item.href}`}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                isActive(item.href) ? "bg-amber-500 text-ink-950" : "text-slate-300 hover:bg-white/5 hover:text-white",
              )}
            >
              <Icon className="h-4.5 w-4.5" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-3">
        <a href={landing} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/5 hover:text-white">
          <ExternalLink className="h-4.5 w-4.5" /> Ver landing page
        </a>
        <form action={devSignOut}>
          <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 hover:bg-red-500/10 hover:text-red-300">
            <LogOut className="h-4.5 w-4.5" /> Sair
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100/70">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 bg-ink-950 lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink-950/60" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-ink-950 shadow-2xl">
            <button onClick={() => setOpen(false)} className="absolute top-4 right-3 p-1.5 text-slate-400" aria-label="Fechar menu">
              <X className="h-5 w-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-slate-200 bg-white/85 px-4 backdrop-blur-lg sm:px-6 lg:px-8">
          <button onClick={() => setOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Abrir menu">
            <Menu className="h-5 w-5" />
          </button>
          <p className="font-display text-base font-bold text-slate-900">{current?.label ?? "Painel dev"}</p>
          <div className="ml-auto hidden text-right sm:block">
            <p className="text-sm font-semibold text-slate-900">{user.name}</p>
            <p className="text-xs text-slate-500">{user.email}</p>
          </div>
        </header>
        <main className="px-4 py-8 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
