export type Role = "admin" | "editor" | "none";

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  role: Role;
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
  id: number;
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
}

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };
