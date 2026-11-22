import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { getSessionProfile } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { QUOTE_TEMPLATE_PATH, buildQuoteDocument, quoteFileName, quoteNumberOf } from "@/lib/quote";
import { extractTemplateLogo, fillQuoteDocx, renderQuotePdf } from "@/lib/quote-document";
import { createClient } from "@/lib/supabase/server";
import type { QuoteRequest } from "@/lib/types";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

/** GET ?formato=pdf (padrão) | docx — orçamento preenchido a partir do modelo em public/docs. */
export async function GET(request: NextRequest, { params }: { params: Params }) {
  const session = await getSessionProfile();
  const role = session?.profile?.role;
  if (!session || (role !== "admin" && role !== "editor")) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const { id } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase.from("quote_requests").select("*").eq("id", id).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Orçamento não encontrado" }, { status: 404 });

  const quote = data as QuoteRequest;
  const settings = await getSettings();
  const doc = buildQuoteDocument(quote, settings, { pixKey: settings.pix_key });
  const template = await readFile(path.join(process.cwd(), "public", QUOTE_TEMPLATE_PATH));
  const format = request.nextUrl.searchParams.get("formato") === "docx" ? "docx" : "pdf";
  const fileName = quoteFileName(quoteNumberOf(quote), format);

  const bytes =
    format === "docx"
      ? await fillQuoteDocx(template, doc)
      : await renderQuotePdf(doc, await extractTemplateLogo(template).catch(() => null));

  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type":
        format === "docx" ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "application/pdf",
      "Content-Disposition": `${format === "pdf" && request.nextUrl.searchParams.get("download") !== "1" ? "inline" : "attachment"}; filename="${fileName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
