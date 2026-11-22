import { redirect } from "next/navigation";
import { CheckCircle2, ExternalLink, XCircle } from "lucide-react";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { PageHeader } from "@/components/admin/ui";
import { adminHref, getAdminPrefix } from "@/lib/admin-path";
import { getCurrentSettings, requireStaff } from "@/lib/auth";
import { DEMO_SETTINGS } from "@/lib/demo-data";
import { createClient } from "@/lib/supabase/server";
import { ROOT_DOMAIN, tenantUrl } from "@/lib/tenant";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<string, string> = {
  trial: "Período de teste",
  active: "Ativa",
  suspended: "Suspensa",
  canceled: "Cancelada",
};

export default async function SettingsPage() {
  const session = await requireStaff();
  if (!session.isAdmin || !session.company) redirect(adminHref(await getAdminPrefix(), "/"));
  const company = session.company;

  const supabase = await createClient();
  const [settings, products, users, photos] = await Promise.all([
    getCurrentSettings(),
    supabase.from("products").select("id", { count: "exact", head: true }),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("company_id", company.id),
    supabase.from("gallery_photos").select("id", { count: "exact", head: true }),
  ]);
  const plan = company.plan;
  const features = plan?.features ?? {};

  const usage = [
    { label: "Produtos", used: products.count ?? 0, max: plan?.max_products ?? null },
    { label: "Usuários", used: users.count ?? 0, max: plan?.max_users ?? null },
    ...(features.galeria !== false && plan?.max_gallery_photos !== 0
      ? [{ label: "Fotos na galeria", used: photos.count ?? 0, max: plan?.max_gallery_photos ?? null }]
      : []),
  ];
  const featureList = [
    { label: "Provador virtual 3D", on: features.provador_3d !== false },
    { label: "Cobrança PIX nos orçamentos", on: features.pix !== false },
    { label: "Google Analytics e Meta Pixel", on: features.analytics !== false },
    { label: "Galeria de fotos", on: features.galeria !== false && plan?.max_gallery_photos !== 0 },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Configurações e plano" description="Endereço do site, marca, contatos, PIX e o resumo da sua assinatura." />

      <section className="card max-w-4xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase">Plano atual</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{plan?.name ?? "Sem plano"}</p>
            <p className="text-sm text-slate-500">
              {STATUS_LABEL[company.status] ?? company.status}
              {company.status === "trial" && company.trial_ends_at ? ` até ${formatDate(company.trial_ends_at)}` : ""}
              {plan ? ` · R$ ${plan.price_monthly.toFixed(2).replace(".", ",")}/mês` : ""}
            </p>
          </div>
          <a href={tenantUrl(company.slug)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
            <ExternalLink className="h-4 w-4" /> {company.slug}.{ROOT_DOMAIN}
          </a>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {usage.map((u) => {
            const pct = u.max ? Math.min(100, Math.round((u.used / u.max) * 100)) : 0;
            return (
              <div key={u.label} className="rounded-xl bg-slate-50 p-4">
                <p className="flex justify-between text-sm">
                  <span className="font-semibold text-slate-700">{u.label}</span>
                  <span className="text-slate-500">
                    {u.used} {u.max ? `de ${u.max}` : "(ilimitado)"}
                  </span>
                </p>
                {u.max && (
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                    <div className={`h-full rounded-full ${pct >= 90 ? "bg-red-500" : "bg-brand-600"}`} style={{ width: `${pct}%` }} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {featureList.map((f) => (
            <li key={f.label} className={`flex items-center gap-1.5 ${f.on ? "text-slate-700" : "text-slate-400"}`}>
              {f.on ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4" />} {f.label}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-slate-500">Para mudar de plano, fale com o suporte da plataforma.</p>
      </section>

      <SettingsForm
        settings={settings ?? { ...DEMO_SETTINGS, company_id: company.id, store_name: company.name }}
        slug={company.slug}
        rootDomain={ROOT_DOMAIN}
        features={features}
      />
    </div>
  );
}
