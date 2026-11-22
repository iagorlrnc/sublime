import type { Metadata } from "next";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { QuoteForm } from "@/components/site/QuoteForm";
import { InstagramIcon, WhatsAppIcon } from "@/components/icons";
import { getSettings } from "@/lib/data";
import { whatsappLink } from "@/lib/utils";
import { tenantFromParams, type TenantParams } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contato e orçamento",
  description: "Solicite um orçamento de camisetas personalizadas e uniformes.",
};

export const revalidate = 60;

export default async function ContatoPage({ params }: { params: TenantParams }) {
  const company = await tenantFromParams(params);
  const s = await getSettings(company.id);
  const items = [
    { icon: WhatsAppIcon, label: "WhatsApp", value: s.phone ?? s.whatsapp, href: whatsappLink(s.whatsapp) },
    { icon: Phone, label: "Telefone", value: s.phone, href: s.phone ? `tel:${s.phone.replace(/\D/g, "")}` : undefined },
    { icon: Mail, label: "E-mail", value: s.email, href: s.email ? `mailto:${s.email}` : undefined },
    { icon: InstagramIcon, label: "Instagram", value: s.instagram ? `@${s.instagram}` : null, href: s.instagram ? `https://www.instagram.com/${s.instagram}/` : undefined },
    { icon: MapPin, label: "Endereço", value: s.address ?? s.city, href: s.maps_url ?? undefined },
    { icon: Clock, label: "Horário", value: s.opening_hours, href: undefined },
  ].filter((i) => i.value);

  return (
    <>
      <section className="relative overflow-hidden bg-ink-950 py-16 text-white">
        <div className="bg-grid absolute inset-0 opacity-40" />
        <div className="container-page relative">
          <h1 className="text-4xl font-black text-white sm:text-5xl">Fale com a gente</h1>
          <p className="mt-3 max-w-2xl text-lg text-slate-300">Solicite seu orçamento sem compromisso. Respondemos rapidinho!</p>
        </div>
      </section>

      <section className="py-10 sm:py-16">
        <div className="container-page grid gap-10 lg:grid-cols-[1fr_1.5fr] [&>*]:min-w-0">
          <div className="space-y-4">
            {items.map(({ icon: Icon, label, value, href }) => {
              const content = (
                <>
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 transition group-hover:bg-brand-700 group-hover:text-white">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-slate-500 uppercase">{label}</span>
                    <span className="block font-semibold break-words text-slate-900">{value}</span>
                  </span>
                </>
              );
              return href ? (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="group card flex items-center gap-3 p-4 sm:gap-4 sm:p-5 transition hover:border-brand-200 hover:shadow-md">
                  {content}
                </a>
              ) : (
                <div key={label} className="group card flex items-center gap-3 p-4 sm:gap-4 sm:p-5">{content}</div>
              );
            })}
          </div>
          <div className="card p-6 sm:p-8">
            <h2 className="text-2xl font-extrabold">Pedido de orçamento</h2>
            <p className="mt-1 mb-6 text-sm text-slate-500">Preencha os dados abaixo e retornaremos pelo WhatsApp.</p>
            <QuoteForm source="site_contato" />
          </div>
        </div>
      </section>
    </>
  );
}
