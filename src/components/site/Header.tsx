"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X, Phone } from "lucide-react";
import { Logo } from "@/components/Logo";
import { WhatsAppIcon } from "@/components/icons";
import { QuoteCartButton } from "@/components/site/QuoteCartWidgets";
import { cn } from "@/lib/utils";

const BASE_NAV = [
  { href: "/", label: "Início" },
  { href: "/produtos", label: "Produtos" },
  { href: "/categorias", label: "Categorias" },
  { href: "/sobre", label: "Sobre" },
  { href: "/contato", label: "Contato" },
];

export function Header({
  whatsappUrl,
  phone,
  brand,
  showGallery = false,
}: {
  whatsappUrl: string;
  phone?: string | null;
  brand: { name: string; logoUrl?: string | null; subtitle?: string | null; tagline?: string | null };
  showGallery?: boolean;
}) {
  const NAV = showGallery
    ? [...BASE_NAV.slice(0, 3), { href: "/galeria", label: "Galeria" }, ...BASE_NAV.slice(3)]
    : BASE_NAV;
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full transition-all duration-300",
        scrolled ? "bg-white/90 shadow-sm backdrop-blur-lg" : "bg-white",
      )}
    >
      <div className="hidden bg-brand-950 text-brand-100 sm:block">
        <div className="container-page flex h-9 items-center justify-between text-xs">
          <p>{brand.tagline || brand.name}</p>
          {phone && (
            <p className="flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5" /> {phone}
            </p>
          )}
        </div>
      </div>
      <div className="container-page flex h-18 items-center justify-between gap-6 py-3">
        <Link href="/" aria-label={`${brand.name} - Início`} className="min-w-0">
          <Logo name={brand.name} logoUrl={brand.logoUrl} subtitle={brand.subtitle} />
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-lg px-4 py-2 text-sm font-semibold transition-colors",
                isActive(item.href) ? "text-brand-700" : "text-slate-600 hover:text-brand-700",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2">
          <QuoteCartButton />
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp hidden sm:inline-flex">
            <WhatsAppIcon className="h-4 w-4" />
            Solicitar orçamento
          </a>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
            aria-label="Abrir menu"
            aria-expanded={open}
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-slate-100 bg-white lg:hidden">
          <nav className="container-page flex flex-col py-3">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-3 py-3 text-base font-semibold",
                  isActive(item.href) ? "bg-brand-50 text-brand-700" : "text-slate-700",
                )}
              >
                {item.label}
              </Link>
            ))}
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp mt-3">
              <WhatsAppIcon className="h-4 w-4" />
              Solicitar orçamento
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
