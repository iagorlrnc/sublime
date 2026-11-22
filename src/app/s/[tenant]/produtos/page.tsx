import Link from "next/link";
import type { Metadata } from "next";
import { PackageSearch } from "lucide-react";
import { ProductCard } from "@/components/site/ProductCard";
import { CatalogToolbar } from "@/components/site/CatalogToolbar";
import { getCategories, getProducts } from "@/lib/data";
import { cn } from "@/lib/utils";
import { tenantFromParams, type TenantParams } from "@/lib/site";

export const metadata: Metadata = {
  title: "Catálogo de produtos",
  description: "Camisetas personalizadas, uniformes esportivos, profissionais e camisas de pesca. Veja tamanhos, cores e detalhes.",
};

type SearchParams = Promise<{ categoria?: string; busca?: string; ordem?: string }>;

export default async function ProdutosPage({ params, searchParams }: { params: TenantParams; searchParams: SearchParams }) {
  const company = await tenantFromParams(params);
  const { categoria, busca, ordem } = await searchParams;
  const [categories, products] = await Promise.all([
    getCategories(company.id),
    getProducts(company.id, { category: categoria, search: busca, sort: ordem }),
  ]);
  const current = categories.find((c) => c.slug === categoria);

  const chipHref = (slug?: string) => {
    const params = new URLSearchParams();
    if (slug) params.set("categoria", slug);
    if (busca) params.set("busca", busca);
    if (ordem) params.set("ordem", ordem);
    const qs = params.toString();
    return `/produtos${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      <section className="relative overflow-hidden bg-ink-950 py-16 text-white">
        <div className="bg-grid absolute inset-0 opacity-40" />
        <div className="absolute -top-24 -right-24 h-80 w-80 rounded-full bg-brand-700 opacity-40 blur-3xl" />
        <div className="container-page relative">
          <nav className="text-sm text-slate-400">
            <Link href="/" className="hover:text-white">Início</Link> <span className="mx-1.5">/</span>
            <span className="text-white">Produtos</span>
          </nav>
          <h1 className="mt-4 text-4xl font-black text-white sm:text-5xl">{current ? current.name : "Catálogo de produtos"}</h1>
          <p className="mt-3 max-w-2xl text-lg text-slate-300">
            {current?.description ?? "Escolha o modelo ideal e clique em detalhes para ver cores, tecidos e a tabela de medidas."}
          </p>
        </div>
      </section>

      <section className="py-12">
        <div className="container-page">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0">
              <Link
                href={chipHref()}
                className={cn(
                  "shrink-0 rounded-full px-4 py-2 text-sm font-semibold ring-1 transition",
                  !categoria ? "bg-brand-700 text-white ring-brand-700" : "bg-white text-slate-600 ring-slate-200 hover:ring-brand-300",
                )}
              >
                Todos
              </Link>
              {categories.map((c) => (
                <Link
                  key={c.id}
                  href={chipHref(c.slug)}
                  className={cn(
                    "shrink-0 rounded-full px-4 py-2 text-sm font-semibold ring-1 transition",
                    categoria === c.slug ? "bg-brand-700 text-white ring-brand-700" : "bg-white text-slate-600 ring-slate-200 hover:ring-brand-300",
                  )}
                >
                  {c.name}
                </Link>
              ))}
            </div>
            <CatalogToolbar search={busca ?? ""} sort={ordem ?? ""} />
          </div>

          <p className="mt-8 text-sm text-slate-500">
            {products.length} {products.length === 1 ? "produto encontrado" : "produtos encontrados"}
            {busca && <> para “<strong className="text-slate-800">{busca}</strong>”</>}
          </p>

          {products.length > 0 ? (
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          ) : (
            <div className="mt-6 flex flex-col items-center rounded-3xl border-2 border-dashed border-slate-200 py-20 text-center">
              <PackageSearch className="h-12 w-12 text-slate-300" />
              <p className="mt-4 text-lg font-bold text-slate-700">Nenhum produto encontrado</p>
              <p className="mt-1 text-sm text-slate-500">Tente outra busca ou categoria.</p>
              <Link href="/produtos" className="btn btn-secondary mt-6">Limpar filtros</Link>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
