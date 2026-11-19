"use client";

import { useActionState, useEffect, useState } from "react";
import { HelpCircle, Pencil, Plus, X } from "lucide-react";
import { deleteFaq, saveFaq, toggleFaqActive } from "@/app/admin/actions/content";
import { Checkbox, ConfirmButton, EmptyState, FormMessage, SubmitButton, ToggleSwitch } from "@/components/admin/ui";
import type { ActionResult, Faq } from "@/lib/types";

export function FaqsManager({ items }: { items: Faq[] }) {
  const [editing, setEditing] = useState<Faq | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [state, action] = useActionState<ActionResult | null, FormData>(saveFaq, null);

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
          <h2 className="text-lg font-extrabold">{editing ? "Editar pergunta" : "Nova pergunta"}</h2>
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
            <label className="label" htmlFor="f-q">Pergunta *</label>
            <input id="f-q" name="question" required defaultValue={editing?.question ?? ""} className="input" placeholder="Ex.: Qual o pedido mínimo?" />
          </div>
          <div>
            <label className="label" htmlFor="f-a">Resposta *</label>
            <textarea id="f-a" name="answer" required rows={4} defaultValue={editing?.answer ?? ""} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="f-order">Ordem</label>
            <input id="f-order" name="sort_order" type="number" defaultValue={editing?.sort_order ?? items.length + 1} className="input" />
          </div>
          <Checkbox name="active" label="Exibir no site" defaultChecked={editing ? editing.active : true} />
          <SubmitButton className="w-full">
            <Plus className="h-4 w-4" /> {editing ? "Salvar alterações" : "Adicionar pergunta"}
          </SubmitButton>
        </form>
      </div>

      <div className="card overflow-hidden">
        {items.length === 0 ? (
          <EmptyState icon={<HelpCircle className="h-7 w-7" />} title="Nenhuma pergunta cadastrada" description="Tire as principais dúvidas dos clientes sobre prazos, arte e envio." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((f) => (
              <li key={f.id} className="flex items-start justify-between gap-4 p-5 hover:bg-slate-50/70">
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-slate-900">{f.question}</p>
                  <p className="mt-1.5 text-sm text-slate-600">{f.answer}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <ToggleSwitch checked={f.active} label="Ativo" action={(v) => toggleFaqActive(f.id, v)} />
                  <button
                    type="button"
                    onClick={() => setEditing(f)}
                    title="Editar"
                    className="rounded-lg p-2 text-slate-400 hover:bg-brand-50 hover:text-brand-700"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <ConfirmButton action={() => deleteFaq(f.id)} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
