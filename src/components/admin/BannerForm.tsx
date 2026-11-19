"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { saveBanner } from "@/app/admin/actions/content";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { Checkbox, FormMessage, SubmitButton } from "@/components/admin/ui";
import { useAdminPrefix } from "@/lib/admin-prefix";
import type { ActionResult, Banner } from "@/lib/types";

export function BannerForm({ banner }: { banner?: Banner | null }) {
  const prefix = useAdminPrefix();
  const [state, action] = useActionState<ActionResult | null, FormData>(saveBanner, null);
  const [imageUrl, setImageUrl] = useState(banner?.image_url ?? "");

  return (
    <form action={action} className="max-w-2xl space-y-6">
      {banner?.id && <input type="hidden" name="id" value={banner.id} />}
      <input type="hidden" name="image_url" value={imageUrl} />

      <Link href={`${prefix}/banners`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-brand-700">
        <ArrowLeft className="h-4 w-4" /> Voltar aos banners
      </Link>

      <FormMessage state={state} />

      <div className="card space-y-5 p-6">
        <div>
          <label className="label" htmlFor="b-title">Título *</label>
          <input id="b-title" name="title" required defaultValue={banner?.title ?? ""} className="input" placeholder="Ex.: Uniformes para o seu time" />
        </div>
        <div>
          <label className="label" htmlFor="b-sub">Subtítulo</label>
          <textarea id="b-sub" name="subtitle" rows={2} defaultValue={banner?.subtitle ?? ""} className="input" />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="b-btn">Texto do botão</label>
            <input id="b-btn" name="button_label" defaultValue={banner?.button_label ?? ""} className="input" placeholder="Ver catálogo" />
          </div>
          <div>
            <label className="label" htmlFor="b-link">Link do botão</label>
            <input id="b-link" name="button_link" defaultValue={banner?.button_link ?? ""} className="input" placeholder="/produtos" />
          </div>
          <div>
            <label className="label" htmlFor="b-order">Ordem</label>
            <input id="b-order" name="sort_order" type="number" defaultValue={banner?.sort_order ?? 0} className="input" />
          </div>
        </div>
        <div>
          <p className="label">Imagem de fundo (recomendado 1920x800)</p>
          <ImageUpload folder="banners" value={imageUrl} onChange={setImageUrl} />
        </div>
        <Checkbox name="active" label="Banner ativo" description="Quando há banners ativos, eles substituem o hero padrão da página inicial." defaultChecked={banner ? banner.active : true} />
      </div>

      <div className="flex justify-end gap-3">
        <Link href={`${prefix}/banners`} className="btn btn-secondary">Cancelar</Link>
        <SubmitButton>{banner ? "Salvar alterações" : "Criar banner"}</SubmitButton>
      </div>
    </form>
  );
}
