"use client";

import { useActionState, useEffect, useState } from "react";
import { Pencil, Plus, Star, X } from "lucide-react";
import { deleteTestimonial, saveTestimonial, toggleTestimonialActive } from "@/app/admin/actions/content";
import { Checkbox, ConfirmButton, EmptyState, FormMessage, SubmitButton, ToggleSwitch } from "@/components/admin/ui";
import type { ActionResult, Testimonial } from "@/lib/types";

export function TestimonialsManager({ items }: { items: Testimonial[] }) {
  const [editing, setEditing] = useState<Testimonial | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [state, action] = useActionState<ActionResult | null, FormData>(saveTestimonial, null);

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
          <h2 className="text-lg font-extrabold">{editing ? "Editar depoimento" : "Novo depoimento"}</h2>
          {editing && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setFormKey((k) => k + 1);
              }}
              className="btn btn-ghost btn-sm"
            >
              <X className="h-4 w-4" /> Cancelar
            </button>
          )}
        </div>
        <form key={`${editing?.id ?? "new"}-${formKey}`} action={action} className="space-y-4">
          {editing && <input type="hidden" name="id" value={editing.id} />}
          <FormMessage state={state} />
          <div>
            <label className="label" htmlFor="t-name">Nome do cliente *</label>
            <input id="t-name" name="name" required defaultValue={editing?.name ?? ""} className="input" placeholder="Ex.: Carlos Henrique" />
          </div>
          <div>
            <label className="label" htmlFor="t-company">Empresa / Time / Evento</label>
            <input id="t-company" name="company" defaultValue={editing?.company ?? ""} className="input" placeholder="Ex.: Palmas Futsal" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="t-rating">Nota (1 a 5)</label>
              <select id="t-rating" name="rating" defaultValue={editing?.rating ?? 5} className="input">
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>{n} estrelas</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="t-order">Ordem</label>
              <input id="t-order" name="sort_order" type="number" defaultValue={editing?.sort_order ?? items.length + 1} className="input" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="t-content">Depoimento *</label>
            <textarea id="t-content" name="content" required rows={4} defaultValue={editing?.content ?? ""} className="input" />
          </div>
          <Checkbox name="active" label="Exibir na página inicial" defaultChecked={editing ? editing.active : true} />
          <SubmitButton className="w-full">
            <Plus className="h-4 w-4" /> {editing ? "Salvar alterações" : "Adicionar depoimento"}
          </SubmitButton>
        </form>
      </div>

      <div className="card overflow-hidden">
        {items.length === 0 ? (
          <EmptyState icon={<Star className="h-7 w-7" />} title="Nenhum depoimento cadastrado" description="Adicione avaliações reais de clientes para aumentar a confiança da vitrine." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((t) => (
              <li key={t.id} className="flex items-start justify-between gap-4 p-5 hover:bg-slate-50/70">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-slate-900">{t.name}</p>
                    {t.company && <span className="text-xs text-slate-500">· {t.company}</span>}
                  </div>
                  <div className="mt-1 flex gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className={`h-3.5 w-3.5 ${i < t.rating ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />
                    ))}
                  </div>
                  <p className="mt-2 text-sm text-slate-600">“{t.content}”</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <ToggleSwitch checked={t.active} label="Ativo" action={(v) => toggleTestimonialActive(t.id, v)} />
                  <button
                    type="button"
                    onClick={() => setEditing(t)}
                    title="Editar"
                    className="rounded-lg p-2 text-slate-400 hover:bg-brand-50 hover:text-brand-700"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <ConfirmButton action={() => deleteTestimonial(t.id)} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
