import type { Instrumentation } from "next";

/** Captura erros não tratados em páginas, Server Actions, rotas e no proxy (Next.js onRequestError). */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const { reportError } = await import("@/lib/monitoring");
  const err = error as Error & { digest?: string };
  await reportError({
    source: "servidor",
    message: err?.message ?? String(error),
    digest: err?.digest,
    stack: err?.stack,
    path: request.path,
    method: request.method,
    routeType: context.routeType,
  });
};
