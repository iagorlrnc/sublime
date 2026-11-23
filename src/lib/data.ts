import { cache } from "react";
import { createPublicClient, isSupabaseConfigured } from "./supabase/server";
import {
  DEMO_BANNERS,
  DEMO_CATEGORIES,
  DEMO_FAQS,
  DEMO_GALLERY_CATEGORIES,
  DEMO_GALLERY_PHOTOS,
  DEMO_PRODUCTS,
  DEMO_QUOTES,
  DEMO_SETTINGS,
  DEMO_TESTIMONIALS,
} from "./demo-data";
import type { Banner, Category, Faq, GalleryCategory, GalleryPhoto, Product, QuoteRequest, Settings, Testimonial } from "./types";

/**
 * Camada de dados do site público.
 * Usa o Supabase quando configurado e com schema criado; caso contrário, retorna dados de demonstração.
 */

const PRODUCT_SELECT = "*, category:categories(id, name, slug)";

function isSchemaMissingError(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return (
    error.code === "PGRST205" ||
    error.code === "42P01" ||
    Boolean(error.message?.includes("schema cache")) ||
    Boolean(error.message?.includes("fetch failed"))
  );
}

function normalizeProduct(p: Record<string, unknown>): Product {
  const product = p as unknown as Product;
  return {
    ...product,
    price: product.price === null || product.price === undefined ? null : Number(product.price),
    colors: Array.isArray(product.colors) ? product.colors : [],
    sizes: product.sizes ?? [],
    images: product.images ?? [],
    customization: product.customization ?? [],
    tags: product.tags ?? [],
    size_chart: product.size_chart ?? { columns: [], rows: [] },
  };
}

export const getSettings = cache(async (): Promise<Settings> => {
  if (!isSupabaseConfigured()) return DEMO_SETTINGS;
  try {
    const { data, error } = await createPublicClient().from("settings").select("*").eq("id", 1).maybeSingle();
    if (isSchemaMissingError(error)) return DEMO_SETTINGS;
    return (data as Settings) ?? DEMO_SETTINGS;
  } catch {
    return DEMO_SETTINGS;
  }
});

export const getCategories = cache(async (): Promise<Category[]> => {
  if (!isSupabaseConfigured()) return DEMO_CATEGORIES;
  try {
    const { data, error } = await createPublicClient()
      .from("categories")
      .select("*")
      .eq("active", true)
      .order("sort_order")
      .order("name");
    if (isSchemaMissingError(error)) return DEMO_CATEGORIES;
    return (data as Category[]) ?? [];
  } catch {
    return DEMO_CATEGORIES;
  }
});

export interface ProductFilters {
  category?: string;
  search?: string;
  sort?: string;
}

function filterDemoProducts(filters: ProductFilters) {
  let list = DEMO_PRODUCTS.filter((p) => p.active);
  if (filters.category) list = list.filter((p) => p.category?.slug === filters.category);
  if (filters.search) {
    const q = filters.search.toLowerCase();
    list = list.filter(
      (p) => p.name.toLowerCase().includes(q) || (p.short_description ?? "").toLowerCase().includes(q),
    );
  }
  return sortProducts(list, filters.sort);
}

export async function getProducts(filters: ProductFilters = {}): Promise<Product[]> {
  if (!isSupabaseConfigured()) return filterDemoProducts(filters);

  try {
    const supabase = createPublicClient();
    let query = supabase.from("products").select(PRODUCT_SELECT).eq("active", true);

    if (filters.category) {
      const { data: cat, error: catErr } = await supabase.from("categories").select("id").eq("slug", filters.category).maybeSingle();
      if (isSchemaMissingError(catErr)) return filterDemoProducts(filters);
      if (!cat) return [];
      query = query.eq("category_id", cat.id);
    }
    if (filters.search) {
      const q = filters.search.replace(/[%,()]/g, " ");
      query = query.or(`name.ilike.%${q}%,short_description.ilike.%${q}%`);
    }

    const { data, error } = await query.order("sort_order").order("created_at", { ascending: false });
    if (isSchemaMissingError(error)) return filterDemoProducts(filters);
    return sortProducts((data ?? []).map(normalizeProduct), filters.sort);
  } catch {
    return filterDemoProducts(filters);
  }
}

