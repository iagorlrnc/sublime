import Link from "next/link";
import type { Metadata } from "next";
import { ChevronDown } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons";
import { getFaqs, getSettings } from "@/lib/data";
import { whatsappLink } from "@/lib/utils";
import { tenantFromParams, type TenantParams } from "@/lib/site";

export const metadata: Metadata = {
  title: "Perguntas frequentes",
  description: "Tire suas dúvidas sobre pedidos, prazos, tamanhos e personalização de uniformes.",
};

export const revalidate = 60;

export default async function PerguntasFrequentesPage({ params }: { params: TenantParams }) {
  const company = await tenantFromParams(params);
  const [settings, faqs] = await Promise.all([getSettings(company.id), getFaqs(company.id)]);
  const wa = whatsappLink(settings.whatsapp, `Olá, ${settings.store_name}! Tenho uma dúvida.`);

  return (
    <>
      <section className="relative overflow-hidden bg-ink-950 py-16 text-white">
        <div className="bg-grid absolute inset-0 opacity-40" />
        <div className="absolute -top-24 -right-24 h-80 w-80 rounded-full bg-brand-700 opacity-40 blur-3xl" />
        <div className="container-page relative">
          <nav className="text-sm text-slate-400">
            <Link href="/" className="hover:text-white">Início</Link> <span className="mx-1.5">/</span>
            <span className="text-white">Perguntas frequentes</span>
          </nav>
          <h1 className="mt-4 text-4xl font-black text-white sm:text-5xl">Perguntas frequentes</h1>
          <p className="mt-3 max-w-2xl text-lg text-slate-300">Respostas rápidas sobre pedidos, prazos, tamanhos e personalização.</p>
        </div>
      </section>

      <section className="py-16">
        <div className="container-page grid gap-12 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <h2 className="section-title">Não encontrou sua dúvida?</h2>
            <p className="mt-4 text-slate-500">Fale com a nossa equipe pelo WhatsApp que respondemos rapidinho.</p>
            <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp mt-6">
              <WhatsAppIcon className="h-4 w-4" /> Chamar no WhatsApp
            </a>
          </div>
          <div className="space-y-3">
            {faqs.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
                Nenhuma pergunta cadastrada ainda.
              </p>
            ) : (
              faqs.map((f) => (
                <details key={f.id} className="group rounded-2xl border border-slate-200 bg-white p-5 open:shadow-md">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-slate-900">
                    {f.question}
                    <ChevronDown className="h-5 w-5 shrink-0 text-brand-700 transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 leading-relaxed text-slate-600">{f.answer}</p>
                </details>
              ))
            )}
          </div>
        </div>
      </section>
    </>
  );
}
