import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { parseHost } from "@/lib/tenant";

/**
 * Roteamento da plataforma por host (ver src/lib/tenant.ts):
 *  - dominio.com.br/*            -> landing page (rotas da raiz: /, /cadastro)
 *  - app.dominio.com.br/*        -> /admin/*        (painel da empresa, exige login)
 *  - dev.dominio.com.br/*        -> /dev/*          (painel dev, exige login; superadmin conferido no layout)
 *  - <empresa>.dominio.com.br/*  -> /s/<empresa>/*  (site da empresa)
 *  - admin.dominio.com.br/*      -> redireciona para app.* (endereço antigo)
 *
 * As rotas internas (/admin, /dev, /s) nunca ficam expostas no domínio principal.
 * Em endereços sem subdomínio próprio (previews *.vercel.app) os caminhos são usados diretamente.
 * Também renova a sessão do Supabase e exige login (e 2FA, quando ativo) nos painéis.
 */

const PUBLIC_PANEL_PATHS = ["/login", "/recuperar-senha", "/auth"];
const INTERNAL_PREFIXES = ["/admin", "/dev", "/s"];

const startsWithSegment = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

/** Caminhos internos só funcionam por caminho nos previews (ou com ALLOW_PATH_ROUTING=true). */
function pathRoutingAllowed(host: string) {
  const hostname = host.split(":")[0].toLowerCase();
  if (process.env.ALLOW_PATH_ROUTING === "true" || process.env.ALLOW_ADMIN_PATH === "true") return true;
  return hostname.endsWith(".vercel.app") && process.env.VERCEL_ENV !== "production";
}

function notFound(request: NextRequest) {
  return NextResponse.rewrite(new URL("/pagina-nao-encontrada", request.url));
}

/** Cabeçalhos repassados às páginas: o tenant só pode vir do proxy, nunca do navegador. */
function forwardHeaders(request: NextRequest, tenantSlug: string | null) {
  const headers = new Headers(request.headers);
  headers.delete("x-tenant-slug");
  if (tenantSlug) headers.set("x-tenant-slug", tenantSlug);
  return headers;
}

export async function proxy(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  const { pathname, search } = request.nextUrl;
  const target = parseHost(host);

  // Relato de erros do navegador: mesma rota em qualquer host
  if (pathname === "/api/erros") return NextResponse.next({ request: { headers: forwardHeaders(request, null) } });

  switch (target.kind) {
    case "legacy-admin": {
      const url = new URL(request.url);
      url.host = host.replace(/^admin\./i, "app.");
      return NextResponse.redirect(url, 308);
    }

    case "landing": {
      if (INTERNAL_PREFIXES.some((p) => startsWithSegment(pathname, p))) return notFound(request);
      return NextResponse.next({ request: { headers: forwardHeaders(request, null) } });
    }

    case "tenant": {
      if (INTERNAL_PREFIXES.some((p) => startsWithSegment(pathname, p))) return notFound(request);
      const url = new URL(`/s/${target.slug}${pathname === "/" ? "" : pathname}${search}`, request.url);
      return NextResponse.rewrite(url, { request: { headers: forwardHeaders(request, target.slug) } });
    }

    case "app":
      return panel(request, { base: "/admin", rewrite: true, pathname, search });

    case "dev":
      return panel(request, { base: "/dev", rewrite: true, pathname, search });

    case "path": {
      if (!pathRoutingAllowed(host)) {
        // Host desconhecido em produção: mostra a landing, sem rotas internas
        if (INTERNAL_PREFIXES.some((p) => startsWithSegment(pathname, p))) return notFound(request);
        return NextResponse.next({ request: { headers: forwardHeaders(request, null) } });
      }
      if (startsWithSegment(pathname, "/admin")) return panel(request, { base: "/admin", rewrite: false, pathname, search });
      if (startsWithSegment(pathname, "/dev")) return panel(request, { base: "/dev", rewrite: false, pathname, search });
      const site = pathname.match(/^\/s\/([a-z0-9-]+)(?:\/|$)/);
      return NextResponse.next({ request: { headers: forwardHeaders(request, site?.[1] ?? null) } });
    }
  }
}

/** Painel da empresa (/admin) ou painel dev (/dev): reescrita + sessão + login obrigatório. */
async function panel(
  request: NextRequest,
  opts: { base: "/admin" | "/dev"; rewrite: boolean; pathname: string; search: string },
) {
  const { base, rewrite, pathname, search } = opts;

  // No subdomínio, evita o prefixo duplicado (app.dominio/admin/x -> app.dominio/x)
  if (rewrite && startsWithSegment(pathname, base)) {
    const clean = request.nextUrl.clone();
    clean.pathname = pathname.slice(base.length) || "/";
    return NextResponse.redirect(clean);
  }
  // Rotas internas de outro painel/site não ficam acessíveis pelo subdomínio
  if (rewrite && INTERNAL_PREFIXES.some((p) => startsWithSegment(pathname, p))) return notFound(request);

  const prefix = rewrite ? "" : base;
  const subpath = rewrite ? pathname : pathname.slice(base.length) || "/";
  const headers = forwardHeaders(request, null);
  const rewriteUrl = rewrite ? new URL(`${base}${pathname === "/" ? "" : pathname}${search}`, request.url) : null;

  const createBaseResponse = () =>
    rewriteUrl ? NextResponse.rewrite(rewriteUrl, { request: { headers } }) : NextResponse.next({ request: { headers } });

  let response = createBaseResponse();

  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const isPublicPath = PUBLIC_PANEL_PATHS.some((p) => startsWithSegment(subpath, p));

  if (!url || !key || url.includes("SEU-PROJETO")) {
    // Supabase não configurado: a página de login mostra o aviso
    if (!isPublicPath) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = `${prefix}/login`;
      loginUrl.search = "";
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = createBaseResponse();
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Verificação em duas etapas (TOTP): sessão só com senha (aal1) não entra no painel
  let mfaPending = false;
  if (user) {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    mfaPending = aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2";
  }

  if ((!user || mfaPending) && !isPublicPath) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = `${prefix}/login`;
    loginUrl.search = "";
    if (mfaPending) loginUrl.searchParams.set("mfa", "1");
    if (subpath !== "/") loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && !mfaPending && subpath === "/login") {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = prefix || "/";
    homeUrl.search = "";
    return NextResponse.redirect(homeUrl);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|images/|icons/|manequins/|docs/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|glb|gltf|docx|pdf)$).*)",
  ],
};