function sortProducts(list: Product[], sort?: string) {
  const copy = [...list];
  switch (sort) {
    case "nome":
      return copy.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    case "menor-preco":
      return copy.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    case "maior-preco":
      return copy.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    case "populares":
      return copy.sort((a, b) => b.views - a.views);
    default:
      return copy.sort((a, b) => a.sort_order - b.sort_order);
  }
}

export async function getFeaturedProducts(limit = 8): Promise<Product[]> {
  if (!isSupabaseConfigured()) return DEMO_PRODUCTS.filter((p) => p.featured).slice(0, limit);
  try {
    const { data, error } = await createPublicClient()
      .from("products")
      .select(PRODUCT_SELECT)
      .eq("active", true)
      .eq("featured", true)
      .order("sort_order")
      .limit(limit);
    if (isSchemaMissingError(error)) return DEMO_PRODUCTS.filter((p) => p.featured).slice(0, limit);
    return (data ?? []).map(normalizeProduct);
  } catch {
    return DEMO_PRODUCTS.filter((p) => p.featured).slice(0, limit);
  }
}

export const getProductBySlug = cache(async (slug: string): Promise<Product | null> => {
  if (!isSupabaseConfigured()) return DEMO_PRODUCTS.find((p) => p.slug === slug) ?? null;
  try {
    const { data, error } = await createPublicClient()
      .from("products")
      .select(PRODUCT_SELECT)
      .eq("slug", slug)
      .eq("active", true)
      .maybeSingle();
    if (isSchemaMissingError(error)) return DEMO_PRODUCTS.find((p) => p.slug === slug) ?? null;
    return data ? normalizeProduct(data) : null;
  } catch {
    return DEMO_PRODUCTS.find((p) => p.slug === slug) ?? null;
  }
});

/** Vários produtos ativos de uma vez (uma única consulta), na mesma ordem dos slugs pedidos. */
export async function getProductsBySlugs(slugs: string[]): Promise<Map<string, Product>> {
  const unique = [...new Set(slugs.filter(Boolean))];
  const fromDemo = () => new Map(DEMO_PRODUCTS.filter((p) => p.active && unique.includes(p.slug)).map((p) => [p.slug, p]));
  if (unique.length === 0) return new Map();
  if (!isSupabaseConfigured()) return fromDemo();
  try {
    const { data, error } = await createPublicClient()
      .from("products")
      .select(PRODUCT_SELECT)
      .in("slug", unique)
      .eq("active", true);
    if (isSchemaMissingError(error)) return fromDemo();
    return new Map((data ?? []).map((row) => {
      const p = normalizeProduct(row);
      return [p.slug, p];
    }));
  } catch {
    return fromDemo();
  }
}

export async function getRelatedProducts(product: Product, limit = 4): Promise<Product[]> {
  if (!isSupabaseConfigured()) {
    return DEMO_PRODUCTS.filter((p) => p.id !== product.id && p.category_id === product.category_id).slice(0, limit);
  }
  if (!product.category_id) return [];
  try {
    const { data, error } = await createPublicClient()
      .from("products")
      .select(PRODUCT_SELECT)
      .eq("active", true)
      .eq("category_id", product.category_id)
      .neq("id", product.id)
      .limit(limit);
    if (isSchemaMissingError(error)) {
      return DEMO_PRODUCTS.filter((p) => p.id !== product.id && p.category_id === product.category_id).slice(0, limit);
    }
    return (data ?? []).map(normalizeProduct);
  } catch {
    return [];
  }
}

