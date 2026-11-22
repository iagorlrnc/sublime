"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImageOff, Search, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface GalleryItem {
  id: string;
  url: string;
  caption: string | null;
  category: string;
  categorySlug: string;
}

const normalize = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/**
 * Grade de fotos com busca, filtro por categorias numa barra lateral
 * e visualização ampliada (teclado: ← → Esc).
 */
export function GalleryGrid({
  items,
  categories,
  initialCategory,
}: {
  items: GalleryItem[];
  categories: { slug: string; name: string; count: number }[];
  initialCategory?: string;
}) {
  const [selected, setSelected] = useState<string[]>(() =>
    (initialCategory ?? "").split(",").filter((slug) => categories.some((c) => c.slug === slug)),
  );
  const [query, setQuery] = useState("");
  const [drawer, setDrawer] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  const visible = useMemo(() => {
    const q = normalize(query.trim());
    return items.filter(
      (i) =>
        (!selected.length || selected.includes(i.categorySlug)) &&
        (!q || normalize(`${i.caption ?? ""} ${i.category}`).includes(q)),
    );
  }, [items, selected, query]);

  const close = useCallback(() => setOpen(null), []);
  const step = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + visible.length) % visible.length)), [visible.length]);

  // Foto ampliada: teclado e rolagem da página
  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, close, step]);

  // Barra lateral de filtros: Esc fecha e trava a rolagem do fundo
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    drawerRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [drawer]);

  const applyCategories = (next: string[]) => {
    setSelected(next);
    const url = new URL(window.location.href);
    if (next.length) url.searchParams.set("categoria", next.join(","));
    else url.searchParams.delete("categoria");
    window.history.replaceState(null, "", url);
  };
  const toggle = (slug: string) =>
    applyCategories(selected.includes(slug) ? selected.filter((s) => s !== slug) : [...selected, slug]);
  const clearAll = () => {
    applyCategories([]);
    setQuery("");
  };

  const filtering = selected.length > 0 || query.trim().length > 0;
  const current = open !== null ? visible[open] : null;

  return (
    <>
      {/* Barra: busca + botão de filtros */}
      <div className="mx-auto mb-4 flex max-w-2xl gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar fotos"
            aria-label="Buscar fotos na galeria"
            className="input pl-10"
          />
        </div>
        {categories.length > 0 && (
          <button
            type="button"
            onClick={() => setDrawer(true)}
            className="btn btn-secondary relative shrink-0 px-3.5"
            aria-label={selected.length ? `Filtros (${selected.length} ativos)` : "Abrir filtros"}
            aria-expanded={drawer}
            aria-controls="galeria-filtros"
          >
            <SlidersHorizontal className="h-5 w-5" />
            <span className="hidden sm:inline">Filtros</span>
            {selected.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-700 px-1 text-[11px] font-bold text-white">
                {selected.length}
              </span>
            )}
          </button>
        )}
      </div>

      {/* Resumo discreto do que está filtrado */}
      <div className="mx-auto mb-8 flex max-w-2xl flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
        <span>
          {visible.length} de {items.length} {items.length === 1 ? "foto" : "fotos"}
          {selected.length > 0 && (
            <> · {categories.filter((c) => selected.includes(c.slug)).map((c) => c.name).join(", ")}</>
          )}
        </span>
        {filtering && (
          <button type="button" onClick={clearAll} className="font-semibold text-brand-700 hover:underline">
            Limpar
          </button>
        )}
      </div>

      {/* Barra lateral de filtros */}
      {drawer && (
        <div className="fixed inset-0 z-[65]" role="dialog" aria-modal="true" aria-labelledby="galeria-filtros-titulo">
          <div className="absolute inset-0 bg-ink-950/50 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <div
            id="galeria-filtros"
            ref={drawerRef}
            tabIndex={-1}
            className="absolute inset-y-0 right-0 flex w-80 max-w-[88vw] flex-col bg-white shadow-2xl outline-none"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 id="galeria-filtros-titulo" className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
                <SlidersHorizontal className="h-5 w-5 text-brand-700" /> Filtros
              </h2>
              <button type="button" onClick={() => setDrawer(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Fechar filtros">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5">
              <fieldset>
                <legend className="mb-3 text-xs font-bold tracking-wider text-slate-500 uppercase">Categorias</legend>
                <ul className="space-y-1">
                  {categories.map((c) => {
                    const checked = selected.includes(c.slug);
                    return (
                      <li key={c.slug}>
                        <label
                          className={cn(
                            "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition",
                            checked ? "bg-brand-50 text-brand-800" : "text-slate-700 hover:bg-slate-50",
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggle(c.slug)}
                            className="h-4 w-4 rounded border-slate-300 accent-brand-700"
                          />
                          <span className="flex-1 font-medium">{c.name}</span>
                          <span className="text-xs text-slate-400">{c.count}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
            </div>

            <div className="flex gap-2 border-t border-slate-100 p-4">
              <button type="button" onClick={() => applyCategories([])} disabled={!selected.length} className="btn btn-secondary flex-1">
                Limpar
              </button>
              <button type="button" onClick={() => setDrawer(false)} className="btn btn-primary flex-1">
                Ver {visible.length} {visible.length === 1 ? "foto" : "fotos"}
              </button>
            </div>
          </div>
        </div>
      )}

      {visible.length === 0 && (
        <div className="flex flex-col items-center py-12 text-center text-slate-500">
          <ImageOff className="h-10 w-10 text-slate-300" />
          <p className="mt-3 font-semibold text-slate-700">Nenhuma foto encontrada</p>
          <button type="button" onClick={clearAll} className="mt-2 text-sm font-semibold text-brand-700 hover:underline">
            Limpar busca e filtros
          </button>
        </div>
      )}

      <ul className="columns-2 gap-3 sm:columns-3 lg:columns-4 [&>li]:mb-3">
        {visible.map((item, i) => (
          <li key={item.id} className="break-inside-avoid">
            <button
              type="button"
              onClick={() => setOpen(i)}
              className="group relative block w-full overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200"
              aria-label={item.caption ? `Ampliar: ${item.caption}` : "Ampliar foto"}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- fotos enviadas pela empresa (qualquer origem) */}
              <img src={item.url} alt={item.caption ?? item.category} loading="lazy" className="w-full object-cover transition duration-300 group-hover:scale-105" />
              {item.caption && (
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-950/80 to-transparent p-3 text-left text-xs font-semibold text-white opacity-0 transition group-hover:opacity-100">
                  {item.caption}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>

      {current && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={current.caption ?? "Foto ampliada"}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-ink-950/95 p-4"
          onClick={close}
        >
          <button type="button" onClick={close} className="absolute top-4 right-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20" aria-label="Fechar">
            <X className="h-6 w-6" />
          </button>
          {visible.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  step(-1);
                }}
                className="absolute left-2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 sm:left-6"
                aria-label="Foto anterior"
              >
                <ChevronLeft className="h-7 w-7" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  step(1);
                }}
                className="absolute right-2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 sm:right-6"
                aria-label="Próxima foto"
              >
                <ChevronRight className="h-7 w-7" />
              </button>
            </>
          )}
          <figure className="max-h-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element -- fotos enviadas pela empresa (qualquer origem) */}
            <img src={current.url} alt={current.caption ?? current.category} className="max-h-[80vh] w-auto rounded-xl object-contain" />
            <figcaption className="mt-3 text-center text-sm text-slate-300">
              {current.caption && <span className="font-semibold text-white">{current.caption} · </span>}
              {current.category} · {open! + 1} de {visible.length}
            </figcaption>
          </figure>
        </div>
      )}
    </>
  );
}
