"use client";

import Link from "next/link";
import { useState } from "react";
import { Copy, ExternalLink, Loader2, Pencil } from "lucide-react";
import { deleteProduct, duplicateProduct, toggleProductField } from "@/app/admin/actions/products";
import { ConfirmButton, ToggleSwitch } from "@/components/admin/ui";
import { useAdminPrefix } from "@/lib/admin-prefix";

interface Props {
  id: string;
  slug: string;
  name: string;
  active: boolean;
  featured: boolean;
  siteUrl: string;
}

export function ProductActiveToggle({ id, active }: { id: string; active: boolean }) {
  return <ToggleSwitch checked={active} label="Produto ativo" action={(v) => toggleProductField(id, "active", v)} />;
}

export function ProductFeaturedToggle({ id, featured }: { id: string; featured: boolean }) {
  return <ToggleSwitch checked={featured} label="Produto em destaque" action={(v) => toggleProductField(id, "featured", v)} />;
}

export function ProductRowActions({ id, slug, name, siteUrl }: Pick<Props, "id" | "slug" | "name" | "siteUrl">) {
  const prefix = useAdminPrefix();
  const [duplicating, setDuplicating] = useState(false);

  return (
    <div className="flex items-center justify-end gap-1">
      <a
        href={`${siteUrl.replace(/\/$/, "")}/produtos/${slug}`}
        target="_blank"
        rel="noopener noreferrer"
        title="Ver na vitrine"
        className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
      >
        <ExternalLink className="h-4 w-4" />
      </a>
      <Link
        href={`${prefix}/produtos/${id}`}
        title="Editar"
        className="rounded-lg p-2 text-slate-400 hover:bg-brand-50 hover:text-brand-700"
      >
        <Pencil className="h-4 w-4" />
      </Link>
      <button
        type="button"
        title="Duplicar"
        disabled={duplicating}
        onClick={async () => {
          setDuplicating(true);
          const res = await duplicateProduct(id);
          setDuplicating(false);
          if (!res.ok) window.alert(res.error);
        }}
        className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
      >
        {duplicating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />}
      </button>
      <ConfirmButton
        message={`Excluir permanentemente "${name}"?`}
        action={() => deleteProduct(id)}
      />
    </div>
  );
}
