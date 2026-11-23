import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Roteamento por subdomínio:
 *  - admin.<dominio>/*  -> reescrito internamente para /admin/*
 *  - <dominio>/admin/*  -> bloqueado (404) no domínio próprio. Em *.vercel.app o painel
 *    também abre por /admin enquanto não houver domínio próprio (ver isAdminPathAllowedHost).
 *
 * Também renova a sessão do Supabase e protege as rotas do painel.
 */

const PUBLIC_ADMIN_PATHS = ["/login", "/recuperar-senha", "/auth"];

function isAdminHost(host: string) {
  const hostname = host.split(":")[0].toLowerCase();
  return hostname.startsWith("admin.");
}

/**
 * Domínio próprio configurado? (NEXT_PUBLIC_ROOT_DOMAIN com um domínio real,
 * diferente de localhost e de *.vercel.app)
 */
function hasCustomDomain() {
  const root = (process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "").split(":")[0].trim().toLowerCase();
  return Boolean(root) && root !== "localhost" && !root.endsWith(".localhost") && !root.endsWith("vercel.app");
}

/**
 * Painel por caminho (/admin) nos endereços *.vercel.app:
 *  - Sem domínio próprio: liberado também em produção (é a única forma de acessar o painel).
 *  - Com domínio próprio (NEXT_PUBLIC_ROOT_DOMAIN=seudominio.com.br): só nos deploys de PREVIEW;
 *    em produção o painel volta a ficar exclusivamente em admin.<domínio>.
 *  - ALLOW_ADMIN_PATH=true libera sempre; ALLOW_ADMIN_PATH=false bloqueia sempre.
 */
function isAdminPathAllowedHost(host: string) {
  const hostname = host.split(":")[0].toLowerCase();
  if (!hostname.endsWith(".vercel.app")) return false;
  if (process.env.ALLOW_ADMIN_PATH === "true") return true;
  if (process.env.ALLOW_ADMIN_PATH === "false") return false;
  return process.env.VERCEL_ENV !== "production" || !hasCustomDomain();
}

export async function proxy(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  const { pathname, search } = request.nextUrl;

  // Relato de erros do navegador: mesma rota no site e no subdomínio do painel
  if (pathname === "/api/erros") return NextResponse.next();

  const subdomainAdmin = isAdminHost(host);
  const pathAdmin = !subdomainAdmin && isAdminPathAllowedHost(host) && (pathname === "/admin" || pathname.startsWith("/admin/"));

  // -------------------------------------------------------------- SITE PÚBLICO
  if (!subdomainAdmin && !pathAdmin) {
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      return NextResponse.rewrite(new URL("/pagina-nao-encontrada", request.url));
    }
    return NextResponse.next();
  }

  // Evita prefixo duplicado /admin no subdomínio admin.*
  if (subdomainAdmin && (pathname === "/admin" || pathname.startsWith("/admin/"))) {
    const clean = request.nextUrl.clone();
    clean.pathname = pathname.replace(/^\/admin/, "") || "/";
    return NextResponse.redirect(clean);
  }

  // -------------------------------------------------------------- PAINEL ADMIN
  const adminPrefix = pathAdmin ? "/admin" : "";
  const adminSubpath = pathAdmin ? pathname.replace(/^\/admin/, "") || "/" : pathname;
  const rewriteUrl = subdomainAdmin ? new URL(`/admin${pathname === "/" ? "" : pathname}${search}`, request.url) : null;

  const createBaseResponse = () =>
    rewriteUrl ? NextResponse.rewrite(rewriteUrl, { request }) : NextResponse.next({ request });

  let response = createBaseResponse();

  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const isPublicPath = PUBLIC_ADMIN_PATHS.some((p) => adminSubpath === p || adminSubpath.startsWith(`${p}/`));

  if (!url || !key || url.includes("SEU-PROJETO")) {
    // Supabase não configurado: deixa a página de login exibir o aviso.
    if (!isPublicPath) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = `${adminPrefix}/login`;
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
    loginUrl.pathname = `${adminPrefix}/login`;
    loginUrl.search = "";
    if (mfaPending) loginUrl.searchParams.set("mfa", "1");
    if (adminSubpath !== "/") loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && !mfaPending && adminSubpath === "/login") {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = adminPrefix || "/";
    homeUrl.search = "";
    return NextResponse.redirect(homeUrl);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|images/|icons/|manequins/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|glb|gltf)$).*)",
  ],
};
