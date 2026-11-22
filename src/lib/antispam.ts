import { headers } from "next/headers";

/**
 * Proteção dos formulários públicos contra spam:
 *  - limite de envios por IP (janela deslizante em memória, por instância do servidor);
 *  - verificação do Cloudflare Turnstile quando TURNSTILE_SECRET_KEY está configurada.
 *
 * Em ambiente serverless cada instância tem a própria memória: o limite é uma
 * barreira extra, o Turnstile é a proteção principal em produção.
 */

const WINDOW_MS = 10 * 60 * 1000; // 10 minutos
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

export async function getClientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || h.get("x-real-ip") || "desconhecido";
}

/** Retorna true quando o IP ainda pode enviar (e registra o envio). */
export function takeRateLimit(key: string, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);

  // Limpeza ocasional para o mapa não crescer sem limite
  if (hits.size > 5000) {
    for (const [k, list] of hits) if (list.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
  }
  return true;
}

export function isTurnstileEnabled() {
  return Boolean(process.env.TURNSTILE_SECRET_KEY && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
}

export async function verifyTurnstile(token: string | null | undefined, ip: string): Promise<boolean> {
  if (!isTurnstileEnabled()) return true;
  if (!token) return false;
  try {
    const body = new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY!, response: token });
    if (ip && ip !== "desconhecido") body.set("remoteip", ip);
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      cache: "no-store",
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch (e) {
    console.error("verifyTurnstile", e);
    return false;
  }
}

export type SpamCheck = { ok: true } | { ok: false; error: string };

/** Limite por IP + Turnstile. Use antes de gravar qualquer formulário público. */
export async function checkPublicSubmission(turnstileToken: string | null | undefined): Promise<SpamCheck> {
  const ip = await getClientIp();
  if (!takeRateLimit(`quote:${ip}`)) {
    return { ok: false, error: "Muitos envios em pouco tempo. Aguarde alguns minutos ou fale com a gente pelo WhatsApp." };
  }
  if (!(await verifyTurnstile(turnstileToken, ip))) {
    return { ok: false, error: "Não foi possível confirmar que você não é um robô. Recarregue a página e tente novamente." };
  }
  return { ok: true };
}
