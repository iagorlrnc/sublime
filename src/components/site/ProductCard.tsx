import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProductImage } from "@/components/ProductImage";
import type { Product } from "@/lib/types";
import { formatPrice } from "@/lib/utils";

export function ProductCard({ product }: { product: Product }) {
  const price = formatPrice(product.price);
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-2xl hover:shadow-brand-900/10 sm:rounded-3xl">
      <Link href={`/produtos/${product.slug}`} className="relative block">
        <ProductImage
          src={product.images[0]}
          alt={product.name}
          color={product.colors[0]?.hex}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 25vw"
          className="aspect-square transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div className="absolute top-2 left-2 flex flex-wrap gap-1.5 sm:top-3 sm:left-3">
          {product.featured && (
            <span className="rounded-full bg-brand-700 px-2 py-0.5 text-[10px] font-bold text-white shadow sm:px-2.5 sm:py-1 sm:text-[11px]">Destaque</span>
          )}
          {product.customization.slice(0, 1).map((c) => (
            <span key={c} className="hidden rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow backdrop-blur sm:inline">
              {c}
            </span>
          ))}
        </div>
      </Link>
      <div className="flex flex-1 flex-col p-3 sm:p-5">
        {product.category && (
          <p className="truncate text-[10px] font-semibold tracking-wide text-brand-700 uppercase sm:text-xs">{product.category.name}</p>
        )}
        <h3 className="mt-1 line-clamp-2 text-sm leading-snug font-bold text-slate-900 sm:text-lg">
          <Link href={`/produtos/${product.slug}`} className="hover:text-brand-700">
            {product.name}
          </Link>
        </h3>
        {product.short_description && (
          <p className="mt-2 hidden text-sm text-slate-500 sm:line-clamp-2">{product.short_description}</p>
        )}

        {product.colors.length > 0 && (
          <div className="mt-3 flex items-center gap-1 sm:mt-4 sm:gap-1.5">
            {product.colors.slice(0, 6).map((c, i) => (
              <span
                key={c.name}
                title={c.name}
                className={`h-4 w-4 rounded-full ring-1 ring-slate-300 ring-offset-1 sm:h-5 sm:w-5 ${i >= 4 ? "hidden sm:inline-block" : ""}`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
            {product.sizes.length > 0 && (
              <span className="ml-auto hidden text-xs font-medium text-slate-500 sm:inline">
                {product.sizes[0]} ao {product.sizes[product.sizes.length - 1]}
              </span>
            )}
          </div>
        )}

        <div className="mt-auto flex flex-col gap-2 pt-3 sm:flex-row sm:items-end sm:justify-between sm:gap-3 sm:pt-5">
          <div>
            {price ? (
              <>
                <p className="text-[10px] font-medium text-slate-500 uppercase sm:text-[11px]">{product.price_note ?? "a partir de"}</p>
                <p className="font-display text-base font-extrabold text-slate-900 sm:text-xl">{price}</p>
              </>
            ) : (
              <p className="text-xs font-bold text-slate-700 sm:text-sm">Preço sob consulta</p>
            )}
          </div>
          <Link href={`/produtos/${product.slug}`} className="btn btn-primary btn-sm w-full justify-center px-3 py-2 sm:w-auto sm:px-3.5">
            Detalhes <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
