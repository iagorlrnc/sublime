import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { Award, HeartHandshake, Rocket, Target } from "lucide-react";
import { getSettings } from "@/lib/data";
import { tenantFromParams, type TenantParams } from "@/lib/site";

export const metadata: Metadata = {
  title: "Sobre nós",
  description: "Conheça a nossa história e o nosso trabalho com uniformes.",
};

export const revalidate = 60;

export default async function SobrePage({ params }: { params: TenantParams }) {
  const company = await tenantFromParams(params);
  const settings = await getSettings(company.id);
  const paragraphs = (settings.about ?? "").split("\n").filter(Boolean);

  return (
    <>
      <section className="relative overflow-hidden bg-ink-950 py-14 sm:py-20 text-white">
        <div className="bg-grid absolute inset-0 opacity-40" />
        <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-brand-700 opacity-40 blur-3xl" />
        <div className="container-page relative max-w-3xl">
          <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-bold tracking-wider text-brand-100 uppercase">Sobre nós</span>
          <h1 className="mt-4 text-4xl font-black text-white sm:text-5xl">{settings.tagline}</h1>
          <p className="mt-4 text-lg text-slate-300">Vestimos empresas, equipes e pessoas com uniformes que transmitem identidade e orgulho.</p>
        </div>
      </section>

      <section className="py-20">
        <div className="container-page grid items-center gap-14 lg:grid-cols-2">
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl shadow-2xl">
            {settings.hero_image_url || settings.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- imagem enviada pela empresa (qualquer origem)
              <img src={(settings.hero_image_url || settings.logo_url)!} alt={settings.store_name} className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-brand-700 to-ink-950" />
            )}
          </div>
          <div>
            <span className="eyebrow">Nossa história</span>
            <h2 className="section-title mt-4">{settings.store_name}</h2>
            <div className="mt-6 space-y-4 text-lg leading-relaxed text-slate-600">
              {paragraphs.length ? paragraphs.map((p, i) => <p key={i}>{p}</p>) : <p>Em breve mais informações.</p>}
            </div>
            <Link href="/produtos" className="btn btn-primary mt-8">Conheça nossos produtos</Link>
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-14 sm:py-20">
        <div className="container-page grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Target, title: "Missão", text: "Entregar uniformes de alta qualidade que fortaleçam a identidade dos nossos clientes." },
            { icon: Rocket, title: "Visão", text: "Ser a principal referência em uniformes personalizados do Tocantins." },
            { icon: Award, title: "Qualidade", text: "Malhas selecionadas, acabamento impecável e controle em cada etapa." },
            { icon: HeartHandshake, title: "Atendimento", text: "Proximidade, agilidade e transparência do orçamento à entrega." },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="card p-7">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-700 text-white shadow-lg shadow-brand-700/30">
                <Icon className="h-6 w-6" />
              </span>
              <h3 className="mt-5 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-sm text-slate-500">{text}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
