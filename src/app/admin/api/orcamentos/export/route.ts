import { NextResponse } from "next/server";
import { getSessionProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { QuoteRequest } from "@/lib/types";
import { QUOTE_STATUS } from "@/lib/utils";
import { formatDocument, quoteItemsOf, quoteItemsText, quoteNumberOf } from "@/lib/quote";

function csvCell(value: unknown) {
  const s = String(value ?? "").replace(/"/g, '""');
  return `"${s}"`;
}

export async function GET() {
  const session = await getSessionProfile();
  const role = session?.profile?.role;
  if (!session || (role !== "admin" && role !== "editor")) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("quote_requests").select("*").order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const headers = [
    "Data",
    "Nº",
    "Nome",
    "Telefone",
    "E-mail",
    "Empresa",
    "CPF/CNPJ",
    "Endereço",
    "Produto",
    "Quantidade",
    "Tamanhos",
    "Itens",
    "Status",
    "Mensagem",
    "Anotações",
  ];
  const rows = ((data ?? []) as QuoteRequest[]).map((q) =>
    [
      new Date(q.created_at).toLocaleString("pt-BR", { timeZone: "America/Araguaina" }),
      quoteNumberOf(q),
      q.name,
      q.phone,
      q.email ?? "",
      q.company ?? "",
      formatDocument(q.document),
      [q.address, q.city].filter(Boolean).join(" - "),
      q.product_name ?? "",
      q.quantity ?? "",
      q.sizes ?? "",
      quoteItemsText(quoteItemsOf(q)),
      QUOTE_STATUS[q.status]?.label ?? q.status,
      q.message ?? "",
      q.notes ?? "",
    ]
      .map(csvCell)
      .join(";"),
  );

  // BOM UTF-8 para abrir corretamente no Excel em português
  const csv = "\uFEFF" + [headers.map(csvCell).join(";"), ...rows].join("\r\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="orcamentos-${(session.profile?.company_id ?? "empresa").slice(0, 8)}-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
