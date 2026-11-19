import Link from "next/link";
import { Images, Plus } from "lucide-react";
import { BannerActiveToggle, BannerRowActions } from "@/components/admin/RowControls";
import { EmptyState, PageHeader } from "@/components/admin/ui";
import { adminHref, getAdminPrefix } from "@/lib/admin-path";
import { createClient } from "@/lib/supabase/server";
import type { Banner } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function BannersPage() {
  const prefix = await getAdminPrefix();
  const supabase = await createClient();
  const { data } = await supabase.from("banners").select("*").order("sort_order").order("created_at", { ascending: false });
  const list = (data ?? []) as Banner[];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Banners da página inicial"
        description="Quando há ao menos 1 banner ativo, ele é exibido em carrossel no topo do site. Sem banners ativos, o hero padrão é exibido."
        actions={
          <Link href={adminHref(prefix, "/banners/novo")} className="btn btn-primary">
            <Plus className="h-4 w-4" /> Novo banner
          </Link>
        }
      />

      <div className="card overflow-hidden">
        {list.length === 0 ? (
          <EmptyState
            icon={<Images className="h-7 w-7" />}
            title="Nenhum banner cadastrado"
            description="Adicione banners promocionais ou sazonais para o carrossel da página inicial."
            action={
              <Link href={adminHref(prefix, "/banners/novo")} className="btn btn-primary">
                <Plus className="h-4 w-4" /> Criar banner
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Banner</th>
                  <th>Botão</th>
                  <th className="text-center">Ordem</th>
                  <th className="text-center">Ativo</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {list.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-200">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={b.image_url || "/images/hero.png"} alt={b.title} className="h-full w-full object-cover" />
                        </div>
                        <div>
                          <Link href={adminHref(prefix, `/banners/${b.id}`)} className="font-bold text-slate-900 hover:text-brand-700">
                            {b.title}
                          </Link>
                          {b.subtitle && <p className="line-clamp-1 max-w-md text-xs text-slate-500">{b.subtitle}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="text-xs text-slate-600">
                      {b.button_label ? (
                        <>
                          <span className="font-semibold">{b.button_label}</span>
                          {b.button_link && <span className="block font-mono text-slate-400">{b.button_link}</span>}
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="text-center text-sm text-slate-500">{b.sort_order}</td>
                    <td className="text-center">
                      <BannerActiveToggle id={b.id} active={b.active} />
                    </td>
                    <td>
                      <BannerRowActions id={b.id} title={b.title} />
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
