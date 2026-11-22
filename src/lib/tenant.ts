/**
 * Endereços da plataforma (SaaS multiempresa).
 *
 *   dominio.com.br            -> landing page da plataforma (+ /cadastro)
 *   app.dominio.com.br        -> painel administrativo de cada empresa
 *   dev.dominio.com.br        -> painel dev (empresas, acessos e planos)
 *   <empresa>.dominio.com.br  -> site da empresa (subdomínio definido no painel)
 *
 * Em desenvolvimento: NEXT_PUBLIC_ROOT_DOMAIN=localhost:3000
 *   -> localhost:3000, app.localhost:3000, dev.localhost:3000, 63uniformes.localhost:3000
 *
 * Endereços sem subdomínio próprio (ex.: *.vercel.app de preview) usam caminhos:
 *   /admin/*  (painel), /dev/* (painel dev), /s/<empresa>/* (site)
 */

export const PLATFORM_NAME = process.env.NEXT_PUBLIC_PLATFORM_NAME || "Catálogo Uniformes";

export const ROOT_DOMAIN = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000").toLowerCase().replace(/^https?:\/\//, "").replace(/\/+$/, "");

/** Subdomínios que não podem ser usados por empresas. Mantenha igual ao CHECK de companies.slug no banco. */
export const RESERVED_SLUGS = [
  "app", "dev", "www", "admin", "api", "mail", "smtp", "static", "cdn", "assets",
  "blog", "ajuda", "suporte", "status", "docs", "painel", "login", "cadastro",
] as const;

export type HostKind =
  | { kind: "landing" }
  | { kind: "app" }
  | { kind: "dev" }
  | { kind: "tenant"; slug: string }
  | { kind: "legacy-admin" }
  | { kind: "path" };

const rootHostname = () => ROOT_DOMAIN.split(":")[0];

export function protocolFor(domain = ROOT_DOMAIN) {
  const h = domain.split(":")[0];
  return h === "localhost" || h.endsWith(".localhost") || h === "127.0.0.1" ? "http" : "https";
}

/** Classifica o host da requisição. */
export function parseHost(hostHeader: string | null | undefined): HostKind {
  const hostname = (hostHeader ?? "").split(":")[0].toLowerCase().trim();
  const root = rootHostname();
  if (!hostname) return { kind: "path" };
  if (hostname === root || hostname === `www.${root}`) return { kind: "landing" };
  if (!hostname.endsWith(`.${root}`)) return { kind: "path" };

  const sub = hostname.slice(0, -(root.length + 1));
  if (sub.includes(".")) return { kind: "path" };
  if (sub === "app") return { kind: "app" };
  if (sub === "dev") return { kind: "dev" };
  if (sub === "admin") return { kind: "legacy-admin" };
  if (isValidSlug(sub) && !(RESERVED_SLUGS as readonly string[]).includes(sub)) return { kind: "tenant", slug: sub };
  return { kind: "path" };
}

/** Formato do subdomínio: letras minúsculas, números e hífen (2 a 40 caracteres, sem hífen nas pontas). */
export function isValidSlug(slug: string) {
  return /^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$/.test(slug) && slug.length >= 2;
}

/** Mensagem de erro para um subdomínio escolhido pela empresa, ou null se o formato é válido. */
export function slugError(slug: string): string | null {
  if (!slug) return "Informe o endereço do site.";
  if (slug.length < 2 || slug.length > 40) return "O endereço deve ter de 2 a 40 caracteres.";
  if (!isValidSlug(slug)) return "Use só letras minúsculas, números e hífen (sem hífen no começo ou no fim).";
  if ((RESERVED_SLUGS as readonly string[]).includes(slug)) return "Este endereço é reservado. Escolha outro.";
  return null;
}

/** Sugere um subdomínio a partir do nome da empresa: "Malharia São José" -> "malharia-sao-jose". */
export function slugFromName(name: string) {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

const join = (base: string, path = "/") => `${base}${path === "/" ? "" : path.startsWith("/") ? path : `/${path}`}`;

export const landingUrl = (path = "/") => join(`${protocolFor()}://${ROOT_DOMAIN}`, path);
export const appUrl = (path = "/") => join(`${protocolFor()}://app.${ROOT_DOMAIN}`, path);
export const devUrl = (path = "/") => join(`${protocolFor()}://dev.${ROOT_DOMAIN}`, path);
export const tenantUrl = (slug: string, path = "/") => join(`${protocolFor()}://${slug}.${ROOT_DOMAIN}`, path);
export const tenantHost = (slug: string) => `${slug}.${ROOT_DOMAIN}`;
