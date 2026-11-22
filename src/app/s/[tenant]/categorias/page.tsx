import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, LayoutGrid } from "lucide-react";
import { ProductImage } from "@/components/ProductImage";
import { getCategories, getProducts } from "@/lib/data";
import { tenantFromParams, type TenantParams } from "@/lib/site";

export const metadata: Metadata = {
  title: "Categorias",
  description: "Conheça as nossas linhas: camisetas personalizadas, uniformes esportivos, profissionais e muito mais.",
};

export const revalidate = 60;

const CATEGORY_COLORS = ["#1D1FD8", "#0EA5E9", "#CA8A04", "#1E293B", "#16A34A", "#DC2626"];

export default async function CategoriasPage({ params }: { params: TenantParams }) {
  const company = await tenantFromParams(params);
  const [categories, products] = await Promise.all([getCategories(company.id), getProducts(company.id)]);
  const countBySlug = new Map<string, number>();
  for (const p of products) {
    const slug = p.category?.slug;
    if (slug) countBySlug.set(slug, (countBySlug.get(slug) ?? 0) + 1);
  }

  return (
    <>
      <section className="relative overflow-hidden bg-ink-950 py-16 text-white">
        <div className="bg-grid absolute inset-0 opacity-40" />
        <div className="absolute -top-24 -right-24 h-80 w-80 rounded-full bg-brand-700 opacity-40 blur-3xl" />
        <div className="container-page relative">
          <nav className="text-sm text-slate-400">
            <Link href="/" className="hover:text-white">Início</Link> <span className="mx-1.5">/</span>
            <span className="text-white">Categorias</span>
          </nav>
          <h1 className="mt-4 text-4xl font-black text-white sm:text-5xl">Nossas linhas</h1>
          <p className="mt-3 max-w-2xl text-lg text-slate-300">
            Do time de futebol ao torneio de pesca, da sua empresa ao evento da família — escolha uma categoria para ver os produtos.
          </p>
        </div>
      </section>

      <section className="py-16">
        <div className="container-page">
          {categories.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-slate-300 py-20 text-center">
              <LayoutGrid className="h-10 w-10 text-slate-300" />
              <p className="font-semibold text-slate-600">Nenhuma categoria cadastrada ainda.</p>
              <Link href="/produtos" className="btn btn-primary mt-2">
                Ver todos os produtos
              </Link>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((c, i) => {
                const count = countBySlug.get(c.slug) ?? 0;
                return (
                  <Link
                    key={c.id}
                    href={`/produtos?categoria=${c.slug}`}
                    className="group relative flex aspect-[4/3] flex-col justify-end overflow-hidden rounded-3xl bg-ink-900 p-6"
                  >
                    <ProductImage
                      src={c.image_url}
                      alt={c.name}
                      color={CATEGORY_COLORS[i % CATEGORY_COLORS.length]}
                      className="!absolute inset-0 transition-transform duration-700 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/50 to-transparent" />
                    <div className="relative">
                      <span className="inline-flex rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-bold text-white backdrop-blur">
                        {count} {count === 1 ? "produto" : "produtos"}
                      </span>
                      <h2 className="mt-3 text-2xl font-extrabold text-white">{c.name}</h2>
                      {c.description && <p className="mt-2 line-clamp-2 text-sm text-slate-300">{c.description}</p>}
                      <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-sky-300">
                        Ver produtos <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          <div className="mt-12 text-center">
            <Link href="/produtos" className="btn btn-secondary btn-lg">
              Ver catálogo completo <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
