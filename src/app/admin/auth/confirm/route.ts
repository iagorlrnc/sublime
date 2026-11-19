import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * Confirma links enviados por e-mail (recuperação de senha, convite, magic link).
 * URL pública: https://admin.<dominio>/auth/confirm
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
  const proto = request.headers.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
  const base = `${proto}://${host}`;
  const adminPrefix = host.split(":")[0].toLowerCase().startsWith("admin.") ? "" : "/admin";

  const nextParam = searchParams.get("next") ?? (adminPrefix || "/");
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : adminPrefix || "/";

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${base}${next}`);
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(`${base}${next}`);
  }

  return NextResponse.redirect(`${base}${adminPrefix}/login?erro=${encodeURIComponent("Link inválido ou expirado.")}`);
}
