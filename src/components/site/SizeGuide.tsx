import { Ruler } from "lucide-react";
import type { SizeChart } from "@/lib/types";

export function SizeGuide({ chart }: { chart: SizeChart }) {
  const hasChart = chart.columns.length > 0 && chart.rows.length > 0;

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-3 border-b border-slate-100 bg-white px-6 py-5">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-700 text-white">
          <Ruler className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-xl font-extrabold">Tabela de medidas</h2>
          <p className="text-sm text-slate-500">Medidas aproximadas da peça, em centímetros (± 2 cm).</p>
        </div>
      </div>

      {hasChart ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-brand-700 text-white">
                <th className="px-5 py-3 text-left font-bold">Tamanho</th>
                {chart.columns.map((c) => (
                  <th key={c} className="px-5 py-3 text-center font-bold whitespace-nowrap">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {chart.rows.map((row, i) => (
                <tr key={`${row.size}-${i}`} className="border-t border-slate-100 even:bg-slate-50 hover:bg-brand-50">
                  <td className="px-5 py-3 font-display font-extrabold text-brand-800">{row.size}</td>
                  {chart.columns.map((_, ci) => (
                    <td key={ci} className="px-5 py-3 text-center font-medium text-slate-700">{row.values[ci] || "—"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="px-6 py-8 text-sm text-slate-500">Tabela de medidas sob consulta. Fale com a gente pelo WhatsApp.</p>
      )}

      <div className="grid items-center gap-6 border-t border-slate-100 bg-white p-6 sm:grid-cols-[160px_1fr]">
        <svg viewBox="0 0 200 200" className="mx-auto h-36 w-36" aria-label="Como medir">
          <path
            d="M70 30 L50 36 L18 62 L34 92 L52 82 L52 172 L148 172 L148 82 L166 92 L182 62 L150 36 L130 30 C 126 44, 114 52, 100 52 C 86 52, 74 44, 70 30 Z"
            fill="#f5f5f5"
            stroke="#111111"
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <line x1="54" y1="92" x2="146" y2="92" stroke="#111111" strokeWidth={3} strokeDasharray="6 4" />
          <text x="100" y="86" textAnchor="middle" fontSize="16" fontWeight="800" fill="#111111">A</text>
          <line x1="122" y1="46" x2="122" y2="168" stroke="#525252" strokeWidth={3} strokeDasharray="6 4" />
          <text x="132" y="130" fontSize="16" fontWeight="800" fill="#525252">B</text>
          <line x1="152" y1="40" x2="176" y2="62" stroke="#A3A3A3" strokeWidth={3} strokeDasharray="5 4" />
          <text x="170" y="46" fontSize="14" fontWeight="800" fill="#A3A3A3">C</text>
        </svg>
        <div className="space-y-2 text-sm text-slate-600">
          <p className="font-bold text-slate-900">Como medir</p>
          <p><strong className="text-brand-700">A · Largura:</strong> de uma axila à outra, com a peça esticada sobre uma superfície plana.</p>
          <p><strong className="text-neutral-600">B · Altura:</strong> do ponto mais alto do ombro até a barra.</p>
          <p><strong className="text-amber-600">C · Manga:</strong> da costura do ombro até a ponta da manga.</p>
          <p className="text-xs text-slate-500">Dica: compare com uma peça que você já usa e gosta do caimento.</p>
        </div>
      </div>
    </div>
  );
}
