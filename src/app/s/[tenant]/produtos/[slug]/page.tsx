import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Clock, Layers, Package, Palette, Shirt } from "lucide-react";
import { ProductGallery } from "@/components/site/ProductGallery";
import { ProductOptions } from "@/components/site/ProductOptions";
import { SizeGuide } from "@/components/site/SizeGuide";
import { QuoteForm } from "@/components/site/QuoteForm";
import { ProductCard } from "@/components/site/ProductCard";
import { ViewTracker } from "@/components/site/ViewTracker";
import { getCompanyBySlug, getProductBySlug, getRelatedProducts, getSettings } from "@/lib/data";
import { tenantUrl } from "@/lib/tenant";
import { formatPrice } from "@/lib/utils";
import { jsonLdString, productJsonLd } from "@/lib/seo";

export const revalidate = 60;

type Params = Promise<{ tenant: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tenant, slug } = await params;
  const company = await getCompanyBySlug(tenant);
  const product = company ? await getProductBySlug(company.id, slug) : null;
  if (!product) return { title: "Produto não encontrado" };
  return {
    title: product.name,
    description: product.short_description ?? undefined,
    openGraph: product.images[0] ? { images: [product.images[0]] } : undefined,
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { tenant, slug } = await params;
  const company = await getCompanyBySlug(tenant);
  if (!company) notFound();
  const product = await getProductBySlug(company.id, slug);
  if (!product) notFound();

  const [settings, related] = await Promise.all([getSettings(company.id), getRelatedProducts({ ...product, company_id: company.id })]);
  const price = formatPrice(product.price);

  const specs = [
    { icon: Shirt, label: "Tecido", value: product.fabric },
    { icon: Package, label: "Pedido mínimo", value: product.min_quantity ? `${product.min_quantity} ${product.min_quantity === 1 ? "peça" : "peças"}` : null },
    { icon: Clock, label: "Prazo de produção", value: product.production_time },
    { icon: Palette, label: "Personalização", value: product.customization.join(", ") || null },
  ].filter((s) => s.value);

  return (
    <>
      <ViewTracker companyId={company.id} slug={product.slug} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(productJsonLd(product, settings, tenantUrl(company.slug))) }} />
      <div className="border-b border-slate-100 bg-slate-50">
        <nav className="container-page flex flex-wrap items-center gap-1.5 py-4 text-sm text-slate-500">
          <Link href="/" className="hover:text-brand-700">Início</Link>/
          <Link href="/produtos" className="hover:text-brand-700">Produtos</Link>
          {product.category && (
            <>
              /<Link href={`/produtos?categoria=${product.category.slug}`} className="hover:text-brand-700">{product.category.name}</Link>
            </>
          )}
          /<span className="font-medium text-slate-800">{product.name}</span>
        </nav>
      </div>

      <section className="py-8 sm:py-12">
        <div className="container-page grid gap-8 sm:gap-12 lg:grid-cols-2 [&>*]:min-w-0">
          <ProductGallery images={product.images} name={product.name} color={product.colors[0]?.hex} />

          <div>
            {product.category && (
              <Link href={`/produtos?categoria=${product.category.slug}`} className="eyebrow hover:bg-brand-100">
                {product.category.name}
              </Link>
            )}
            <h1 className="mt-4 text-2xl font-black tracking-tight break-words sm:text-4xl">{product.name}</h1>
            {product.short_description && <p className="mt-3 text-lg text-slate-500">{product.short_description}</p>}

            <div className="mt-6 flex flex-wrap items-end gap-x-3 gap-y-1">
              {price ? (
                <>
                  <span className="pb-1 text-sm font-medium text-slate-500">{product.price_note ?? "a partir de"}</span>
                  <span className="font-display text-4xl font-black text-brand-700">{price}</span>
                  <span className="pb-1 text-sm text-slate-500">/ peça</span>
                </>
              ) : (
                <span className="font-display text-2xl font-black text-brand-700">Preço sob consulta</span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">Valor varia conforme quantidade, tecido e tipo de personalização.</p>

            <ProductOptions
              product={product}
              whatsapp={settings.whatsapp}
              storeName={settings.store_name}
              showMannequin={company.features.provador_3d !== false}
            />

            {specs.length > 0 && (
              <dl className="mt-8 grid gap-3 sm:grid-cols-2">
                {specs.map(({ icon: Icon, label, value }) => (
                  <div key={label} className="flex gap-3 rounded-2xl border border-slate-200 p-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <dt className="text-xs font-semibold text-slate-500 uppercase">{label}</dt>
                      <dd className="mt-0.5 text-sm font-semibold text-slate-800">{value}</dd>
                    </div>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      </section>

      {/* DESCRIÇÃO + TABELA DE MEDIDAS */}
      <section className="bg-slate-50 py-12 sm:py-16">
        <div className="container-page grid gap-10 lg:grid-cols-[1fr_1.3fr] [&>*]:min-w-0">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-extrabold">
              <Layers className="h-6 w-6 text-brand-700" /> Descrição do produto
            </h2>
            <div className="mt-5 space-y-4 leading-relaxed text-slate-600">
              {(product.description ?? product.short_description ?? "").split("\n").filter(Boolean).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            {product.tags.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {product.tags.map((t) => (
                  <span key={t} className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200">#{t}</span>
                ))}
              </div>
            )}
          </div>
          <div id="medidas" className="scroll-mt-28">
            <SizeGuide chart={product.size_chart} />
          </div>
        </div>
      </section>

      {/* ORÇAMENTO */}
      <section id="orcamento" className="scroll-mt-24 py-16">
        <div className="container-page grid gap-10 lg:grid-cols-[1fr_1.4fr] [&>*]:min-w-0">
          <div>
            <span className="eyebrow">Orçamento sem compromisso</span>
            <h2 className="section-title mt-4">Gostou deste produto?</h2>
            <p className="mt-4 text-lg text-slate-500">
              Preencha o formulário com a quantidade e os tamanhos desejados. Nossa equipe retorna rapidinho com o melhor preço para você.
            </p>
          </div>
          <div className="card p-6 sm:p-8">
            <QuoteForm productId={product.id} productName={product.name} sizes={product.sizes} source="site_produto" />
          </div>
        </div>
      </section>

      {related.length > 0 && (
        <section className="border-t border-slate-100 py-16">
          <div className="container-page">
            <h2 className="section-title">Você também pode gostar</h2>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
