"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { MAX_QUOTE_ITEMS, SIZE_TO_DEFINE, itemQuantity } from "@/lib/quote";
import type { Product, QuoteSizeQty } from "@/lib/types";

const STORAGE_KEY = "quote-cart:v1";

/** Item do carrinho de orçamento (guarda um retrato do produto para exibir sem buscar no servidor). */
export interface QuoteCartLine {
  key: string;
  product_slug: string;
  product_name: string;
  image: string | null;
  color: string | null;
  color_hex: string | null;
  price: number | null;
  available_sizes: string[];
  min_quantity: number | null;
  sizes: QuoteSizeQty[];
}

export interface AddToQuoteInput {
  product: Pick<Product, "slug" | "name" | "images" | "price" | "sizes" | "min_quantity" | "colors">;
  color: string | null;
  size: string | null;
  quantity: number;
}

interface QuoteCartContextValue {
  lines: QuoteCartLine[];
  ready: boolean;
  count: number;
  pieces: number;
  add: (input: AddToQuoteInput) => void;
  setSizeQty: (key: string, size: string, quantity: number) => void;
  removeSize: (key: string, size: string) => void;
  remove: (key: string) => void;
  clear: () => void;
  /** Último item adicionado (para o aviso "adicionado ao orçamento"). */
  lastAdded: { line: QuoteCartLine; at: number } | null;
  dismissLastAdded: () => void;
}

const QuoteCartContext = createContext<QuoteCartContextValue | null>(null);

const lineKey = (slug: string, color: string | null) => `${slug}::${color ?? ""}`;

function sortSizes(sizes: QuoteSizeQty[], order: string[]) {
  const full = [...order, SIZE_TO_DEFINE];
  return [...sizes].sort((a, b) => full.indexOf(a.size) - full.indexOf(b.size));
}

function readStorage(): QuoteCartLine[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((l) => l && typeof l.product_slug === "string" && Array.isArray(l.sizes))
      .map((l) => ({
        ...l,
        sizes: (l.sizes as QuoteSizeQty[]).filter((s) => s && typeof s.size === "string" && Number(s.quantity) > 0),
      }))
      .filter((l) => l.sizes.length > 0)
      .slice(0, MAX_QUOTE_ITEMS);
  } catch {
    return [];
  }
}

export function QuoteCartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<QuoteCartLine[]>([]);
  const [ready, setReady] = useState(false);
  const [lastAdded, setLastAdded] = useState<QuoteCartContextValue["lastAdded"]>(null);
  const skipWrite = useRef(true);
  const linesRef = useRef<QuoteCartLine[]>([]);
  useEffect(() => {
    linesRef.current = lines;
  }, [lines]);

  useEffect(() => {
    setLines(readStorage());
    setReady(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        skipWrite.current = true;
        setLines(readStorage());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (skipWrite.current) {
      skipWrite.current = false;
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // armazenamento indisponível (aba anônima, cota): o carrinho segue só em memória
    }
  }, [lines, ready]);

  const add = useCallback((input: AddToQuoteInput) => {
    const { product } = input;
    const color = input.color || null;
    const size = input.size && product.sizes.includes(input.size) ? input.size : SIZE_TO_DEFINE;
    const quantity = Math.max(1, Math.round(input.quantity) || 1);
    const key = lineKey(product.slug, color);
    const prev = linesRef.current;
    const existing = prev.find((l) => l.key === key);
    let added: QuoteCartLine;
    let next: QuoteCartLine[];

    if (existing) {
      const has = existing.sizes.some((s) => s.size === size);
      const sizes = has
        ? existing.sizes.map((s) => (s.size === size ? { ...s, quantity: s.quantity + quantity } : s))
        : sortSizes([...existing.sizes, { size, quantity }], existing.available_sizes);
      added = { ...existing, sizes };
      next = prev.map((l) => (l.key === key ? added : l));
    } else {
      if (prev.length >= MAX_QUOTE_ITEMS) return;
      added = {
        key,
        product_slug: product.slug,
        product_name: product.name,
        image: product.images[0] ?? null,
        color,
        color_hex: product.colors.find((c) => c.name === color)?.hex ?? null,
        price: product.price,
        available_sizes: product.sizes,
        min_quantity: product.min_quantity,
        sizes: [{ size, quantity }],
      };
      next = [...prev, added];
    }
    linesRef.current = next;
    setLines(next);
    setLastAdded({ line: added, at: Date.now() });
  }, []);

  const setSizeQty = useCallback((key: string, size: string, quantity: number) => {
    const qty = Math.max(0, Math.min(100000, Math.round(quantity) || 0));
    setLines((prev) =>
      prev.map((l) => {
        if (l.key !== key) return l;
        const has = l.sizes.some((s) => s.size === size);
        const sizes = has
          ? l.sizes.map((s) => (s.size === size ? { ...s, quantity: qty } : s))
          : sortSizes([...l.sizes, { size, quantity: Math.max(1, qty) }], l.available_sizes);
        return { ...l, sizes };
      }),
    );
  }, []);

  const removeSize = useCallback((key: string, size: string) => {
    setLines((prev) =>
      prev
        .map((l) => (l.key === key ? { ...l, sizes: l.sizes.filter((s) => s.size !== size) } : l))
        .filter((l) => l.sizes.length > 0),
    );
  }, []);

  const remove = useCallback((key: string) => setLines((prev) => prev.filter((l) => l.key !== key)), []);
  const clear = useCallback(() => setLines([]), []);
  const dismissLastAdded = useCallback(() => setLastAdded(null), []);

  const value = useMemo<QuoteCartContextValue>(
    () => ({
      lines,
      ready,
      count: lines.length,
      pieces: lines.reduce((sum, l) => sum + itemQuantity(l.sizes), 0),
      add,
      setSizeQty,
      removeSize,
      remove,
      clear,
      lastAdded,
      dismissLastAdded,
    }),
    [lines, ready, add, setSizeQty, removeSize, remove, clear, lastAdded, dismissLastAdded],
  );

  return <QuoteCartContext.Provider value={value}>{children}</QuoteCartContext.Provider>;
}

export function useQuoteCart() {
  const ctx = useContext(QuoteCartContext);
  if (!ctx) throw new Error("useQuoteCart precisa estar dentro de <QuoteCartProvider>.");
  return ctx;
}
