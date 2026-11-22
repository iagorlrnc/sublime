export type Role = "admin" | "editor" | "none";
export type PlatformRole = "superadmin";
export type CompanyStatus = "trial" | "active" | "suspended" | "canceled";

/** Recursos liberados por plano. */
export interface PlanFeatures {
  provador_3d?: boolean;
  pix?: boolean;
  analytics?: boolean;
  galeria?: boolean;
}

export interface Plan {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  price_monthly: number;
  max_products: number | null;
  max_users: number | null;
  /** null = ilimitado; 0 = sem galeria */
  max_gallery_categories: number | null;
  max_gallery_photos: number | null;
  features: PlanFeatures;
  highlighted: boolean;
  active: boolean;
  sort_order: number;
}

export interface Company {
  id: string;
  name: string;
  slug: string;
  plan_id: string | null;
  status: CompanyStatus;
  trial_ends_at: string | null;
  owner_id: string | null;
  notes: string | null;
  created_at: string;
  plan?: Plan | null;
}

/** Dados públicos da empresa usados pelo site (função get_public_company). */
export interface PublicCompany {
  id: string;
  name: string;
  slug: string;
  is_live: boolean;
  features: PlanFeatures;
}

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  role: Role;
  company_id?: string | null;
  platform_role?: PlatformRole | null;
  created_at: string;
  updated_at?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  sort_order: number;
  active: boolean;
  created_at?: string;
}

export interface ColorOption {
  name: string;
  hex: string;
}

export interface SizeChartRow {
  size: string;
  values: string[];
}

export interface SizeChart {
  columns: string[];
  rows: SizeChartRow[];
}

export interface SizeChartTemplate {
  id: string;
  name: string;
  description: string | null;
  chart: SizeChart;
  created_at?: string;
}

export interface Product {
  id: string;
  company_id?: string;
  name: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  category_id: string | null;
  price: number | null;
  price_note: string | null;
  min_quantity: number | null;
  production_time: string | null;
  fabric: string | null;
  customization: string[];
  colors: ColorOption[];
  sizes: string[];
  size_chart: SizeChart;
  images: string[];
  tags: string[];
  featured: boolean;
  active: boolean;
  sort_order: number;
  views: number;
  created_at?: string;
  updated_at?: string;
  category?: Pick<Category, "id" | "name" | "slug"> | null;
}

export type QuoteStatus = "novo" | "em_andamento" | "orcamento_enviado" | "fechado" | "perdido";

/** Quantidade pedida de um tamanho dentro de um item do orçamento. */
export interface QuoteSizeQty {
  size: string;
  quantity: number;
}

/** Item de um orçamento com vários produtos (carrinho de orçamento). */
export interface QuoteItem {
  product_id: string | null;
  product_slug: string | null;
  product_name: string;
  fabric: string | null;
  color: string | null;
  sizes: QuoteSizeQty[];
  quantity: number;
  unit_price: number | null;
}

export type QuoteDelivery = "retirada" | "envio";

export interface QuotePreferences {
  customization?: string[];
  customization_other?: string | null;
  payment_methods?: string[];
  delivery?: QuoteDelivery | null;
}

export interface QuotePayment {
  method: "pix";
  /** percentual do total cobrado agora (100 = valor integral) */
  percent: number;
  total: number;
  amount: number;
  txid: string;
  brcode: string;
  status: "pendente" | "pago";
  created_at: string;
  paid_at?: string | null;
}

export interface QuoteRequest {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  company: string | null;
  product_id: string | null;
  product_name: string | null;
  quantity: number | null;
  sizes: string | null;
  message: string | null;
  source: string;
  status: QuoteStatus;
  notes: string | null;
  created_at: string;
  updated_at?: string;
  /** Campos do orçamento com vários itens (podem faltar em pedidos antigos). */
  quote_number?: string | null;
  document?: string | null;
  address?: string | null;
  city?: string | null;
  items?: QuoteItem[] | null;
  preferences?: QuotePreferences | null;
  /** Cobrança PIX gerada pelo painel (sinal ou valor total) */
  payment?: QuotePayment | null;
}

export interface GalleryCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
  active: boolean;
}

export interface GalleryPhoto {
  id: string;
  category_id: string;
  image_url: string;
  caption: string | null;
  sort_order: number;
  active: boolean;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string | null;
  image_url: string | null;
  button_label: string | null;
  button_link: string | null;
  active: boolean;
  sort_order: number;
}

export interface Testimonial {
  id: string;
  name: string;
  company: string | null;
  content: string;
  rating: number;
  avatar_url: string | null;
  active: boolean;
  sort_order: number;
}

export interface Faq {
  id: string;
  question: string;
  answer: string;
  active: boolean;
  sort_order: number;
}

export interface Settings {
  company_id: string;
  logo_url?: string | null;
  hero_image_url?: string | null;
  notify_email?: string | null;
  ga_id?: string | null;
  meta_pixel_id?: string | null;
  store_name: string;
  tagline: string | null;
  hero_title: string | null;
  hero_subtitle: string | null;
  about: string | null;
  whatsapp: string | null;
  phone: string | null;
  email: string | null;
  instagram: string | null;
  address: string | null;
  city: string | null;
  opening_hours: string | null;
  maps_url: string | null;
  stats_clients: string | null;
  stats_pieces: string | null;
  stats_followers: string | null;
  /** Recebimento via PIX (opcionais até a migração 20261123) */
  pix_key?: string | null;
  pix_name?: string | null;
  pix_city?: string | null;
  pix_deposit_pct?: number | null;
}

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };
