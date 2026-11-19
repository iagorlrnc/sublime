"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { saveCategory } from "@/app/admin/actions/categories";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { Checkbox, FormMessage, SubmitButton } from "@/components/admin/ui";
import { useAdminPrefix } from "@/lib/admin-prefix";
import type { ActionResult, Category } from "@/lib/types";
import { slugify } from "@/lib/utils";

export function CategoryForm({ category }: { category?: Category | null }) {
  const prefix = useAdminPrefix();
  const [state, action] = useActionState<ActionResult | null, FormData>(saveCategory, null);
  const [name, setName] = useState(category?.name ?? "");
  const [slug, setSlug] = useState(category?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(category));
  const [imageUrl, setImageUrl] = useState(category?.image_url ?? "");

  return (
    <form action={action} className="max-w-2xl space-y-6">
      {category?.id && <input type="hidden" name="id" value={category.id} />}
      <input type="hidden" name="image_url" value={imageUrl} />

      <Link href={`${prefix}/categorias`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-brand-700">
        <ArrowLeft className="h-4 w-4" /> Voltar às categorias
      </Link>

      <FormMessage state={state} />

      <div className="card space-y-5 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="c-name">Nome *</label>
            <input
              id="c-name"
              name="name"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
              className="input"
              placeholder="Ex.: Uniformes Esportivos"
            />
          </div>
          <div>
            <label className="label" htmlFor="c-slug">Slug *</label>
            <input
              id="c-slug"
              name="slug"
              required
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(slugify(e.target.value));
              }}
              className="input font-mono text-xs"
            />
          </div>
          <div>
            <label className="label" htmlFor="c-order">Ordem</label>
            <input id="c-order" name="sort_order" type="number" defaultValue={category?.sort_order ?? 0} className="input" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="c-desc">Descrição</label>
            <textarea id="c-desc" name="description" rows={3} defaultValue={category?.description ?? ""} className="input" />
          </div>
        </div>

        <div>
          <p className="label">Imagem de capa</p>
          <ImageUpload folder="categorias" value={imageUrl} onChange={setImageUrl} />
        </div>

        <Checkbox name="active" label="Categoria ativa" description="Exibir no menu e na página inicial." defaultChecked={category ? category.active : true} />
      </div>

      <div className="flex justify-end gap-3">
        <Link href={`${prefix}/categorias`} className="btn btn-secondary">Cancelar</Link>
        <SubmitButton>{category ? "Salvar alterações" : "Criar categoria"}</SubmitButton>
      </div>
    </form>
  );
}
