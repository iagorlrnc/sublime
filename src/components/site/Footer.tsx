import Link from "next/link";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { Logo } from "@/components/Logo";
import { InstagramIcon, WhatsAppIcon } from "@/components/icons";
import { CookiePreferencesButton } from "@/components/site/Analytics";
import { PLATFORM_NAME, landingUrl } from "@/lib/tenant";
import type { Category, Settings } from "@/lib/types";
import { whatsappLink } from "@/lib/utils";

export function Footer({
  settings,
  categories,
  analyticsEnabled = false,
  showGallery = false,
}: {
  settings: Settings;
  categories: Category[];
  analyticsEnabled?: boolean;
  showGallery?: boolean;
}) {
  const year = new Date().getFullYear();
  return (
    <footer className="relative overflow-hidden bg-ink-950 text-slate-300">
      <div className="bg-grid absolute inset-0 opacity-40" aria-hidden="true" />
      <div className="container-page relative grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-5">
          <Logo light name={settings.store_name} logoUrl={settings.logo_url} subtitle={settings.city} />
          <p className="text-sm leading-relaxed text-slate-400">
            {settings.tagline} Camisetas personalizadas, uniformes esportivos, profissionais e camisetas para pesca.
          </p>
          <div className="flex gap-3">
            {settings.instagram && (
              <a
                href={`https://www.instagram.com/${settings.instagram}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 transition hover:bg-brand-700"
                aria-label="Instagram"
              >
                <InstagramIcon className="h-5 w-5" />
              </a>
            )}
            <a
              href={whatsappLink(settings.whatsapp)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 transition hover:bg-[#25D366]"
              aria-label="WhatsApp"
            >
              <WhatsAppIcon className="h-5 w-5" />
            </a>
          </div>
        </div>

        <div>
          <h3 className="mb-4 text-sm font-bold tracking-wider text-white uppercase">Categorias</h3>
          <ul className="space-y-2.5 text-sm">
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={`/produtos?categoria=${c.slug}`} className="transition hover:text-white">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="mb-4 text-sm font-bold tracking-wider text-white uppercase">Institucional</h3>
          <ul className="space-y-2.5 text-sm">
            <li><Link href="/produtos" className="transition hover:text-white">Catálogo de produtos</Link></li>
            <li><Link href="/sobre" className="transition hover:text-white">Sobre a {settings.store_name}</Link></li>
            <li><Link href="/contato" className="transition hover:text-white">Solicitar orçamento</Link></li>
            {showGallery && (
              <li><Link href="/galeria" className="transition hover:text-white">Galeria de fotos</Link></li>
            )}
            <li><Link href="/perguntas-frequentes" className="transition hover:text-white">Perguntas frequentes</Link></li>
            <li><Link href="/privacidade" className="transition hover:text-white">Política de privacidade</Link></li>
            <li><CookiePreferencesButton enabled={analyticsEnabled} className="transition hover:text-white" /></li>
          </ul>
        </div>

        <div>
          <h3 className="mb-4 text-sm font-bold tracking-wider text-white uppercase">Atendimento</h3>
          <ul className="space-y-3 text-sm">
            {settings.phone && (
              <li className="flex items-start gap-2.5"><Phone className="mt-0.5 h-4 w-4 text-brand-400" />{settings.phone}</li>
            )}
            {settings.email && (
              <li className="flex items-start gap-2.5"><Mail className="mt-0.5 h-4 w-4 text-brand-400" />{settings.email}</li>
            )}
            {(settings.address || settings.city) && (
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 text-brand-400" />
                {settings.address ?? settings.city}
              </li>
            )}
            {settings.opening_hours && (
              <li className="flex items-start gap-2.5"><Clock className="mt-0.5 h-4 w-4 text-brand-400" />{settings.opening_hours}</li>
            )}
          </ul>
        </div>
      </div>
      <div className="relative border-t border-white/10">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-6 text-xs text-slate-500 sm:flex-row">
          <p>© {year} {settings.store_name}. Todos os direitos reservados.</p>
          <p>
            Site criado com{" "}
            <a href={landingUrl("/")} target="_blank" rel="noopener" className="font-semibold text-slate-400 hover:text-white">
              {PLATFORM_NAME}
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
