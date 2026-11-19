"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminHref, getAdminPrefix } from "@/lib/admin-path";
import { assertStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult, SizeChart } from "@/lib/types";

export async function saveSizeTemplate(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const id = String(formData.get("id") ?? "").trim() || null;
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) return { ok: false, error: "Informe o nome do modelo." };

  let chart: SizeChart = { columns: [], rows: [] };
  try {
    chart = JSON.parse(String(formData.get("chart_json") ?? "{}")) as SizeChart;
  } catch {
    return { ok: false, error: "Tabela de medidas inválida." };
  }

  const cleanChart: SizeChart = {
    columns: (chart.columns ?? []).map((c) => String(c).trim()).filter(Boolean),
    rows: (chart.rows ?? [])
      .filter((r) => String(r.size ?? "").trim())
      .map((r) => ({
        size: String(r.size).trim(),
        values: (r.values ?? []).map((v) => String(v ?? "").trim()),
      })),
  };

  if (!cleanChart.columns.length || !cleanChart.rows.length) {
    return { ok: false, error: "Adicione ao menos uma coluna e um tamanho na tabela." };
  }

  const payload = {
    name,
    description: String(formData.get("description") ?? "").trim() || null,
    chart: cleanChart,
  };

  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("size_chart_templates").update(payload).eq("id", id)
    : await supabase.from("size_chart_templates").insert(payload);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/tabelas-de-medidas");
  revalidatePath("/admin/produtos");
  if (!id) redirect(adminHref(await getAdminPrefix(), "/tabelas-de-medidas"));
  return { ok: true, message: "Modelo de medidas salvo!" };
}

export async function deleteSizeTemplate(id: string): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("size_chart_templates").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/tabelas-de-medidas");
  return { ok: true };
}
