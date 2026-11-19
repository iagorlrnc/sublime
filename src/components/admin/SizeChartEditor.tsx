"use client";

import { Plus, Trash2, Wand2 } from "lucide-react";
import type { SizeChart, SizeChartTemplate } from "@/lib/types";

interface Props {
  value: SizeChart;
  onChange: (chart: SizeChart) => void;
  templates?: SizeChartTemplate[];
  onApplySizes?: (sizes: string[]) => void;
}

const PRESET_STANDARD: SizeChart = {
  columns: ["Largura (cm)", "Altura (cm)", "Manga (cm)"],
  rows: [
    { size: "P", values: ["50", "70", "20"] },
    { size: "M", values: ["53", "72", "21"] },
    { size: "G", values: ["56", "74", "22"] },
    { size: "GG", values: ["59", "76", "23"] },
    { size: "XG", values: ["62", "78", "24"] },
  ],
};

export function SizeChartEditor({ value, onChange, templates = [], onApplySizes }: Props) {
  const columns = value.columns ?? [];
  const rows = value.rows ?? [];

  const updateColumn = (idx: number, name: string) => {
    const next = [...columns];
    next[idx] = name;
    onChange({ columns: next, rows });
  };

  const addColumn = () => {
    onChange({
      columns: [...columns, `Medida ${columns.length + 1} (cm)`],
      rows: rows.map((r) => ({ ...r, values: [...r.values, ""] })),
    });
  };

  const removeColumn = (idx: number) => {
    onChange({
      columns: columns.filter((_, i) => i !== idx),
      rows: rows.map((r) => ({ ...r, values: r.values.filter((_, i) => i !== idx) })),
    });
  };

  const addRow = () => {
    const nextCols = columns.length ? columns : ["Largura (cm)", "Altura (cm)"];
    onChange({
      columns: nextCols,
      rows: [...rows, { size: "", values: nextCols.map(() => "") }],
    });
  };

  const updateRowSize = (idx: number, size: string) => {
    const next = rows.map((r, i) => (i === idx ? { ...r, size } : r));
    onChange({ columns, rows: next });
  };

  const updateCell = (rowIdx: number, colIdx: number, val: string) => {
    const next = rows.map((r, i) => {
      if (i !== rowIdx) return r;
      const values = [...r.values];
      while (values.length < columns.length) values.push("");
      values[colIdx] = val;
      return { ...r, values };
    });
    onChange({ columns, rows: next });
  };

  const removeRow = (idx: number) => {
    onChange({ columns, rows: rows.filter((_, i) => i !== idx) });
  };

  const applyTemplate = (templateId: string) => {
    if (!templateId) return;
    if (templateId === "__preset__") {
      onChange(structuredClone(PRESET_STANDARD));
      onApplySizes?.(PRESET_STANDARD.rows.map((r) => r.size));
      return;
    }
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    onChange(structuredClone(tpl.chart));
    onApplySizes?.(tpl.chart.rows.map((r) => r.size).filter(Boolean));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <select
            defaultValue=""
            onChange={(e) => {
              applyTemplate(e.target.value);
              e.target.value = "";
            }}
            className="input w-auto py-1.5 text-xs"
            aria-label="Carregar modelo de medidas"
          >
            <option value="">Carregar modelo salvo...</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
            <option value="__preset__">Padrão camiseta (P ao XG)</option>
          </select>
          {onApplySizes && rows.length > 0 && (
            <button
              type="button"
              onClick={() => onApplySizes(rows.map((r) => r.size.trim()).filter(Boolean))}
              className="btn btn-ghost btn-sm"
              title="Copiar os tamanhos da tabela para os botões de seleção do produto"
            >
              <Wand2 className="h-3.5 w-3.5" /> Sincronizar tamanhos
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={addColumn} className="btn btn-secondary btn-sm">
            <Plus className="h-3.5 w-3.5" /> Coluna
          </button>
          <button type="button" onClick={addRow} className="btn btn-secondary btn-sm">
            <Plus className="h-3.5 w-3.5" /> Tamanho
          </button>
        </div>
      </div>

      {columns.length === 0 && rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
          Nenhuma medida cadastrada. Carregue um modelo acima ou clique em <strong>+ Tamanho</strong> para começar.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50">
                <th className="w-28 px-3 py-2.5 text-left text-xs font-bold text-slate-600 uppercase">Tamanho</th>
                {columns.map((col, ci) => (
                  <th key={ci} className="min-w-36 px-2 py-2">
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={col}
                        onChange={(e) => updateColumn(ci, e.target.value)}
                        className="input py-1.5 text-xs font-semibold"
                        placeholder="Ex.: Largura (cm)"
                      />
                      <button
                        type="button"
                        onClick={() => removeColumn(ci)}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Remover coluna"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </th>
                ))}
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr key={ri} className="border-t border-slate-100">
                  <td className="px-3 py-2">
                    <input
                      type="text"
                      value={row.size}
                      onChange={(e) => updateRowSize(ri, e.target.value)}
                      className="input py-1.5 font-bold uppercase"
                      placeholder="M"
                    />
                  </td>
                  {columns.map((_, ci) => (
                    <td key={ci} className="px-2 py-2">
                      <input
                        type="text"
                        value={row.values[ci] ?? ""}
                        onChange={(e) => updateCell(ri, ci, e.target.value)}
                        className="input py-1.5 text-center"
                        placeholder="00"
                      />
                    </td>
                  ))}
                  <td className="px-2 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => removeRow(ri)}
                      className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      title="Remover linha"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
