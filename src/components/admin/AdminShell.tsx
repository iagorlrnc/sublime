"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Camera,
  ExternalLink,
  FolderTree,
  Gauge,
  HelpCircle,
  Images,
  LogOut,
  Menu,
  MessageSquareQuote,
  Package,
  Ruler,
  Settings,
  Star,
  UserCircle,
  Users,
  X,
} from "lucide-react";
import { PlatformMark } from "@/components/Logo";
import { signOut } from "@/app/admin/actions/auth";
import { cn } from "@/lib/utils";

interface Props {
  user: { name: string; email: string; role: string };
  company: { name: string; planName: string | null };
  newQuotes: number;
  siteUrl: string;
  children: React.ReactNode;
}

const GROUPS = [
  {
    title: "Geral",
    items: [
      { href: "/", label: "Dashboard", icon: Gauge },
      { href: "/orcamentos", label: "Orçamentos", icon: MessageSquareQuote, badge: true },
    ],
  },
  {
    title: "Catálogo",
    items: [
      { href: "/produtos", label: "Produtos", icon: Package },
      { href: "/categorias", label: "Categorias", icon: FolderTree },
      { href: "/tabelas-de-medidas", label: "Tabelas de medidas", icon: Ruler },
    ],
  },
  {
    title: "Conteúdo do site",
    items: [
      { href: "/banners", label: "Banners", icon: Images },
      { href: "/galeria", label: "Galeria de fotos", icon: Camera },
      { href: "/depoimentos", label: "Depoimentos", icon: Star },
      { href: "/faq", label: "Perguntas frequentes", icon: HelpCircle },
    ],
  },
  {
    title: "Sistema",
    items: [
      { href: "/configuracoes", label: "Configurações e plano", icon: Settings, adminOnly: true },
      { href: "/usuarios", label: "Usuários", icon: Users, adminOnly: true },
      { href: "/perfil", label: "Meu perfil", icon: UserCircle },
    ],
  },
];

export function AdminShell({ user, company, newQuotes, siteUrl, children }: Props) {
  const rawPath = usePathname();
  const basePath = rawPath === "/admin" || rawPath.startsWith("/admin/") ? "/admin" : "";
  const pathname = rawPath.replace(/^\/admin(?=\/|$)/, "") || "/";
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  const current = GROUPS.flatMap((g) => g.items).find((i) => isActive(i.href));

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-3 px-5">
        <PlatformMark className="h-9 w-9" />
        <div className="min-w-0 leading-tight">
          <p className="truncate font-display text-sm font-black text-white">{company.name}</p>
          <p className="truncate text-[11px] text-slate-400">{company.planName ? `Plano ${company.planName}` : "Painel administrativo"}</p>
        </div>
      </div>
      <nav className="scrollbar-dark flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {GROUPS.map((group) => {
          const items = group.items.filter((i) => !("adminOnly" in i && i.adminOnly) || user.role === "admin");
          if (!items.length) return null;
          return (
            <div key={group.title}>
              <p className="px-3 pb-2 text-[11px] font-bold tracking-wider text-slate-500 uppercase">{group.title}</p>
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href === "/" ? basePath || "/" : `${basePath}${item.href}`}
                        className={cn(
                          "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                          active ? "bg-brand-700 text-white shadow-lg shadow-brand-700/30" : "text-slate-300 hover:bg-white/5 hover:text-white",
                        )}
                      >
                        <Icon className="h-4.5 w-4.5" />
                        <span className="flex-1">{item.label}</span>
                        {"badge" in item && item.badge && newQuotes > 0 && (
                          <span className="rounded-full bg-sky-400 px-2 py-0.5 text-[11px] font-bold text-ink-950">{newQuotes}</span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-3">
        <a
          href={siteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/5 hover:text-white"
        >
          <ExternalLink className="h-4.5 w-4.5" /> Ver site público
        </a>
        <form action={signOut}>
          <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 hover:bg-red-500/10 hover:text-red-300">
            <LogOut className="h-4.5 w-4.5" /> Sair
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100/70">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-68 bg-ink-950 lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink-950/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-ink-950 shadow-2xl">
            <button onClick={() => setOpen(false)} className="absolute top-4 right-3 rounded-lg p-1.5 text-slate-400 hover:text-white" aria-label="Fechar menu">
              <X className="h-5 w-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="lg:pl-68">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-slate-200 bg-white/85 px-4 backdrop-blur-lg sm:px-6 lg:px-8">
          <button onClick={() => setOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Abrir menu">
            <Menu className="h-5 w-5" />
          </button>
          <p className="font-display text-base font-bold text-slate-900">{current?.label ?? "Painel"}</p>
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-900">{user.name}</p>
              <p className="text-xs text-slate-500 capitalize">{user.role === "admin" ? "Administrador" : "Editor"}</p>
            </div>
            <Link href={`${basePath}/perfil`} className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-700 font-bold text-white">
              {user.name.charAt(0).toUpperCase()}
            </Link>
          </div>
        </header>
        <main className="px-4 py-8 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
