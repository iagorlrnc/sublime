"use client";

import { useActionState } from "react";
import { saveSettings } from "@/app/admin/actions/settings";
import { FormMessage, SubmitButton } from "@/components/admin/ui";
import type { ActionResult, Settings } from "@/lib/types";

export function SettingsForm({ settings }: { settings: Settings }) {
  const [state, action] = useActionState<ActionResult | null, FormData>(saveSettings, null);

  return (
    <form action={action} className="max-w-4xl space-y-6">
      <FormMessage state={state} />

      <section className="card space-y-4 p-6">
        <h2 className="text-lg font-extrabold">Identidade e Página Inicial</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="s-name">Nome da loja *</label>
            <input id="s-name" name="store_name" required defaultValue={settings.store_name} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="s-tagline">Slogan</label>
            <input id="s-tagline" name="tagline" defaultValue={settings.tagline ?? ""} className="input" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="s-hero-title">Título principal (Hero)</label>
            <input id="s-hero-title" name="hero_title" defaultValue={settings.hero_title ?? ""} className="input" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="s-hero-sub">Subtítulo (Hero)</label>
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
        <h2 className="text-lg font-extrabold">Contato e Redes Sociais</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="s-wa">WhatsApp (apenas números com DDI + DDD)</label>
            <input id="s-wa" name="whatsapp" defaultValue={settings.whatsapp ?? ""} className="input" placeholder="5563999999999" />
            <p className="hint">Usado nos botões de orçamento e atendimento.</p>
          </div>
          <div>
            <label className="label" htmlFor="s-phone">Telefone exibido no site</label>
            <input id="s-phone" name="phone" defaultValue={settings.phone ?? ""} className="input" placeholder="(63) 99999-9999" />
          </div>
          <div>
            <label className="label" htmlFor="s-email">E-mail</label>
            <input id="s-email" name="email" type="email" defaultValue={settings.email ?? ""} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="s-ig">Instagram (usuário sem @)</label>
            <input id="s-ig" name="instagram" defaultValue={settings.instagram ?? ""} className="input" placeholder="uniformespmw" />
          </div>
          <div>
            <label className="label" htmlFor="s-city">Cidade / UF</label>
            <input id="s-city" name="city" defaultValue={settings.city ?? ""} className="input" placeholder="Palmas - TO" />
          </div>
          <div>
            <label className="label" htmlFor="s-hours">Horário de atendimento</label>
            <input id="s-hours" name="opening_hours" defaultValue={settings.opening_hours ?? ""} className="input" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="s-address">Endereço completo</label>
            <input id="s-address" name="address" defaultValue={settings.address ?? ""} className="input" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="s-maps">Link do Google Maps</label>
            <input id="s-maps" name="maps_url" type="url" defaultValue={settings.maps_url ?? ""} className="input" placeholder="https://maps.google.com/..." />
          </div>
        </div>
      </section>

      <section className="card space-y-4 p-6">
        <h2 className="text-lg font-extrabold">Números em destaque (Home)</h2>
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
      </section>

      <section className="card space-y-4 p-6">
        <div>
          <h2 className="text-lg font-extrabold">Recebimento via PIX</h2>
          <p className="mt-1 text-sm text-slate-500">
            Usado para gerar o QR Code e o “PIX copia e cola” do sinal nos orçamentos. O valor cai direto na sua conta, sem
            intermediários.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="s-pix-key">Chave PIX</label>
            <input id="s-pix-key" name="pix_key" defaultValue={settings.pix_key ?? ""} className="input" placeholder="CNPJ, e-mail, +5563999999999 ou chave aleatória" />
            <p className="hint">Telefone: use o formato +55 DDD número (ex.: +5563999999999).</p>
          </div>
          <div>
            <label className="label" htmlFor="s-pix-name">Nome do recebedor</label>
            <input id="s-pix-name" name="pix_name" maxLength={25} defaultValue={settings.pix_name ?? ""} className="input" placeholder="Como aparece no banco (até 25)" />
          </div>
          <div>
            <label className="label" htmlFor="s-pix-city">Cidade do recebedor</label>
            <input id="s-pix-city" name="pix_city" maxLength={15} defaultValue={settings.pix_city ?? ""} className="input" placeholder="PALMAS" />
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
