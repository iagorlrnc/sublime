"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Camera, Images, Loader2, Pencil, Plus, X } from "lucide-react";
import {
  addGalleryPhotos,
  deleteGalleryCategory,
  deleteGalleryPhoto,
  moveGalleryPhoto,
  saveGalleryCategory,
  toggleGalleryCategory,
  updateGalleryPhoto,
} from "@/app/admin/actions/gallery";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { Checkbox, ConfirmButton, EmptyState, FormMessage, SubmitButton, ToggleSwitch } from "@/components/admin/ui";
import type { ActionResult, GalleryCategory, GalleryPhoto } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface GalleryUsage {
  categories: number;
  photos: number;
  maxCategories: number | null;
  maxPhotos: number | null;
}

/** Barra "X de Y" com o limite do plano. */
export function GalleryUsageBar({ usage }: { usage: GalleryUsage }) {
  const rows = [
    { label: "Categorias", used: usage.categories, max: usage.maxCategories },
    { label: "Fotos", used: usage.photos, max: usage.maxPhotos },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {rows.map((r) => {
        const pct = r.max ? Math.min(100, Math.round((r.used / r.max) * 100)) : 0;
        return (
          <div key={r.label} className="card p-4">
            <p className="flex justify-between text-sm">
              <span className="font-semibold text-slate-700">{r.label} na galeria</span>
              <span className="text-slate-500">
                {r.used} {r.max === null ? "(ilimitado)" : `de ${r.max}`}
              </span>
            </p>
            {r.max !== null && r.max > 0 && (
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                <div className={cn("h-full rounded-full", pct >= 90 ? "bg-red-500" : "bg-brand-600")} style={{ width: `${pct}%` }} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ CATEGORIAS */

export function GalleryCategoriesManager({
  items,
  counts,
  usage,
  basePath,
}: {
  items: GalleryCategory[];
  counts: Record<string, number>;
  usage: GalleryUsage;
  basePath: string;
}) {
  const [editing, setEditing] = useState<GalleryCategory | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [state, action] = useActionState<ActionResult | null, FormData>(saveGalleryCategory, null);
  const atLimit = usage.maxCategories !== null && usage.categories >= usage.maxCategories;

  useEffect(() => {
    if (state?.ok) {
      setEditing(null);
      setFormKey((k) => k + 1);
    }
  }, [state]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
      <div className="card h-fit p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-extrabold">{editing ? "Editar categoria" : "Nova categoria"}</h2>
          {editing && (
            <button type="button" onClick={() => setEditing(null)} className="btn btn-ghost btn-sm">
              <X className="h-4 w-4" /> Cancelar
            </button>
          )}
        </div>
        {!editing && atLimit ? (
          <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800 ring-1 ring-amber-200">
            Você atingiu o limite de {usage.maxCategories} categorias do seu plano. Faça upgrade ou remova uma categoria.
          </p>
        ) : (
          <form key={`${editing?.id ?? "new"}-${formKey}`} action={action} className="space-y-4">
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <FormMessage state={state} />
            <div>
              <label className="label" htmlFor="g-name">Nome *</label>
              <input id="g-name" name="name" required maxLength={80} defaultValue={editing?.name ?? ""} className="input" placeholder="Ex.: Uniformes esportivos" />
            </div>
            <div>
              <label className="label" htmlFor="g-desc">Descrição</label>
              <textarea id="g-desc" name="description" rows={2} maxLength={300} defaultValue={editing?.description ?? ""} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="g-order">Ordem</label>
              <input id="g-order" name="sort_order" type="number" defaultValue={editing?.sort_order ?? items.length + 1} className="input" />
            </div>
            <Checkbox name="active" label="Exibir no site" defaultChecked={editing ? editing.active : true} />
            <SubmitButton className="w-full">
              <Plus className="h-4 w-4" /> {editing ? "Salvar alterações" : "Criar categoria"}
            </SubmitButton>
          </form>
        )}
      </div>

      <div className="card overflow-hidden">
        {items.length === 0 ? (
          <EmptyState
            icon={<Images className="h-7 w-7" />}
            title="Nenhuma categoria ainda"
            description="Crie categorias como “Eventos”, “Times” ou “Empresas” e adicione fotos dos trabalhos entregues."
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-5 hover:bg-slate-50/70">
                <div className="min-w-0 flex-1">
                  <Link href={`${basePath}/galeria/${c.id}`} className="font-bold text-slate-900 hover:text-brand-700">
                    {c.name}
                  </Link>
                  <p className="text-sm text-slate-500">
                    {counts[c.id] ?? 0} {(counts[c.id] ?? 0) === 1 ? "foto" : "fotos"}
                    {c.description ? ` · ${c.description}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Link href={`${basePath}/galeria/${c.id}`} className="btn btn-secondary btn-sm">
                    <Camera className="h-4 w-4" /> Fotos
                  </Link>
                  <ToggleSwitch checked={c.active} label="Ativa" action={(v) => toggleGalleryCategory(c.id, v)} />
                  <button type="button" onClick={() => setEditing(c)} title="Editar" className="rounded-lg p-2 text-slate-400 hover:bg-brand-50 hover:text-brand-700">
                    <Pencil className="h-4 w-4" />
                  </button>
                  <ConfirmButton
                    action={() => deleteGalleryCategory(c.id)}
                    message={`Excluir a categoria "${c.name}" e todas as fotos dela?`}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ FOTOS */

export function GalleryPhotosManager({
  category,
  photos,
  categories,
  usage,
}: {
  category: GalleryCategory;
  photos: GalleryPhoto[];
  categories: GalleryCategory[];
  usage: GalleryUsage;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const remaining = usage.maxPhotos === null ? null : Math.max(0, usage.maxPhotos - usage.photos);

  const run = (fn: () => Promise<ActionResult>) =>
    start(async () => {
      const res = await fn();
      setMessage(res.ok ? (res.message ? { ok: true, text: res.message } : null) : { ok: false, text: res.error });
      router.refresh();
    });

  return (
    <div className="space-y-6">
      <section className="card space-y-3 p-6">
        <h2 className="text-lg font-extrabold">Adicionar fotos</h2>
        {remaining === 0 ? (
          <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800 ring-1 ring-amber-200">
            Você atingiu o limite de {usage.maxPhotos} fotos do seu plano. Faça upgrade ou remova fotos antigas.
          </p>
        ) : (
          <>
            <p className="text-sm text-slate-500">
              Selecione várias fotos de uma vez (JPG, PNG ou WebP, até 8 MB cada).
              {remaining !== null && ` Você ainda pode adicionar ${remaining} ${remaining === 1 ? "foto" : "fotos"} no seu plano.`}
            </p>
            <ImageUpload
              multiple
              folder="galeria"
              value={[]}
              onChange={(urls) => {
                if (urls.length) run(() => addGalleryPhotos(category.id, urls));
              }}
            />
          </>
        )}
        {pending && (
          <p className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Salvando...
          </p>
        )}
        {message && (
          <p className={cn("rounded-xl px-4 py-3 text-sm font-medium ring-1", message.ok ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-red-50 text-red-700 ring-red-200")}>
            {message.text}
          </p>
        )}
      </section>

      {photos.length === 0 ? (
        <div className="card">
          <EmptyState icon={<Camera className="h-7 w-7" />} title="Nenhuma foto nesta categoria" description="Adicione fotos dos trabalhos entregues para mostrar no site." />
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {photos.map((p, i) => (
            <li key={p.id} className={cn("card overflow-hidden", !p.active && "opacity-60")}>
              <div className="relative aspect-[4/3] bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element -- imagem enviada pela empresa */}
                <img src={p.image_url} alt={p.caption ?? ""} className="h-full w-full object-cover" loading="lazy" />
              </div>
              <div className="space-y-2 p-3">
                <input
                  defaultValue={p.caption ?? ""}
                  placeholder="Legenda (opcional)"
                  maxLength={200}
                  className="input py-1.5 text-sm"
                  onBlur={(e) => {
                    if ((e.target.value || null) !== (p.caption || null)) run(() => updateGalleryPhoto(p.id, { caption: e.target.value }));
                  }}
                  aria-label="Legenda da foto"
                />
                <select
                  value={p.category_id}
                  onChange={(e) => run(() => updateGalleryPhoto(p.id, { category_id: e.target.value }))}
                  className="input py-1.5 text-sm"
                  aria-label="Categoria da foto"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <div className="flex items-center justify-between">
                  <div className="flex">
                    <button type="button" disabled={pending || i === 0} onClick={() => run(() => moveGalleryPhoto(p.id, -1))} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-30" title="Mover para antes">
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <button type="button" disabled={pending || i === photos.length - 1} onClick={() => run(() => moveGalleryPhoto(p.id, 1))} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-30" title="Mover para depois">
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1">
                    <ToggleSwitch checked={p.active} label="Visível" action={(v) => updateGalleryPhoto(p.id, { active: v })} />
                    <ConfirmButton action={async () => { await deleteGalleryPhoto(p.id); router.refresh(); }} message="Excluir esta foto?" />
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
