"use client";

import { useActionState, useState } from "react";
import { saveSettings } from "@/app/admin/actions/settings";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { FormMessage, SubmitButton } from "@/components/admin/ui";
import type { ActionResult, PlanFeatures, Settings } from "@/lib/types";

export function SettingsForm({
  settings,
  slug,
  rootDomain,
  features,
}: {
  settings: Settings;
  slug: string;
  rootDomain: string;
  features: PlanFeatures;
}) {
  const [state, action] = useActionState<ActionResult | null, FormData>(saveSettings, null);
  const [logoUrl, setLogoUrl] = useState(settings.logo_url ?? "");
  const [heroUrl, setHeroUrl] = useState(settings.hero_image_url ?? "");
  const [siteSlug, setSiteSlug] = useState(slug);

  return (
    <form action={action} className="max-w-4xl space-y-6">
      <FormMessage state={state} />
      <input type="hidden" name="logo_url" value={logoUrl} />
      <input type="hidden" name="hero_image_url" value={heroUrl} />

      <section className="card space-y-4 p-6">
        <h2 className="text-lg font-extrabold">Endereço do site</h2>
        <div>
          <label className="label" htmlFor="s-slug">Subdomínio</label>
          <div className="flex items-stretch overflow-hidden rounded-xl ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-brand-500">
            <span className="flex items-center bg-slate-50 px-3 text-sm text-slate-500">https://</span>
            <input
              id="s-slug"
              name="slug"
              required
              value={siteSlug}
              onChange={(e) => setSiteSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
              maxLength={40}
              className="min-w-0 flex-1 border-0 px-2 py-2.5 text-sm focus:ring-0"
            />
            <span className="flex items-center bg-slate-50 px-3 text-sm text-slate-500">.{rootDomain}</span>
          </div>
          <p className="hint">
            Letras minúsculas, números e hífen. Ao mudar, o endereço antigo deixa de funcionar — atualize links e redes sociais.
          </p>
        </div>
      </section>

      <section className="card space-y-4 p-6">
        <h2 className="text-lg font-extrabold">Identidade e página inicial</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="s-name">Nome da loja *</label>
            <input id="s-name" name="store_name" required defaultValue={settings.store_name} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="s-tagline">Slogan</label>
            <input id="s-tagline" name="tagline" defaultValue={settings.tagline ?? ""} className="input" />
          </div>
          <div>
            <p className="label">Logo</p>
            <ImageUpload folder="marca" value={logoUrl} onChange={setLogoUrl} />
            <p className="hint">Quadrado, fundo branco ou transparente. Aparece no site e nos orçamentos em PDF (PNG ou JPG).</p>
          </div>
          <div>
            <p className="label">Imagem de destaque (topo do site)</p>
            <ImageUpload folder="marca" value={heroUrl} onChange={setHeroUrl} />
            <p className="hint">Foto horizontal da equipe, loja ou produtos. Banners ativos substituem esta imagem.</p>
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="s-hero-title">Título principal</label>
            <input id="s-hero-title" name="hero_title" defaultValue={settings.hero_title ?? ""} className="input" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="s-hero-sub">Subtítulo</label>
            <textarea id="s-hero-sub" name="hero_subtitle" rows={2} defaultValue={settings.hero_subtitle ?? ""} className="input" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="s-about">Texto “Sobre nós”</label>
            <textarea id="s-about" name="about" rows={5} defaultValue={settings.about ?? ""} className="input" />
            <p className="hint">Separe parágrafos com uma quebra de linha.</p>
          </div>
        </div>
      </section>

      <section className="card space-y-4 p-6">
        <h2 className="text-lg font-extrabold">Contato e redes sociais</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="s-wa">WhatsApp (apenas números com DDI + DDD)</label>
            <input id="s-wa" name="whatsapp" defaultValue={settings.whatsapp ?? ""} className="input" placeholder="5511999999999" />
            <p className="hint">Usado nos botões de orçamento e atendimento.</p>
          </div>
          <div>
            <label className="label" htmlFor="s-phone">Telefone exibido no site</label>
            <input id="s-phone" name="phone" defaultValue={settings.phone ?? ""} className="input" placeholder="(11) 99999-9999" />
          </div>
          <div>
            <label className="label" htmlFor="s-email">E-mail de contato</label>
            <input id="s-email" name="email" type="email" defaultValue={settings.email ?? ""} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="s-notify">E-mail para avisos de novos orçamentos</label>
            <input id="s-notify" name="notify_email" defaultValue={settings.notify_email ?? ""} className="input" placeholder="vendas@empresa.com, dono@empresa.com" />
            <p className="hint">Vazio = usa o e-mail de contato. Separe vários com vírgula.</p>
          </div>
          <div>
            <label className="label" htmlFor="s-ig">Instagram (usuário sem @)</label>
            <input id="s-ig" name="instagram" defaultValue={settings.instagram ?? ""} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="s-city">Cidade / UF</label>
            <input id="s-city" name="city" defaultValue={settings.city ?? ""} className="input" placeholder="São Paulo - SP" />
          </div>
          <div>
            <label className="label" htmlFor="s-hours">Horário de atendimento</label>
            <input id="s-hours" name="opening_hours" defaultValue={settings.opening_hours ?? ""} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="s-maps">Link do Google Maps</label>
            <input id="s-maps" name="maps_url" type="url" defaultValue={settings.maps_url ?? ""} className="input" placeholder="https://maps.google.com/..." />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="s-address">Endereço completo</label>
            <input id="s-address" name="address" defaultValue={settings.address ?? ""} className="input" />
          </div>
        </div>
      </section>

      <section className="card space-y-4 p-6">
        <h2 className="text-lg font-extrabold">Números em destaque (página inicial)</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="s-clients">Clientes atendidos</label>
            <input id="s-clients" name="stats_clients" defaultValue={settings.stats_clients ?? ""} className="input" placeholder="+1.000" />
          </div>
          <div>
            <label className="label" htmlFor="s-pieces">Peças produzidas</label>
            <input id="s-pieces" name="stats_pieces" defaultValue={settings.stats_pieces ?? ""} className="input" placeholder="+50 mil" />
          </div>
          <div>
            <label className="label" htmlFor="s-followers">Seguidores no Instagram</label>
            <input id="s-followers" name="stats_followers" defaultValue={settings.stats_followers ?? ""} className="input" placeholder="+16 mil" />
          </div>
        </div>
        <p className="hint">Deixe em branco para esconder.</p>
      </section>

      <section className="card space-y-4 p-6">
        <div>
          <h2 className="text-lg font-extrabold">Estatísticas e anúncios</h2>
          <p className="mt-1 text-sm text-slate-500">
            {features.analytics === false
              ? "Disponível nos planos com marketing. Faça upgrade para medir visitas e conversões."
              : "Carregados só depois que o visitante aceita os cookies (LGPD). Cada envio de orçamento conta como conversão."}
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="s-ga">Google Analytics 4 (ID de medição)</label>
            <input id="s-ga" name="ga_id" defaultValue={settings.ga_id ?? ""} disabled={features.analytics === false} className="input" placeholder="G-XXXXXXXXXX" />
          </div>
          <div>
            <label className="label" htmlFor="s-pixel">Meta Pixel (ID)</label>
            <input id="s-pixel" name="meta_pixel_id" defaultValue={settings.meta_pixel_id ?? ""} disabled={features.analytics === false} className="input" placeholder="123456789012345" />
          </div>
        </div>
      </section>

      <section className="card space-y-4 p-6">
        <div>
          <h2 className="text-lg font-extrabold">Recebimento via PIX</h2>
          <p className="mt-1 text-sm text-slate-500">
            {features.pix === false
              ? "A cobrança PIX nos orçamentos não está disponível no seu plano."
              : "Usado para gerar o QR Code e o “PIX copia e cola” do sinal nos orçamentos. O valor cai direto na sua conta, sem intermediários."}
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="s-pix-key">Chave PIX</label>
            <input id="s-pix-key" name="pix_key" defaultValue={settings.pix_key ?? ""} className="input" placeholder="CNPJ, e-mail, +5511999999999 ou chave aleatória" />
            <p className="hint">Telefone: use o formato +55 DDD número (ex.: +5511999999999).</p>
          </div>
          <div>
            <label className="label" htmlFor="s-pix-name">Nome do recebedor</label>
            <input id="s-pix-name" name="pix_name" maxLength={25} defaultValue={settings.pix_name ?? ""} className="input" placeholder="Como aparece no banco (até 25)" />
          </div>
          <div>
            <label className="label" htmlFor="s-pix-city">Cidade do recebedor</label>
            <input id="s-pix-city" name="pix_city" maxLength={15} defaultValue={settings.pix_city ?? ""} className="input" placeholder="SAO PAULO" />
          </div>
          <div>
            <label className="label" htmlFor="s-pix-pct">Sinal padrão (%)</label>
            <input id="s-pix-pct" name="pix_deposit_pct" type="number" min={1} max={100} defaultValue={settings.pix_deposit_pct ?? 50} className="input" />
            <p className="hint">Percentual do total cobrado ao fechar o pedido (100 = valor integral).</p>
          </div>
        </div>
      </section>

      <div className="flex justify-end">
        <SubmitButton className="btn-lg">Salvar configurações</SubmitButton>
      </div>
    </form>
  );
}
