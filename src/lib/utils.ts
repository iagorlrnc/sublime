import { clsx, type ClassValue } from "clsx";
import type { QuoteStatus } from "./types";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function formatPrice(value: number | null | undefined) {
  if (value === null || value === undefined) return null;
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

export function formatDate(value: string | Date, withTime = false) {
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: "America/Araguaina",
  }).format(d);
}

export function onlyDigits(value: string | null | undefined) {
  return (value ?? "").replace(/\D/g, "");
}

export function whatsappLink(number: string | null | undefined, message?: string) {
  const digits = onlyDigits(number) || "5563999999999";
  const text = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${digits}${text}`;
}

export function formatPhone(value: string | null | undefined) {
  const d = onlyDigits(value).replace(/^55/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return value ?? "";
}

export const QUOTE_STATUS: Record<QuoteStatus, { label: string; className: string }> = {
  novo: { label: "Novo", className: "bg-blue-100 text-blue-700 ring-blue-200" },
  em_andamento: { label: "Em andamento", className: "bg-amber-100 text-amber-700 ring-amber-200" },
  orcamento_enviado: { label: "Orçamento enviado", className: "bg-violet-100 text-violet-700 ring-violet-200" },
  fechado: { label: "Fechado", className: "bg-emerald-100 text-emerald-700 ring-emerald-200" },
  perdido: { label: "Perdido", className: "bg-slate-200 text-slate-600 ring-slate-300" },
};

export const CUSTOMIZATION_OPTIONS = [
  "Sublimação total",
  "Silk screen",
  "Bordado",
  "DTF",
  "Transfer",
  "Etiqueta personalizada",
];

export const DEFAULT_SIZES = ["PP", "P", "M", "G", "GG", "XG", "XGG", "EXG"];

export function parseList(value: FormDataEntryValue | null) {
  return String(value ?? "")
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}
