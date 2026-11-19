"use client";

import { useState } from "react";
import { ProductImage } from "@/components/ProductImage";
import { cn } from "@/lib/utils";

export function ProductGallery({ images, name, color }: { images: string[]; name: string; color?: string }) {
  const [active, setActive] = useState(0);
  const list = images.length ? images : [null];

  return (
    <div className="lg:sticky lg:top-28 lg:self-start">
      <div className="overflow-hidden rounded-3xl border border-slate-200">
        <ProductImage src={list[active]} alt={name} color={color} className="aspect-square" priority sizes="(max-width: 1024px) 100vw, 50vw" />
      </div>
      {list.length > 1 && (
        <div className="mt-4 grid grid-cols-5 gap-3">
          {list.map((src, i) => (
            <button
              key={`${src}-${i}`}
              type="button"
              onClick={() => setActive(i)}
              className={cn(
                "overflow-hidden rounded-xl ring-2 transition",
                i === active ? "ring-brand-700" : "ring-transparent opacity-70 hover:opacity-100",
              )}
              aria-label={`Imagem ${i + 1}`}
            >
              <ProductImage src={src} alt={`${name} ${i + 1}`} color={color} className="aspect-square" sizes="120px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
