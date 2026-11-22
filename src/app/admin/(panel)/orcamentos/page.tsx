import Link from "next/link";
import { Download, MessageSquareQuote, Search } from "lucide-react";
import { QuoteStatusSelect } from "@/components/admin/QuoteComponents";
import { QuoteRowActions } from "@/components/admin/RowControls";
import { EmptyState, PageHeader } from "@/components/admin/ui";
import { WhatsAppIcon } from "@/components/icons";
import { adminHref, getAdminPrefix } from "@/lib/admin-path";
import { formatSizeGrid, quoteItemsLabel, quoteItemsOf, quoteNumberOf } from "@/lib/quote";
import { createClient } from "@/lib/supabase/server";
import { getCurrentSettings } from "@/lib/auth";
import type { QuoteRequest, QuoteStatus } from "@/lib/types";
import { QUOTE_STATUS, cn, formatDate, formatPhone, whatsappLink } from "@/lib/utils";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ status?: string; busca?: string }>;
const STATUS_KEYS = Object.keys(QUOTE_STATUS) as QuoteStatus[];

export default async function QuotesPage({ searchParams }: { searchParams: SearchParams }) {
  const { status, busca } = await searchParams;
  const prefix = await getAdminPrefix();
  const storeName = (await getCurrentSettings())?.store_name ?? "nossa empresa";
  const supabase = await createClient();

  let query = supabase.from("quote_requests").select("*").order("created_at", { ascending: false });
  if (status && STATUS_KEYS.includes(status as QuoteStatus)) query = query.eq("status", status);
  if (busca) {
    const clean = busca.replace(/[%,()]/g, " ");
    query = query.or(`name.ilike.%${clean}%,phone.ilike.%${clean}%,company.ilike.%${clean}%,product_name.ilike.%${clean}%`);
  }

  const [{ data }, { data: allStatuses }] = await Promise.all([
    query,
    supabase.from("quote_requests").select("status"),
  ]);

  const quotes = (data ?? []) as QuoteRequest[];
  const totals = new Map<string, number>();
  for (const row of allStatuses ?? []) {
    totals.set(row.status, (totals.get(row.status) ?? 0) + 1);
  }
  const totalAll = allStatuses?.length ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pedidos de orçamento"
        description="Acompanhe leads recebidos pelo site, atualize o status e responda direto no WhatsApp."
        actions={
          <a href={adminHref(prefix, "/api/orcamentos/export")} className="btn btn-secondary">
            <Download className="h-4 w-4" /> Exportar CSV
          </a>
        }
      />

      {/* Abas de status + busca */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="scrollbar-none flex gap-2 overflow-x-auto pb-1">
          <Link
            href={adminHref(prefix, "/orcamentos")}
            className={cn(
              "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold ring-1 transition",
              !status ? "bg-brand-700 text-white ring-brand-700" : "bg-white text-slate-600 ring-slate-200 hover:ring-brand-300",
            )}
          >
            Todos ({totalAll})
          </Link>
          {STATUS_KEYS.map((s) => (
            <Link
              key={s}
              href={adminHref(prefix, `/orcamentos?status=${s}`)}
              className={cn(
                "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold ring-1 transition",
                status === s ? "bg-brand-700 text-white ring-brand-700" : "bg-white text-slate-600 ring-slate-200 hover:ring-brand-300",
              )}
            >
              {QUOTE_STATUS[s].label} ({totals.get(s) ?? 0})
            </Link>
          ))}
        </div>

        <form className="flex gap-2">
          {status && <input type="hidden" name="status" value={status} />}
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input name="busca" defaultValue={busca ?? ""} placeholder="Buscar cliente, produto..." className="input py-1.5 pl-9 text-xs sm:w-64" />
          </div>
          <button type="submit" className="btn btn-primary btn-sm">Buscar</button>
        </form>
      </div>

      {/* Tabela */}
      <div className="card overflow-hidden">
        {quotes.length === 0 ? (
          <EmptyState
            icon={<MessageSquareQuote className="h-7 w-7" />}
            title="Nenhum pedido encontrado"
            description="Quando clientes preencherem o formulário de orçamento no site, os pedidos aparecerão aqui."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Contato</th>
                  <th>Produto / Detalhes</th>
                  <th>Status</th>
                  <th>Recebido em</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {quotes.map((q) => {
                  const items = quoteItemsOf(q);
                  const pieces = items.reduce((sum, i) => sum + i.quantity, 0);
                  const replyMsg = `Olá, ${q.name}! Recebemos seu pedido de orçamento na ${storeName}${q.product_name ? ` referente a "${q.product_name}"` : ""}. Como posso ajudar?`;
                  const customerWa = whatsappLink(q.phone.startsWith("55") ? q.phone : `55${q.phone.replace(/\D/g, "")}`, replyMsg);
                  return (
                    <tr key={q.id}>
                      <td>
                        <Link href={adminHref(prefix, `/orcamentos/${q.id}`)} className="font-bold text-slate-900 hover:text-brand-700">
                          {q.name}
                        </Link>
                        {q.company && <p className="text-xs text-slate-500">{q.company}</p>}
                      </td>
                      <td>
                        <a
                          href={customerWa}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
                        >
                          <WhatsAppIcon className="h-3.5 w-3.5" /> {formatPhone(q.phone)}
                        </a>
                        {q.email && <p className="text-xs text-slate-500">{q.email}</p>}
                      </td>
                      <td className="max-w-xs">
                        <p className="truncate text-sm font-semibold text-slate-800">{quoteItemsLabel(items)}</p>
                        <p className="truncate text-xs text-slate-500">
                          {items.length > 1
                            ? `${items.length} itens · ${pieces} pçs`
                            : [
                                pieces ? `${pieces} pçs` : null,
                                items[0]?.color ? `Cor: ${items[0].color}` : null,
                                items[0] ? `Tam.: ${formatSizeGrid(items[0].sizes, ", ")}` : null,
                              ]
                                .filter(Boolean)
                                .join(" · ") || q.message || "—"}
                        </p>
                        {q.quote_number && <p className="font-mono text-[11px] text-slate-400">{quoteNumberOf(q)}</p>}
                      </td>
                      <td>
                        <QuoteStatusSelect id={q.id} status={q.status} />
                      </td>
                      <td className="text-xs whitespace-nowrap text-slate-500">{formatDate(q.created_at, true)}</td>
                      <td>
                        <QuoteRowActions id={q.id} name={q.name} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
