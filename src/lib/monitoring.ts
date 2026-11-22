/**
 * Monitoramento de erros sem dependência extra.
 *
 * Todo erro vira uma linha JSON no log do servidor (visível em Vercel > Logs) e, se
 * ERROR_WEBHOOK_URL estiver definida, é enviado para um canal do Slack, Discord ou
 * qualquer serviço que aceite webhook JSON. Repetições do mesmo erro são agrupadas
 * por 10 minutos para não inundar o canal.
 */

export interface ErrorReport {
  message: string;
  digest?: string;
  stack?: string;
  source: "servidor" | "navegador";
  path?: string;
  method?: string;
  routeType?: string;
  userAgent?: string;
}

const recent = new Map<string, number>();
const DEDUPE_MS = 10 * 60 * 1000;

function shouldNotify(key: string, now = Date.now()) {
  const last = recent.get(key);
  if (last && now - last < DEDUPE_MS) return false;
  recent.set(key, now);
  if (recent.size > 500) {
    for (const [k, t] of recent) if (now - t >= DEDUPE_MS) recent.delete(k);
  }
  return true;
}

export async function reportError(report: ErrorReport) {
  const entry = {
    level: "error",
    time: new Date().toISOString(),
    env: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    ...report,
    message: report.message.slice(0, 500),
    stack: report.stack?.split("\n").slice(0, 8).join("\n"),
  };
  console.error(JSON.stringify(entry));

  const webhook = process.env.ERROR_WEBHOOK_URL;
  if (!webhook) return;
  if (!shouldNotify(`${report.source}:${report.digest ?? report.message}:${report.path ?? ""}`)) return;

  const text = [
    `🚨 Erro no ${report.source} — ${process.env.NEXT_PUBLIC_SITE_URL ?? "site"} (${entry.env})`,
    `${report.method ?? ""} ${report.path ?? ""}`.trim(),
    entry.message,
    report.digest ? `digest: ${report.digest}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // "text" (Slack/Google Chat) e "content" (Discord)
      body: JSON.stringify({ text, content: text.slice(0, 1900) }),
      cache: "no-store",
    });
  } catch {
    /* o monitoramento nunca pode derrubar a aplicação */
  }
}
