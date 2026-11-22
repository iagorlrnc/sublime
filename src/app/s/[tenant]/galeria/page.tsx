import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GalleryGrid } from "@/components/site/GalleryGrid";
import { getCompanyBySlug, getGallery, getSettings } from "@/lib/data";
import { whatsappLink } from "@/lib/utils";
import { WhatsAppIcon } from "@/components/icons";
import Link from "next/link";
import { Camera } from "lucide-react";

export const revalidate = 60;

type Params = Promise<{ tenant: string }>;
type SearchParams = Promise<{ categoria?: string }>;

export const metadata: Metadata = {
  title: "Galeria de fotos",
  description: "Veja fotos de uniformes e camisetas que já produzimos para empresas, equipes e eventos.",
};

export default async function GalleryPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { tenant } = await params;
  const { categoria } = await searchParams;
  const company = await getCompanyBySlug(tenant);
  // A galeria é um recurso do plano
  if (!company || company.features.galeria === false) notFound();

  const [gallery, settings] = await Promise.all([getGallery(company.id), getSettings(company.id)]);

  const items = gallery.flatMap((c) =>
    c.photos.map((p) => ({ id: p.id, url: p.image_url, caption: p.caption, category: c.name, categorySlug: c.slug })),
  );

  return (
    <>
      <section className="relative overflow-hidden bg-ink-950 py-12 text-white sm:py-16">
        <div className="bg-grid absolute inset-0 opacity-40" />
        <div className="container-page relative max-w-3xl">
          <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-bold tracking-wider text-brand-100 uppercase">Galeria</span>
          <h1 className="mt-4 text-4xl font-black text-white sm:text-5xl">Nossos trabalhos</h1>
          <p className="mt-4 text-lg text-slate-300">Fotos de peças que a {settings.store_name} já produziu e entregou.</p>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="container-page">
          {items.length > 0 ? (
            <GalleryGrid
              items={items}
              categories={gallery.map((c) => ({ slug: c.slug, name: c.name, count: c.photos.length }))}
              initialCategory={categoria}
            />
          ) : (
            <div className="mx-auto flex max-w-lg flex-col items-center rounded-3xl bg-slate-50 px-6 py-14 text-center ring-1 ring-slate-200">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                <Camera className="h-7 w-7" />
              </span>
              <h2 className="mt-5 text-xl font-extrabold text-slate-900">Fotos em breve</h2>
              <p className="mt-2 text-slate-500">
                Estamos separando as fotos dos nossos trabalhos. Enquanto isso, veja o catálogo ou peça seu orçamento.
              </p>
              <Link href="/produtos" className="btn btn-secondary mt-6">
                Ver produtos
              </Link>
            </div>
          )}
          <div className="mt-12 text-center">
            <a
              href={whatsappLink(settings.whatsapp, `Olá, ${settings.store_name}! Vi a galeria no site e quero um orçamento.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp btn-lg"
            >
              <WhatsAppIcon className="h-5 w-5" /> Quero um orçamento parecido
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