export async function getBanners(): Promise<Banner[]> {
  if (!isSupabaseConfigured()) return DEMO_BANNERS;
  try {
    const { data, error } = await createPublicClient().from("banners").select("*").eq("active", true).order("sort_order");
    if (isSchemaMissingError(error)) return DEMO_BANNERS;
    return (data as Banner[]) ?? [];
  } catch {
    return DEMO_BANNERS;
  }
}

export async function getTestimonials(): Promise<Testimonial[]> {
  if (!isSupabaseConfigured()) return DEMO_TESTIMONIALS;
  try {
    const { data, error } = await createPublicClient().from("testimonials").select("*").eq("active", true).order("sort_order");
    if (isSchemaMissingError(error)) return DEMO_TESTIMONIALS;
    return (data as Testimonial[]) ?? [];
  } catch {
    return DEMO_TESTIMONIALS;
  }
}

export interface GalleryCategoryWithPhotos extends GalleryCategory {
  photos: GalleryPhoto[];
}

/** Galeria do site: categorias ativas com as fotos ativas (categorias sem foto ficam de fora). */
export const getGallery = cache(async (): Promise<GalleryCategoryWithPhotos[]> => {
  const demo = () =>
    DEMO_GALLERY_CATEGORIES.map((c) => ({ ...c, photos: DEMO_GALLERY_PHOTOS.filter((p) => p.category_id === c.id) }));
  if (!isSupabaseConfigured()) return demo();
  try {
    const supabase = createPublicClient();
    const [cats, photos] = await Promise.all([
      supabase.from("gallery_categories").select("*").eq("active", true).order("sort_order").order("name"),
      supabase.from("gallery_photos").select("*").eq("active", true).order("sort_order").order("created_at"),
    ]);
    if (isSchemaMissingError(cats.error) || isSchemaMissingError(photos.error)) return [];
    const list = (photos.data ?? []) as GalleryPhoto[];
    return ((cats.data ?? []) as GalleryCategory[])
      .map((c) => ({ ...c, photos: list.filter((p) => p.category_id === c.id) }))
      .filter((c) => c.photos.length > 0);
  } catch {
    return [];
  }
});

export async function getFaqs(): Promise<Faq[]> {
  if (!isSupabaseConfigured()) return DEMO_FAQS;
  try {
    const { data, error } = await createPublicClient().from("faqs").select("*").eq("active", true).order("sort_order");
    if (isSchemaMissingError(error)) return DEMO_FAQS;
    return (data as Faq[]) ?? [];
  } catch {
    return DEMO_FAQS;
  }
}

export async function getAllProductSlugs(): Promise<string[]> {
  if (!isSupabaseConfigured()) return DEMO_PRODUCTS.map((p) => p.slug);
  try {
    const { data, error } = await createPublicClient().from("products").select("slug").eq("active", true);
    if (isSchemaMissingError(error)) return DEMO_PRODUCTS.map((p) => p.slug);
    return (data ?? []).map((d) => d.slug as string);
  } catch {
    return DEMO_PRODUCTS.map((p) => p.slug);
  }
}

/* ------------------------------------------------------------------ ORÇAMENTOS (modo demonstração)
 * Sem Supabase, os orçamentos enviados ficam em memória enquanto o servidor estiver rodando. */

const demoQuoteStore = globalThis as unknown as { __demoQuotes?: QuoteRequest[] };

function demoQuotes() {
  demoQuoteStore.__demoQuotes ??= [...DEMO_QUOTES];
  return demoQuoteStore.__demoQuotes;
}

export function saveDemoQuote(quote: QuoteRequest) {
  demoQuotes().unshift(quote);
}

export function getDemoQuotes(): QuoteRequest[] {
  return demoQuotes();
}

export function getDemoQuote(id: string): QuoteRequest | null {
  return demoQuotes().find((q) => q.id === id) ?? null;
}
