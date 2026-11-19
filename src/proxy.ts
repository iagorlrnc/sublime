import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Roteamento por subdomínio:
 *  - admin.<dominio>/*  -> reescrito internamente para /admin/*
 *  - <dominio>/admin/*  -> bloqueado (404). O painel só é acessível pelo subdomínio.
 *
 * Também renova a sessão do Supabase e protege as rotas do painel.
 */

const PUBLIC_ADMIN_PATHS = ["/login", "/recuperar-senha", "/auth"];

function isAdminHost(host: string) {
  const hostname = host.split(":")[0].toLowerCase();
  return hostname.startsWith("admin.");
}

function isVercelHost(host: string) {
  const hostname = host.split(":")[0].toLowerCase();
  return hostname.endsWith(".vercel.app");
}

export async function proxy(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  const { pathname, search } = request.nextUrl;
  const subdomainAdmin = isAdminHost(host);
  const pathAdmin = !subdomainAdmin && isVercelHost(host) && (pathname === "/admin" || pathname.startsWith("/admin/"));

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

  if (!user && !isPublicPath) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = `${adminPrefix}/login`;
    loginUrl.search = "";
    if (adminSubpath !== "/") loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && adminSubpath === "/login") {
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
