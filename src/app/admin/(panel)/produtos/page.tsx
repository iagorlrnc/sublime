import Link from "next/link";
import { Package, Plus, Search } from "lucide-react";
import { ProductActiveToggle, ProductFeaturedToggle, ProductRowActions } from "@/components/admin/ProductRowActions";
import { EmptyState, PageHeader } from "@/components/admin/ui";
import { ProductImage } from "@/components/ProductImage";
import { adminHref, getAdminPrefix } from "@/lib/admin-path";
import { createClient } from "@/lib/supabase/server";
import { getCurrentCompany } from "@/lib/auth";
import { tenantUrl } from "@/lib/tenant";
import type { Category, Product } from "@/lib/types";
import { formatPrice } from "@/lib/utils";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ busca?: string; categoria?: string; status?: string }>;

export default async function AdminProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const { busca, categoria, status } = await searchParams;
  const prefix = await getAdminPrefix();
  const supabase = await createClient();

  let query = supabase
    .from("products")
    .select("*, category:categories(id, name, slug)")
    .order("sort_order")
    .order("created_at", { ascending: false });

  if (categoria) query = query.eq("category_id", categoria);
  if (status === "ativos") query = query.eq("active", true);
  if (status === "inativos") query = query.eq("active", false);
  if (status === "destaques") query = query.eq("featured", true);
  if (busca) {
    const clean = busca.replace(/[%,()]/g, " ");
    query = query.or(`name.ilike.%${clean}%,slug.ilike.%${clean}%`);
  }

  const [{ data: productsData }, { data: categoriesData }] = await Promise.all([
    query,
    supabase.from("categories").select("id, name").order("sort_order").order("name"),
  ]);

  const products = (productsData ?? []) as unknown as Product[];
  const categories = (categoriesData ?? []) as Pick<Category, "id" | "name">[];
  const company = await getCurrentCompany();
  const siteUrl = company ? tenantUrl(company.slug) : "/";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Produtos"
        description={`${products.length} ${products.length === 1 ? "produto listado" : "produtos listados"}`}
        actions={
          <Link href={adminHref(prefix, "/produtos/novo")} className="btn btn-primary">
            <Plus className="h-4 w-4" /> Novo produto
          </Link>
        }
      />

      {/* Filtros */}
      <form className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input name="busca" defaultValue={busca ?? ""} placeholder="Buscar por nome ou slug..." className="input pl-10" />
        </div>
        <select name="categoria" defaultValue={categoria ?? ""} className="input sm:w-52">
          <option value="">Todas as categorias</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select name="status" defaultValue={status ?? ""} className="input sm:w-44">
          <option value="">Todos os status</option>
          <option value="ativos">Apenas ativos</option>
          <option value="inativos">Rascunhos / inativos</option>
          <option value="destaques">Em destaque</option>
        </select>
        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary btn-sm px-4 py-2.5">Filtrar</button>
          {(busca || categoria || status) && (
            <Link href={adminHref(prefix, "/produtos")} className="btn btn-ghost btn-sm px-3 py-2.5">Limpar</Link>
          )}
        </div>
      </form>

      {/* Tabela */}
      <div className="card overflow-hidden">
        {products.length === 0 ? (
          <EmptyState
            icon={<Package className="h-7 w-7" />}
            title="Nenhum produto encontrado"
            description="Cadastre o primeiro produto ou ajuste os filtros acima."
            action={
              <Link href={adminHref(prefix, "/produtos/novo")} className="btn btn-primary">
                <Plus className="h-4 w-4" /> Cadastrar produto
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Produto</th>
                  <th>Categoria</th>
                  <th>Preço</th>
                  <th>Tamanhos</th>
                  <th className="text-center">Vistos</th>
                  <th className="text-center">Destaque</th>
                  <th className="text-center">Ativo</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <ProductImage
                          src={p.images?.[0]}
                          alt={p.name}
                          color={p.colors?.[0]?.hex}
                          className="h-12 w-12 shrink-0 rounded-xl"
                          sizes="48px"
                        />
                        <div>
                          <Link href={adminHref(prefix, `/produtos/${p.id}`)} className="font-bold text-slate-900 hover:text-brand-700">
                            {p.name}
                          </Link>
                          <p className="font-mono text-xs text-slate-400">/{p.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="text-xs font-medium text-slate-600">{p.category?.name ?? "—"}</td>
                    <td className="font-semibold whitespace-nowrap text-slate-800">
                      {formatPrice(p.price) ?? <span className="text-xs font-normal text-slate-500">Sob consulta</span>}
                    </td>
                    <td>
                      <div className="flex max-w-44 flex-wrap gap-1">
                        {(p.sizes ?? []).slice(0, 5).map((s) => (
                          <span key={s} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-700">
                            {s}
                          </span>
                        ))}
                        {(p.sizes ?? []).length > 5 && (
                          <span className="text-[11px] text-slate-400">+{p.sizes.length - 5}</span>
                        )}
                      </div>
                    </td>
                    <td className="text-center text-xs font-semibold text-slate-600">{p.views ?? 0}</td>
                    <td className="text-center">
                      <ProductFeaturedToggle id={p.id} featured={p.featured} />
                    </td>
                    <td className="text-center">
                      <ProductActiveToggle id={p.id} active={p.active} />
                    </td>
                    <td>
                      <ProductRowActions id={p.id} slug={p.slug} name={p.name} siteUrl={siteUrl} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
