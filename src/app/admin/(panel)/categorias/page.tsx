import Link from "next/link";
import { FolderTree, Plus } from "lucide-react";
import { CategoryActiveToggle, CategoryRowActions } from "@/components/admin/RowControls";
import { EmptyState, PageHeader } from "@/components/admin/ui";
import { ProductImage } from "@/components/ProductImage";
import { adminHref, getAdminPrefix } from "@/lib/admin-path";
import { createClient } from "@/lib/supabase/server";
import type { Category } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  const prefix = await getAdminPrefix();
  const supabase = await createClient();
  const [{ data: categories }, { data: products }] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order").order("name"),
    supabase.from("products").select("category_id"),
  ]);

  const counts = new Map<string, number>();
  for (const p of products ?? []) {
    if (p.category_id) counts.set(p.category_id, (counts.get(p.category_id) ?? 0) + 1);
  }

  const list = (categories ?? []) as Category[];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categorias"
        description="Organize as linhas de produtos exibidas na página inicial e nos filtros do catálogo."
        actions={
          <Link href={adminHref(prefix, "/categorias/nova")} className="btn btn-primary">
            <Plus className="h-4 w-4" /> Nova categoria
          </Link>
        }
      />

      <div className="card overflow-hidden">
        {list.length === 0 ? (
          <EmptyState
            icon={<FolderTree className="h-7 w-7" />}
            title="Nenhuma categoria cadastrada"
            description="Crie categorias como Camisetas Personalizadas, Uniformes Esportivos e Pesca."
            action={
              <Link href={adminHref(prefix, "/categorias/nova")} className="btn btn-primary">
                <Plus className="h-4 w-4" /> Criar categoria
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Categoria</th>
                  <th>Produtos</th>
                  <th className="text-center">Ordem</th>
                  <th className="text-center">Ativa</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <ProductImage src={c.image_url} alt={c.name} className="h-12 w-12 shrink-0 rounded-xl" sizes="48px" />
                        <div>
                          <Link href={adminHref(prefix, `/categorias/${c.id}`)} className="font-bold text-slate-900 hover:text-brand-700">
                            {c.name}
                          </Link>
                          <p className="font-mono text-xs text-slate-400">/{c.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="text-sm font-semibold text-slate-700">{counts.get(c.id) ?? 0}</td>
                    <td className="text-center text-sm text-slate-500">{c.sort_order}</td>
                    <td className="text-center">
                      <CategoryActiveToggle id={c.id} active={c.active} />
                    </td>
                    <td>
                      <CategoryRowActions id={c.id} name={c.name} />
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
