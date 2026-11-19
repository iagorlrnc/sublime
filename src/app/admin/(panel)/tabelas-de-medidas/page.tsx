import Link from "next/link";
import { Plus, Ruler } from "lucide-react";
import { SizeTemplateRowActions } from "@/components/admin/RowControls";
import { EmptyState, PageHeader } from "@/components/admin/ui";
import { adminHref, getAdminPrefix } from "@/lib/admin-path";
import { createClient } from "@/lib/supabase/server";
import type { SizeChartTemplate } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function SizeTemplatesPage() {
  const prefix = await getAdminPrefix();
  const supabase = await createClient();
  const { data } = await supabase.from("size_chart_templates").select("*").order("name");
  const list = (data ?? []) as SizeChartTemplate[];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tabelas de medidas"
        description="Crie modelos reutilizáveis (Camiseta, Polo, Pesca, Esportivo, Infantil) para aplicar em segundos ao cadastrar produtos."
        actions={
          <Link href={adminHref(prefix, "/tabelas-de-medidas/nova")} className="btn btn-primary">
            <Plus className="h-4 w-4" /> Novo modelo
          </Link>
        }
      />

      {list.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<Ruler className="h-7 w-7" />}
            title="Nenhum modelo de medidas salvo"
            description="Salve suas grades padrão para agilizar o cadastro de novos produtos."
            action={
              <Link href={adminHref(prefix, "/tabelas-de-medidas/nova")} className="btn btn-primary">
                <Plus className="h-4 w-4" /> Criar modelo
              </Link>
            }
          />
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {list.map((t) => (
            <div key={t.id} className="card flex flex-col overflow-hidden">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
                <div>
                  <Link href={adminHref(prefix, `/tabelas-de-medidas/${t.id}`)} className="text-base font-extrabold text-slate-900 hover:text-brand-700">
                    {t.name}
                  </Link>
                  {t.description && <p className="mt-0.5 text-xs text-slate-500">{t.description}</p>}
                </div>
                <SizeTemplateRowActions id={t.id} name={t.name} />
              </div>
              <div className="overflow-x-auto p-4">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-slate-500">
                      <th className="px-2 py-1.5 text-left font-bold">Tam.</th>
                      {(t.chart?.columns ?? []).map((c) => (
                        <th key={c} className="px-2 py-1.5 text-center font-semibold">{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(t.chart?.rows ?? []).slice(0, 6).map((r, i) => (
                      <tr key={i} className="border-t border-slate-100">
                        <td className="px-2 py-1.5 font-bold text-brand-700">{r.size}</td>
                        {(t.chart?.columns ?? []).map((_, ci) => (
                          <td key={ci} className="px-2 py-1.5 text-center text-slate-600">{r.values[ci] || "—"}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {(t.chart?.rows?.length ?? 0) > 6 && (
                  <p className="mt-2 text-center text-[11px] text-slate-400">
                    + {t.chart.rows.length - 6} tamanhos — clique em editar para ver todos
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
