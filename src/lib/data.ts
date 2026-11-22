import { cache } from "react";
import { createPublicClient, isSupabaseConfigured } from "./supabase/server";
import {
  DEMO_BANNERS,
  DEMO_CATEGORIES,
  DEMO_COMPANY,
  DEMO_FAQS,
  DEMO_GALLERY_CATEGORIES,
  DEMO_GALLERY_PHOTOS,
  DEMO_PLANS,
  DEMO_PRODUCTS,
  DEMO_QUOTES,
  DEMO_SETTINGS,
  DEMO_TESTIMONIALS,
} from "./demo-data";
import type { Banner, Category, Faq, GalleryCategory, GalleryPhoto, Plan, Product, PublicCompany, QuoteRequest, Settings, Testimonial } from "./types";

/**
 * Camada de dados dos sites públicos (uma empresa por subdomínio).
 * Todas as consultas recebem o id da empresa. Usa o Supabase quando configurado;
 * sem Supabase (ou sem o schema), mostra a empresa de demonstração.
 */

const PRODUCT_SELECT = "*, category:categories(id, name, slug)";

function isSchemaMissingError(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return (
    error.code === "PGRST205" ||
    error.code === "PGRST202" ||
    error.code === "42P01" ||
    error.code === "42883" ||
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

const isDemo = (companyId: string) => companyId === DEMO_COMPANY.id;
const DEMO_SLUGS = new Set([DEMO_COMPANY.slug, "demo"]);

/* ------------------------------------------------------------------ EMPRESA */

/** Empresa pelo subdomínio (via função do banco: o site não lê a tabela de empresas). */
export const getCompanyBySlug = cache(async (slug: string): Promise<PublicCompany | null> => {
  const clean = slug.toLowerCase();
  const demo = DEMO_SLUGS.has(clean) ? { ...DEMO_COMPANY, slug: clean } : null;
  if (!isSupabaseConfigured()) return demo;
  try {
    const { data, error } = await createPublicClient().rpc("get_public_company", { p_slug: clean });
    if (isSchemaMissingError(error)) return demo;
    const row = Array.isArray(data) ? data[0] : null;
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      is_live: Boolean(row.is_live),
      features: (row.features ?? {}) as PublicCompany["features"],
    };
  } catch {
    return demo;
  }
});

export async function isSlugAvailable(slug: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return !DEMO_SLUGS.has(slug);
  const { data, error } = await createPublicClient().rpc("is_slug_available", { p_slug: slug });
  if (error) throw new Error(error.message);
  return Boolean(data);
}

/** Planos ativos (landing page e cadastro). */
export const getPublicPlans = cache(async (): Promise<Plan[]> => {
  if (!isSupabaseConfigured()) return DEMO_PLANS;
  try {
    const { data, error } = await createPublicClient().from("plans").select("*").eq("active", true).order("sort_order");
    if (isSchemaMissingError(error)) return DEMO_PLANS;
    return ((data ?? []) as Plan[]).map((p) => ({ ...p, price_monthly: Number(p.price_monthly) }));
  } catch {
    return DEMO_PLANS;
  }
});

/* ------------------------------------------------------------------ CONTEÚDO DO SITE */

export const getSettings = cache(async (companyId: string): Promise<Settings> => {
  if (!isSupabaseConfigured() || isDemo(companyId)) return DEMO_SETTINGS;
  try {
    const { data, error } = await createPublicClient().from("settings").select("*").eq("company_id", companyId).maybeSingle();
    if (isSchemaMissingError(error)) return DEMO_SETTINGS;
    return (data as Settings) ?? { ...DEMO_SETTINGS, company_id: companyId, store_name: "Minha loja" };
  } catch {
    return DEMO_SETTINGS;
  }
});

export const getCategories = cache(async (companyId: string): Promise<Category[]> => {
  if (!isSupabaseConfigured() || isDemo(companyId)) return DEMO_CATEGORIES;
  try {
    const { data, error } = await createPublicClient()
      .from("categories")
      .select("*")
      .eq("company_id", companyId)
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
    list = list.filter((p) => p.name.toLowerCase().includes(q) || (p.short_description ?? "").toLowerCase().includes(q));
  }
  return sortProducts(list, filters.sort);
}

export async function getProducts(companyId: string, filters: ProductFilters = {}): Promise<Product[]> {
  if (!isSupabaseConfigured() || isDemo(companyId)) return filterDemoProducts(filters);

  try {
    const supabase = createPublicClient();
    let query = supabase.from("products").select(PRODUCT_SELECT).eq("company_id", companyId).eq("active", true);

    if (filters.category) {
      const { data: cat, error: catErr } = await supabase
        .from("categories")
        .select("id")
        .eq("company_id", companyId)
        .eq("slug", filters.category)
        .maybeSingle();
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

export async function getFeaturedProducts(companyId: string, limit = 8): Promise<Product[]> {
  const demo = () => DEMO_PRODUCTS.filter((p) => p.featured).slice(0, limit);
  if (!isSupabaseConfigured() || isDemo(companyId)) return demo();
  try {
    const { data, error } = await createPublicClient()
      .from("products")
      .select(PRODUCT_SELECT)
      .eq("company_id", companyId)
      .eq("active", true)
      .eq("featured", true)
      .order("sort_order")
      .limit(limit);
    if (isSchemaMissingError(error)) return demo();
    return (data ?? []).map(normalizeProduct);
  } catch {
    return demo();
  }
}

export const getProductBySlug = cache(async (companyId: string, slug: string): Promise<Product | null> => {
  const demo = () => DEMO_PRODUCTS.find((p) => p.slug === slug) ?? null;
  if (!isSupabaseConfigured() || isDemo(companyId)) return demo();
  try {
    const { data, error } = await createPublicClient()
      .from("products")
      .select(PRODUCT_SELECT)
      .eq("company_id", companyId)
      .eq("slug", slug)
      .eq("active", true)
      .maybeSingle();
    if (isSchemaMissingError(error)) return demo();
    return data ? normalizeProduct(data) : null;
  } catch {
    return demo();
  }
});

/** Vários produtos ativos de uma vez (uma única consulta). */
export async function getProductsBySlugs(companyId: string, slugs: string[]): Promise<Map<string, Product>> {
  const unique = [...new Set(slugs.filter(Boolean))];
  const fromDemo = () => new Map(DEMO_PRODUCTS.filter((p) => p.active && unique.includes(p.slug)).map((p) => [p.slug, p]));
  if (unique.length === 0) return new Map();
  if (!isSupabaseConfigured() || isDemo(companyId)) return fromDemo();
  try {
    const { data, error } = await createPublicClient()
      .from("products")
      .select(PRODUCT_SELECT)
      .eq("company_id", companyId)
      .in("slug", unique)
      .eq("active", true);
    if (isSchemaMissingError(error)) return fromDemo();
    return new Map(
      (data ?? []).map((row) => {
        const p = normalizeProduct(row);
        return [p.slug, p];
      }),
    );
  } catch {
    return fromDemo();
  }
}

export async function getRelatedProducts(product: Product, limit = 4): Promise<Product[]> {
  const demo = () => DEMO_PRODUCTS.filter((p) => p.id !== product.id && p.category_id === product.category_id).slice(0, limit);
  if (!isSupabaseConfigured() || !product.company_id || isDemo(product.company_id)) return demo();
  if (!product.category_id) return [];
  try {
    const { data, error } = await createPublicClient()
      .from("products")
      .select(PRODUCT_SELECT)
      .eq("company_id", product.company_id)
      .eq("active", true)
      .eq("category_id", product.category_id)
      .neq("id", product.id)
      .limit(limit);
    if (isSchemaMissingError(error)) return demo();
    return (data ?? []).map(normalizeProduct);
  } catch {
    return [];
  }
}

export async function getBanners(companyId: string): Promise<Banner[]> {
  if (!isSupabaseConfigured() || isDemo(companyId)) return DEMO_BANNERS;
  try {
    const { data, error } = await createPublicClient()
      .from("banners")
      .select("*")
      .eq("company_id", companyId)
      .eq("active", true)
      .order("sort_order");
    if (isSchemaMissingError(error)) return DEMO_BANNERS;
    return (data as Banner[]) ?? [];
  } catch {
    return DEMO_BANNERS;
  }
}

export async function getTestimonials(companyId: string): Promise<Testimonial[]> {
  if (!isSupabaseConfigured() || isDemo(companyId)) return DEMO_TESTIMONIALS;
  try {
    const { data, error } = await createPublicClient()
      .from("testimonials")
      .select("*")
      .eq("company_id", companyId)
      .eq("active", true)
      .order("sort_order");
    if (isSchemaMissingError(error)) return DEMO_TESTIMONIALS;
    return (data as Testimonial[]) ?? [];
  } catch {
    return DEMO_TESTIMONIALS;
  }
}

export async function getFaqs(companyId: string): Promise<Faq[]> {
  if (!isSupabaseConfigured() || isDemo(companyId)) return DEMO_FAQS;
  try {
    const { data, error } = await createPublicClient()
      .from("faqs")
      .select("*")
      .eq("company_id", companyId)
      .eq("active", true)
      .order("sort_order");
    if (isSchemaMissingError(error)) return DEMO_FAQS;
    return (data as Faq[]) ?? [];
  } catch {
    return DEMO_FAQS;
  }
}

export interface GalleryCategoryWithPhotos extends GalleryCategory {
  photos: GalleryPhoto[];
}

/** Galeria do site: categorias ativas com as fotos ativas (categorias sem foto ficam de fora). */
export const getGallery = cache(async (companyId: string): Promise<GalleryCategoryWithPhotos[]> => {
  const demo = () =>
    DEMO_GALLERY_CATEGORIES.map((c) => ({ ...c, photos: DEMO_GALLERY_PHOTOS.filter((p) => p.category_id === c.id) }));
  if (!isSupabaseConfigured() || isDemo(companyId)) return demo();
  try {
    const supabase = createPublicClient();
    const [cats, photos] = await Promise.all([
      supabase.from("gallery_categories").select("*").eq("company_id", companyId).eq("active", true).order("sort_order").order("name"),
      supabase.from("gallery_photos").select("*").eq("company_id", companyId).eq("active", true).order("sort_order").order("created_at"),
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

export async function getAllProductSlugs(companyId: string): Promise<string[]> {
  if (!isSupabaseConfigured() || isDemo(companyId)) return DEMO_PRODUCTS.map((p) => p.slug);
  try {
    const { data, error } = await createPublicClient()
      .from("products")
      .select("slug")
      .eq("company_id", companyId)
      .eq("active", true);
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
