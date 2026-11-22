import { NextResponse, type NextRequest } from "next/server";
import { getClientIp, takeRateLimit } from "@/lib/antispam";
import { reportError } from "@/lib/monitoring";

/** Recebe erros do navegador (telas de erro do site e do painel). Limitado por IP. */
export async function POST(request: NextRequest) {
  const ip = await getClientIp();
  if (!takeRateLimit(`client-error:${ip}`)) return new NextResponse(null, { status: 429 });

  let body: { message?: unknown; digest?: unknown; path?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  await reportError({
    source: "navegador",
    message: String(body.message ?? "Erro desconhecido").slice(0, 500),
    digest: body.digest ? String(body.digest).slice(0, 100) : undefined,
    path: body.path ? String(body.path).slice(0, 300) : undefined,
    userAgent: request.headers.get("user-agent")?.slice(0, 200) ?? undefined,
  });
  return new NextResponse(null, { status: 204 });
}
