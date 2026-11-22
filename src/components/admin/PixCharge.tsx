"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { CheckCircle2, Copy, Loader2, QrCode, RotateCcw, Trash2 } from "lucide-react";
import { createPixCharge, setPixStatus } from "@/app/admin/actions/quotes";
import { WhatsAppIcon } from "@/components/icons";
import { formatMoney } from "@/lib/quote";
import type { QuotePayment } from "@/lib/types";
import { formatDate, whatsappLink } from "@/lib/utils";

interface Props {
  quoteId: string;
  quoteNumber: string;
  customerName: string;
  customerPhone: string;
  payment: QuotePayment | null;
  qrDataUrl: string | null;
  /** total atual dos itens (null = algum item sem valor) */
  currentTotal: number | null;
  defaultPercent: number;
  pixConfigured: boolean;
  settingsHref: string;
}

export function PixCharge(p: Props) {
  const [percent, setPercent] = useState(String(p.payment?.percent ?? p.defaultPercent));
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setError(null);
      const res = await fn();
      if (!res.ok) setError(res.error ?? "Erro.");
    });

  const pay = p.payment;
  const outdated = pay && p.currentTotal !== null && Math.abs(pay.total - p.currentTotal) > 0.009;

  const copy = async () => {
    if (!pay) return;
    try {
      await navigator.clipboard.writeText(pay.brcode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Não foi possível copiar. Selecione o código e copie manualmente.");
    }
  };

  const phone = p.customerPhone.replace(/\D/g, "");
  const waHref = pay
    ? whatsappLink(
        phone.startsWith("55") ? phone : `55${phone}`,
        `Olá, ${p.customerName}! Segue o PIX ${pay.percent < 100 ? `do sinal (${pay.percent}%)` : ""} do orçamento ${p.quoteNumber}: R$ ${formatMoney(pay.amount)}.\n\nPIX copia e cola:\n${pay.brcode}`,
      )
    : "#";

  return (
    <section className="card space-y-4 p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-extrabold">
          <QrCode className="h-5 w-5 text-brand-700" /> Pagamento via PIX
        </h2>
        {pay && (
          <span
            className={`badge ${pay.status === "pago" ? "bg-emerald-100 text-emerald-700 ring-emerald-200" : "bg-amber-100 text-amber-700 ring-amber-200"}`}
          >
            {pay.status === "pago" ? "Pago" : "Aguardando"}
          </span>
        )}
      </div>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 ring-1 ring-red-200">{error}</p>}

      {!p.pixConfigured ? (
        <p className="text-sm text-slate-600">
          Cadastre a chave PIX em{" "}
          <Link href={p.settingsHref} className="font-semibold text-brand-700 underline">
            Configurações
          </Link>{" "}
          para cobrar o sinal direto pelo orçamento.
        </p>
      ) : !pay ? (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">
            {p.currentTotal === null
              ? "Defina o valor unitário de todos os itens para gerar a cobrança."
              : `Total do orçamento: R$ ${formatMoney(p.currentTotal)}.`}
          </p>
          <div className="flex items-end gap-2">
            <div>
              <label className="label" htmlFor="pix-pct">Cobrar agora (%)</label>
              <input
                id="pix-pct"
                type="number"
                min={1}
                max={100}
                value={percent}
                onChange={(e) => setPercent(e.target.value)}
                className="input w-24"
              />
            </div>
            <button
              type="button"
              disabled={pending || p.currentTotal === null}
              onClick={() => run(() => createPixCharge(p.quoteId, Number(percent)))}
              className="btn btn-primary"
            >
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />} Gerar PIX
            </button>
          </div>
          {p.currentTotal !== null && Number(percent) > 0 && (
            <p className="text-xs text-slate-500">
              Valor da cobrança: <strong>R$ {formatMoney(Math.round(p.currentTotal * Number(percent)) / 100)}</strong>
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-slate-50 p-4 text-center">
            {p.qrDataUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- QR gerado no servidor em data URL
              <img src={p.qrDataUrl} alt={`QR Code PIX do orçamento ${p.quoteNumber}`} className="h-48 w-48 rounded-xl bg-white p-2 ring-1 ring-slate-200" />
            )}
            <p className="text-2xl font-black text-slate-900">R$ {formatMoney(pay.amount)}</p>
            <p className="text-xs text-slate-500">
              {pay.percent < 100 ? `Sinal de ${pay.percent}% de R$ ${formatMoney(pay.total)}` : "Valor integral"} · gerado em{" "}
              {formatDate(pay.created_at, true)}
              {pay.paid_at ? ` · pago em ${formatDate(pay.paid_at, true)}` : ""}
            </p>
          </div>

          {outdated && (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
              Os valores dos itens mudaram depois que este PIX foi gerado. Gere de novo para atualizar o valor.
            </p>
          )}

          <div>
            <label className="label" htmlFor="pix-code">PIX copia e cola</label>
            <textarea id="pix-code" readOnly rows={3} value={pay.brcode} className="input resize-none font-mono text-xs break-all" onFocus={(e) => e.currentTarget.select()} />
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={copy} className="btn btn-secondary">
              {copied ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />} {copied ? "Copiado!" : "Copiar código"}
            </button>
            <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp">
              <WhatsAppIcon className="h-4 w-4" /> Enviar ao cliente
            </a>
            {pay.status === "pendente" ? (
              <button type="button" disabled={pending} onClick={() => run(() => setPixStatus(p.quoteId, "pago"))} className="btn btn-primary sm:col-span-2">
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Confirmar pagamento recebido
              </button>
            ) : (
              <button type="button" disabled={pending} onClick={() => run(() => setPixStatus(p.quoteId, "pendente"))} className="btn btn-secondary sm:col-span-2">
                <RotateCcw className="h-4 w-4" /> Voltar para “aguardando”
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
            <button
              type="button"
              disabled={pending || p.currentTotal === null}
              onClick={() => run(() => createPixCharge(p.quoteId, pay.percent))}
              className="font-semibold text-brand-700 hover:underline"
            >
              Gerar novamente com os valores atuais
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (window.confirm("Remover a cobrança PIX deste orçamento?")) run(() => setPixStatus(p.quoteId, null));
              }}
              className="inline-flex items-center gap-1 font-semibold text-red-600 hover:underline"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remover
            </button>
          </div>
          <p className="text-xs text-slate-500">
            O PIX não confirma o pagamento sozinho: confira o extrato do banco antes de marcar como pago.
          </p>
        </div>
      )}
    </section>
  );
}
