import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProductImage } from "@/components/ProductImage";
import type { Product } from "@/lib/types";
import { formatPrice } from "@/lib/utils";

export function ProductCard({ product }: { product: Product }) {
  const price = formatPrice(product.price);
  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-2xl hover:shadow-brand-900/10">
      <Link href={`/produtos/${product.slug}`} className="relative block">
        <ProductImage
          src={product.images[0]}
          alt={product.name}
          color={product.colors[0]?.hex}
          className="aspect-square transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {product.featured && (
            <span className="rounded-full bg-brand-700 px-2.5 py-1 text-[11px] font-bold text-white shadow">Destaque</span>
          )}
          {product.customization.slice(0, 1).map((c) => (
            <span key={c} className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow backdrop-blur">
              {c}
            </span>
          ))}
        </div>
      </Link>
      <div className="flex flex-1 flex-col p-5">
        {product.category && (
          <p className="text-xs font-semibold tracking-wide text-brand-700 uppercase">{product.category.name}</p>
        )}
        <h3 className="mt-1 text-lg leading-snug font-bold text-slate-900">
          <Link href={`/produtos/${product.slug}`} className="hover:text-brand-700">
            {product.name}
          </Link>
        </h3>
        {product.short_description && (
          <p className="mt-2 line-clamp-2 text-sm text-slate-500">{product.short_description}</p>
        )}

        {product.colors.length > 0 && (
          <div className="mt-4 flex items-center gap-1.5">
            {product.colors.slice(0, 6).map((c) => (
              <span
                key={c.name}
                title={c.name}
                className="h-5 w-5 rounded-full ring-1 ring-slate-300 ring-offset-1"
                style={{ backgroundColor: c.hex }}
              />
            ))}
            {product.sizes.length > 0 && (
              <span className="ml-auto text-xs font-medium text-slate-500">
                {product.sizes[0]} ao {product.sizes[product.sizes.length - 1]}
              </span>
            )}
          </div>
        )}

        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <div>
            {price ? (
              <>
                <p className="text-[11px] font-medium text-slate-500 uppercase">{product.price_note ?? "a partir de"}</p>
                <p className="font-display text-xl font-extrabold text-slate-900">{price}</p>
              </>
            ) : (
              <p className="text-sm font-bold text-slate-700">Preço sob consulta</p>
            )}
          </div>
          <Link href={`/produtos/${product.slug}`} className="btn btn-primary btn-sm px-3.5 py-2">
            Detalhes <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
