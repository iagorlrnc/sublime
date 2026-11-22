"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { Banner } from "@/lib/types";
import { cn } from "@/lib/utils";
import heroFallback from "../../../public/images/hero.png";

export function HeroCarousel({ banners }: { banners: Banner[] }) {
  const [index, setIndex] = useState(0);
  const count = banners.length;

  const go = useCallback((dir: number) => setIndex((i) => (i + dir + count) % count), [count]);

  useEffect(() => {
    if (count < 2) return;
    const id = setInterval(() => go(1), 6000);
    return () => clearInterval(id);
  }, [count, go]);

  return (
    <section className="relative min-h-[480px] sm:min-h-[560px] overflow-hidden bg-ink-950 lg:min-h-[640px]">
      {banners.map((b, i) => (
        <div
          key={b.id}
          className={cn(
            "absolute inset-0 transition-opacity duration-1000",
            i === index ? "opacity-100" : "pointer-events-none opacity-0",
          )}
          aria-hidden={i !== index}
        >
          <Image
            src={b.image_url || heroFallback}
            alt={b.title}
            fill
            priority={i === 0}
            sizes="100vw"
            className="object-cover object-right"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-ink-950/70 via-ink-950/30 to-transparent" />
          <div className="container-page relative flex min-h-[480px] sm:min-h-[560px] items-center py-20 lg:min-h-[640px]">
            <div className="max-w-2xl">
              <h1 className="text-4xl leading-[1.05] font-black tracking-tight text-white sm:text-5xl lg:text-6xl">{b.title}</h1>
              {b.subtitle && <p className="mt-6 max-w-xl text-lg text-slate-300">{b.subtitle}</p>}
              {b.button_label && b.button_link && (
                <Link href={b.button_link} className="btn btn-lg mt-9 bg-white text-brand-700 shadow-lg hover:bg-brand-100">
                  {b.button_label} <ArrowRight className="h-5 w-5" />
                </Link>
              )}
            </div>
          </div>
        </div>
      ))}

      {count > 1 && (
        <>
          <button onClick={() => go(-1)} className="absolute top-1/2 left-4 z-10 hidden -translate-y-1/2 rounded-full bg-white/10 p-3 text-white backdrop-blur hover:bg-white/20 md:block" aria-label="Anterior">
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button onClick={() => go(1)} className="absolute top-1/2 right-4 z-10 hidden -translate-y-1/2 rounded-full bg-white/10 p-3 text-white backdrop-blur hover:bg-white/20 md:block" aria-label="Próximo">
            <ChevronRight className="h-6 w-6" />
          </button>
          <div className="absolute bottom-16 left-1/2 z-10 flex -translate-x-1/2 gap-2">
            {banners.map((b, i) => (
              <button
                key={b.id}
                onClick={() => setIndex(i)}
                className={cn("h-2 rounded-full transition-all", i === index ? "w-8 bg-white" : "w-2 bg-white/40")}
                aria-label={`Banner ${i + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
