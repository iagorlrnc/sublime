import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, Calendar, Download, FileText, Hash, IdCard, Mail, MapPin, Package, Phone, Ruler, User } from "lucide-react";
import QRCode from "qrcode";
import { PixCharge } from "@/components/admin/PixCharge";
import { QuoteEditForm, QuoteItemsEditor } from "@/components/admin/QuoteComponents";
import { getCurrentCompany, getCurrentSettings } from "@/lib/auth";
import { DEMO_SETTINGS } from "@/lib/demo-data";
import { PageHeader } from "@/components/admin/ui";
import { WhatsAppIcon } from "@/components/icons";
import { adminHref, getAdminPrefix } from "@/lib/admin-path";
import { formatDocument, quoteItemsLabel, quoteItemsOf, quoteNumberOf, quoteTotals } from "@/lib/quote";
import { createClient } from "@/lib/supabase/server";
import type { QuoteRequest } from "@/lib/types";
import { formatDate, formatPhone, whatsappLink } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;

const DELIVERY_LABEL = { retirada: "Retirada na loja", envio: "Envio" } as const;

export default async function QuoteDetailPage({ params }: { params: Params }) {
  const { id } = await params;
  const prefix = await getAdminPrefix();
  const supabase = await createClient();
  const { data } = await supabase.from("quote_requests").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();

  const q = data as QuoteRequest;
  const items = quoteItemsOf(q);
  const settings = (await getCurrentSettings()) ?? DEMO_SETTINGS;
  const payment = q.payment ?? null;
  const qrDataUrl = payment ? await QRCode.toDataURL(payment.brcode, { margin: 1, width: 360, errorCorrectionLevel: "M" }) : null;
  const hasDetailedItems = Array.isArray(q.items) && q.items.length > 0;
  const number = quoteNumberOf(q);
  const prefs = q.preferences ?? {};
  const phoneDigits = q.phone.replace(/\D/g, "");
  const waHref = whatsappLink(
    phoneDigits.startsWith("55") ? phoneDigits : `55${phoneDigits}`,
    `Olá, ${q.name}! Aqui é da ${settings.store_name}, recebemos seu pedido de orçamento ${number}${items.length ? ` (${quoteItemsLabel(items)})` : ""}.`,
  );
  const docHref = (format: "pdf" | "docx") => adminHref(prefix, `/api/orcamentos/${q.id}/documento?formato=${format}${format === "pdf" ? "&download=1" : ""}`);

  const customerFields = [
    { icon: User, label: "Contato", value: q.name },
    { icon: Phone, label: "WhatsApp / Telefone", value: formatPhone(q.phone) },
    { icon: Mail, label: "E-mail", value: q.email || "Não informado" },
    { icon: IdCard, label: "CPF / CNPJ", value: q.document ? formatDocument(q.document) : "Não informado" },
    { icon: Building2, label: "Empresa / Razão social", value: q.company || "Não informada" },
    { icon: MapPin, label: "Endereço", value: [q.address, q.city].filter(Boolean).join(" · ") || "Não informado" },
    { icon: Calendar, label: "Data", value: formatDate(q.created_at, true) },
    { icon: Hash, label: "Orçamento nº", value: number },
  ];

  const prefRows = [
    { label: "Personalização", value: [...(prefs.customization ?? []), prefs.customization_other].filter(Boolean).join(", ") },
    { label: "Pagamento preferido", value: (prefs.payment_methods ?? []).join(", ") },
    { label: "Entrega", value: prefs.delivery ? DELIVERY_LABEL[prefs.delivery] : "" },
  ].filter((r) => r.value);

  return (
    <div className="space-y-6">
      <Link href={adminHref(prefix, "/orcamentos")} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-brand-700">
        <ArrowLeft className="h-4 w-4" /> Voltar aos orçamentos
      </Link>

      <PageHeader
        title={q.company ? `${q.company} — ${q.name}` : q.name}
        description={`Orçamento ${number} · Recebido em ${formatDate(q.created_at, true)} · Origem: ${q.source}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <a href={docHref("pdf")} className="btn btn-primary">
              <Download className="h-4 w-4" /> PDF
            </a>
            <a href={docHref("docx")} className="btn btn-secondary">
              <FileText className="h-4 w-4" /> Word
            </a>
            <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp">
              <WhatsAppIcon className="h-4 w-4" /> Responder
            </a>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr] [&>*]:min-w-0">
        <div className="space-y-6">
          <section className="card p-5 sm:p-6">
            <h2 className="text-lg font-extrabold">Dados do cliente</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              {customerFields.map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex min-w-0 items-start gap-3">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
                  <div className="min-w-0">
                    <dt className="text-xs font-semibold text-slate-500 uppercase">{label}</dt>
                    <dd className="font-semibold break-words text-slate-900">{value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </section>

          <section className="card space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-extrabold">
                <Package className="h-5 w-5 text-brand-700" /> Itens do orçamento ({items.length})
              </h2>
              {!hasDetailedItems && <span className="badge bg-slate-100 text-slate-600 ring-slate-200">Pedido de item único</span>}
            </div>

            {items.length > 0 ? (
              <QuoteItemsEditor quoteId={q.id} items={items} editable={hasDetailedItems} />
            ) : (
              <p className="text-sm text-slate-500">Orçamento geral, sem produto específico.</p>
            )}

            {!hasDetailedItems && (q.product_name || q.sizes) && (
              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                <Ruler className="h-3.5 w-3.5" /> Pedidos antigos guardam produto, quantidade e tamanhos como texto livre.
              </p>
            )}

            {prefRows.length > 0 && (
              <dl className="grid gap-3 sm:grid-cols-3">
                {prefRows.map((r) => (
                  <div key={r.label} className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-xs font-semibold text-slate-500 uppercase">{r.label}</dt>
                    <dd className="mt-1 text-sm font-bold text-slate-900">{r.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Observações do cliente</p>
              <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm break-words whitespace-pre-wrap text-slate-700">
                {q.message || "Nenhuma mensagem adicional."}
              </div>
            </div>
          </section>
        </div>

        <div className="space-y-6">
          {(await getCurrentCompany())?.plan?.features?.pix !== false && (
          <PixCharge
            quoteId={q.id}
            quoteNumber={number}
            customerName={q.name}
            customerPhone={q.phone}
            payment={payment}
            qrDataUrl={qrDataUrl}
            currentTotal={quoteTotals(items).subtotal}
            defaultPercent={settings.pix_deposit_pct ?? 50}
            pixConfigured={Boolean(settings.pix_key && settings.pix_name && settings.pix_city)}
            settingsHref={adminHref(prefix, "/configuracoes")}
          />
          )}
          <QuoteEditForm quote={q} />
        </div>
      </div>
    </div>
  );
}
