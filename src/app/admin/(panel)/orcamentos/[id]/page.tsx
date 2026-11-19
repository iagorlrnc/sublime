import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, Calendar, Mail, Package, Phone, Ruler } from "lucide-react";
import { QuoteEditForm } from "@/components/admin/QuoteComponents";
import { PageHeader } from "@/components/admin/ui";
import { WhatsAppIcon } from "@/components/icons";
import { adminHref, getAdminPrefix } from "@/lib/admin-path";
import { createClient } from "@/lib/supabase/server";
import type { QuoteRequest } from "@/lib/types";
import { formatDate, formatPhone, whatsappLink } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;

export default async function QuoteDetailPage({ params }: { params: Params }) {
  const { id } = await params;
  const prefix = await getAdminPrefix();
  const supabase = await createClient();
  const { data } = await supabase.from("quote_requests").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();

  const q = data as QuoteRequest;
  const phoneDigits = q.phone.replace(/\D/g, "");
  const waHref = whatsappLink(
    phoneDigits.startsWith("55") ? phoneDigits : `55${phoneDigits}`,
    `Olá, ${q.name}! Aqui é da 63 Uniformes, recebemos seu pedido de orçamento${q.product_name ? ` para "${q.product_name}"` : ""}.`,
  );

  return (
    <div className="space-y-6">
      <Link href={adminHref(prefix, "/orcamentos")} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-brand-700">
        <ArrowLeft className="h-4 w-4" /> Voltar aos orçamentos
      </Link>

      <PageHeader
        title={q.name}
        description={`Recebido em ${formatDate(q.created_at, true)} · Origem: ${q.source}`}
        actions={
          <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp">
            <WhatsAppIcon className="h-4 w-4" /> Responder no WhatsApp
          </a>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="text-lg font-extrabold">Dados do cliente</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-4 w-4 text-brand-700" />
                <div>
                  <dt className="text-xs font-semibold text-slate-500 uppercase">WhatsApp / Telefone</dt>
                  <dd className="font-semibold text-slate-900">{formatPhone(q.phone)}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 text-brand-700" />
                <div>
                  <dt className="text-xs font-semibold text-slate-500 uppercase">E-mail</dt>
                  <dd className="font-semibold text-slate-900">{q.email || "Não informado"}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Building2 className="mt-0.5 h-4 w-4 text-brand-700" />
                <div>
                  <dt className="text-xs font-semibold text-slate-500 uppercase">Empresa / Equipe</dt>
                  <dd className="font-semibold text-slate-900">{q.company || "Não informada"}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Calendar className="mt-0.5 h-4 w-4 text-brand-700" />
                <div>
                  <dt className="text-xs font-semibold text-slate-500 uppercase">Data</dt>
                  <dd className="font-semibold text-slate-900">{formatDate(q.created_at, true)}</dd>
                </div>
              </div>
            </dl>
          </section>

          <section className="card space-y-4 p-6">
            <h2 className="text-lg font-extrabold">Detalhes do pedido</h2>
            <dl className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-4">
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 uppercase">
                  <Package className="h-3.5 w-3.5" /> Produto
                </dt>
                <dd className="mt-1 font-bold text-slate-900">
                  {q.product_id ? (
                    <Link href={`/produtos/${q.product_id}`} className="text-brand-700 hover:underline">
                      {q.product_name || "Ver produto"}
                    </Link>
                  ) : (
                    q.product_name || "Orçamento geral"
                  )}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <dt className="text-xs font-semibold text-slate-500 uppercase">Quantidade</dt>
                <dd className="mt-1 font-bold text-slate-900">{q.quantity ? `${q.quantity} peças` : "Não informada"}</dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 uppercase">
                  <Ruler className="h-3.5 w-3.5" /> Tamanhos
                </dt>
                <dd className="mt-1 font-bold text-slate-900">{q.sizes || "Não informados"}</dd>
              </div>
            </dl>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Mensagem</p>
              <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm whitespace-pre-wrap text-slate-700">
                {q.message || "Nenhuma mensagem adicional."}
              </div>
            </div>
          </section>
        </div>

        <QuoteEditForm quote={q} />
      </div>
    </div>
  );
}
