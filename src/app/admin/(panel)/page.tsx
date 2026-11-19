import Link from "next/link";
import {
  ArrowRight,
  Eye,
  FolderTree,
  MessageSquareQuote,
  Package,
  Plus,
  Ruler,
  TrendingUp,
} from "lucide-react";
import { PageHeader } from "@/components/admin/ui";
import { ProductImage } from "@/components/ProductImage";
import { adminHref, getAdminPrefix } from "@/lib/admin-path";
import { createClient } from "@/lib/supabase/server";
import type { Product, QuoteRequest, QuoteStatus } from "@/lib/types";
import { QUOTE_STATUS, cn, formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const prefix = await getAdminPrefix();
  const supabase = await createClient();

  const [productsRes, categoriesRes, quotesRes, topProductsRes, recentQuotesRes] = await Promise.all([
    supabase.from("products").select("id, active, views"),
    supabase.from("categories").select("id, active"),
    supabase.from("quote_requests").select("id, status"),
    supabase
      .from("products")
      .select("id, name, slug, images, colors, views, active, category:categories(name)")
      .order("views", { ascending: false })
      .limit(5),
    supabase.from("quote_requests").select("*").order("created_at", { ascending: false }).limit(6),
  ]);

  const products = productsRes.data ?? [];
  const categories = categoriesRes.data ?? [];
  const quotes = quotesRes.data ?? [];
  const topProducts = (topProductsRes.data ?? []) as unknown as Product[];
  const recentQuotes = (recentQuotesRes.data ?? []) as QuoteRequest[];

  const activeProducts = products.filter((p) => p.active).length;
  const totalViews = products.reduce((sum, p) => sum + (p.views ?? 0), 0);
  const activeCategories = categories.filter((c) => c.active).length;
  const newQuotes = quotes.filter((q) => q.status === "novo").length;

  const statusCounts = (Object.keys(QUOTE_STATUS) as QuoteStatus[]).map((status) => ({
    status,
    count: quotes.filter((q) => q.status === status).length,
    ...QUOTE_STATUS[status],
  }));

  const maxViews = Math.max(1, ...topProducts.map((p) => p.views ?? 0));

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        description="Visão geral do catálogo, visualizações e pedidos de orçamento."
        actions={
          <>
            <Link href={adminHref(prefix, "/tabelas-de-medidas")} className="btn btn-secondary">
              <Ruler className="h-4 w-4" /> Tabelas de medidas
            </Link>
            <Link href={adminHref(prefix, "/produtos/novo")} className="btn btn-primary">
              <Plus className="h-4 w-4" /> Novo produto
            </Link>
          </>
        }
      />

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Produtos ativos",
            value: activeProducts,
            sub: `${products.length} cadastrados no total`,
            icon: Package,
            href: "/produtos",
            accent: "bg-brand-50 text-brand-700",
          },
          {
            label: "Novos orçamentos",
            value: newQuotes,
            sub: `${quotes.length} pedidos recebidos`,
            icon: MessageSquareQuote,
            href: "/orcamentos?status=novo",
            accent: "bg-sky-50 text-sky-700",
          },
          {
            label: "Categorias",
            value: activeCategories,
            sub: `${categories.length} cadastradas`,
            icon: FolderTree,
            href: "/categorias",
            accent: "bg-violet-50 text-violet-700",
          },
          {
            label: "Visualizações",
            value: totalViews.toLocaleString("pt-BR"),
            sub: "cliques em detalhes de produtos",
            icon: Eye,
            href: "/produtos",
            accent: "bg-emerald-50 text-emerald-700",
          },
        ].map(({ label, value, sub, icon: Icon, href, accent }) => (
          <Link key={label} href={adminHref(prefix, href)} className="card group p-5 transition hover:border-brand-200 hover:shadow-md">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{label}</p>
                <p className="mt-2 font-display text-3xl font-black text-slate-900">{value}</p>
                <p className="mt-1 text-xs text-slate-500">{sub}</p>
              </div>
              <span className={cn("flex h-11 w-11 items-center justify-center rounded-2xl", accent)}>
                <Icon className="h-5 w-5" />
              </span>
            </div>
          </Link>
        ))}
      </div>

      {/* Funil de orçamentos */}
      <section className="card p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold">Funil de orçamentos</h2>
          <Link href={adminHref(prefix, "/orcamentos")} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline">
            Gerenciar todos <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {statusCounts.map((s) => (
            <Link
              key={s.status}
              href={adminHref(prefix, `/orcamentos?status=${s.status}`)}
              className="rounded-xl border border-slate-200 p-3.5 transition hover:border-brand-200 hover:bg-slate-50"
            >
              <span className={cn("badge", s.className)}>{s.label}</span>
              <p className="mt-3 font-display text-2xl font-black text-slate-900">{s.count}</p>
            </Link>
          ))}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        {/* Orçamentos recentes */}
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h2 className="text-base font-extrabold">Últimos pedidos de orçamento</h2>
            <Link href={adminHref(prefix, "/orcamentos")} className="text-xs font-semibold text-brand-700 hover:underline">
              Ver todos
            </Link>
          </div>
          {recentQuotes.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Nenhum pedido de orçamento recebido ainda.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Cliente</th>
                    <th>Produto</th>
                    <th>Status</th>
                    <th>Data</th>
                  </tr>
                </thead>
                <tbody>
                  {recentQuotes.map((q) => (
                    <tr key={q.id}>
                      <td>
                        <Link href={adminHref(prefix, `/orcamentos/${q.id}`)} className="font-semibold text-slate-900 hover:text-brand-700">
                          {q.name}
                        </Link>
                        <p className="text-xs text-slate-500">{q.company || q.phone}</p>
                      </td>
                      <td className="text-xs text-slate-600">
                        {q.product_name || "Orçamento geral"}
                        {q.quantity ? ` (${q.quantity} pçs)` : ""}
                      </td>
                      <td>
                        <span className={cn("badge", QUOTE_STATUS[q.status].className)}>{QUOTE_STATUS[q.status].label}</span>
                      </td>
                      <td className="text-xs whitespace-nowrap text-slate-500">{formatDate(q.created_at, true)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Produtos mais vistos */}
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <TrendingUp className="h-4 w-4 text-brand-700" /> Produtos mais vistos
            </h2>
            <Link href={adminHref(prefix, "/produtos")} className="text-xs font-semibold text-brand-700 hover:underline">
              Ver catálogo
            </Link>
          </div>
          {topProducts.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Cadastre produtos para acompanhar visualizações.</p>
          ) : (
            <ul className="divide-y divide-slate-100 p-2">
              {topProducts.map((p) => {
                const pct = Math.round(((p.views ?? 0) / maxViews) * 100);
                return (
                  <li key={p.id}>
                    <Link href={adminHref(prefix, `/produtos/${p.id}`)} className="flex items-center gap-3 rounded-xl p-3 transition hover:bg-slate-50">
                      <ProductImage
                        src={p.images?.[0]}
                        alt={p.name}
                        color={p.colors?.[0]?.hex}
                        className="h-12 w-12 shrink-0 rounded-xl"
                        sizes="48px"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-slate-900">{p.name}</p>
                          <span className="text-xs font-bold text-slate-700">{p.views ?? 0}</span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-brand-700" style={{ width: `${Math.max(4, pct)}%` }} />
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
