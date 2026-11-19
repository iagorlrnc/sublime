"use client";

import Link from "next/link";
import { Eye, Pencil } from "lucide-react";
import { deleteCategory, toggleCategoryActive } from "@/app/admin/actions/categories";
import { deleteBanner, toggleBannerActive } from "@/app/admin/actions/content";
import { deleteQuote } from "@/app/admin/actions/quotes";
import { deleteSizeTemplate } from "@/app/admin/actions/size-templates";
import { ConfirmButton, ToggleSwitch } from "@/components/admin/ui";
import { useAdminPrefix } from "@/lib/admin-prefix";

export function CategoryActiveToggle({ id, active }: { id: string; active: boolean }) {
  return <ToggleSwitch checked={active} label="Categoria ativa" action={(v) => toggleCategoryActive(id, v)} />;
}

export function CategoryRowActions({ id, name }: { id: string; name: string }) {
  const prefix = useAdminPrefix();
  return (
    <div className="flex items-center justify-end gap-1">
      <Link href={`${prefix}/categorias/${id}`} title="Editar" className="rounded-lg p-2 text-slate-400 hover:bg-brand-50 hover:text-brand-700">
        <Pencil className="h-4 w-4" />
      </Link>
      <ConfirmButton
        message={`Excluir a categoria "${name}"? Os produtos vinculados ficarão sem categoria.`}
        action={() => deleteCategory(id)}
      />
    </div>
  );
}

export function BannerActiveToggle({ id, active }: { id: string; active: boolean }) {
  return <ToggleSwitch checked={active} label="Banner ativo" action={(v) => toggleBannerActive(id, v)} />;
}

export function BannerRowActions({ id, title }: { id: string; title: string }) {
  const prefix = useAdminPrefix();
  return (
    <div className="flex items-center justify-end gap-1">
      <Link href={`${prefix}/banners/${id}`} title="Editar" className="rounded-lg p-2 text-slate-400 hover:bg-brand-50 hover:text-brand-700">
        <Pencil className="h-4 w-4" />
      </Link>
      <ConfirmButton message={`Excluir o banner "${title}"?`} action={() => deleteBanner(id)} />
    </div>
  );
}

export function SizeTemplateRowActions({ id, name }: { id: string; name: string }) {
  const prefix = useAdminPrefix();
  return (
    <div className="flex items-center justify-end gap-1">
      <Link href={`${prefix}/tabelas-de-medidas/${id}`} title="Editar" className="rounded-lg p-2 text-slate-400 hover:bg-brand-50 hover:text-brand-700">
        <Pencil className="h-4 w-4" />
      </Link>
      <ConfirmButton message={`Excluir o modelo "${name}"?`} action={() => deleteSizeTemplate(id)} />
    </div>
  );
}

export function QuoteRowActions({ id, name }: { id: string; name: string }) {
  const prefix = useAdminPrefix();
  return (
    <div className="flex items-center justify-end gap-1">
      <Link href={`${prefix}/orcamentos/${id}`} title="Ver detalhes" className="rounded-lg p-2 text-slate-400 hover:bg-brand-50 hover:text-brand-700">
        <Eye className="h-4 w-4" />
      </Link>
      <ConfirmButton message={`Excluir o pedido de orçamento de "${name}"?`} action={() => deleteQuote(id)} />
    </div>
  );
}
