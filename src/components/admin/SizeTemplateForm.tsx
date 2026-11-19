"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { saveSizeTemplate } from "@/app/admin/actions/size-templates";
import { SizeChartEditor } from "@/components/admin/SizeChartEditor";
import { FormMessage, SubmitButton } from "@/components/admin/ui";
import { useAdminPrefix } from "@/lib/admin-prefix";
import type { ActionResult, SizeChart, SizeChartTemplate } from "@/lib/types";

const DEFAULT_CHART: SizeChart = {
  columns: ["Largura (cm)", "Altura (cm)", "Manga (cm)"],
  rows: [
    { size: "P", values: ["50", "70", "20"] },
    { size: "M", values: ["53", "72", "21"] },
    { size: "G", values: ["56", "74", "22"] },
    { size: "GG", values: ["59", "76", "23"] },
    { size: "XG", values: ["62", "78", "24"] },
  ],
};

export function SizeTemplateForm({ template }: { template?: SizeChartTemplate | null }) {
  const prefix = useAdminPrefix();
  const [state, action] = useActionState<ActionResult | null, FormData>(saveSizeTemplate, null);
  const [chart, setChart] = useState<SizeChart>(template?.chart ?? DEFAULT_CHART);

  return (
    <form action={action} className="max-w-4xl space-y-6">
      {template?.id && <input type="hidden" name="id" value={template.id} />}
      <input type="hidden" name="chart_json" value={JSON.stringify(chart)} />

      <Link href={`${prefix}/tabelas-de-medidas`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-brand-700">
        <ArrowLeft className="h-4 w-4" /> Voltar às tabelas de medidas
      </Link>

      <FormMessage state={state} />

      <div className="card space-y-5 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="st-name">Nome do modelo *</label>
            <input
              id="st-name"
              name="name"
              required
              defaultValue={template?.name ?? ""}
              className="input"
              placeholder="Ex.: Camiseta Tradicional Adulto"
            />
          </div>
          <div>
            <label className="label" htmlFor="st-desc">Descrição</label>
            <input
              id="st-desc"
              name="description"
              defaultValue={template?.description ?? ""}
              className="input"
              placeholder="Ex.: Modelagem unissex PP ao XGG"
            />
          </div>
        </div>

        <div>
          <p className="label">Grade de medidas</p>
          <SizeChartEditor value={chart} onChange={setChart} />
        </div>
      </div>

      <div className="flex justify-end gap-3">
        <Link href={`${prefix}/tabelas-de-medidas`} className="btn btn-secondary">Cancelar</Link>
        <SubmitButton>{template ? "Salvar alterações" : "Criar modelo"}</SubmitButton>
      </div>
    </form>
  );
}
