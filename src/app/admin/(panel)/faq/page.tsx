import { FaqsManager } from "@/components/admin/FaqsManager";
import { PageHeader } from "@/components/admin/ui";
import { createClient } from "@/lib/supabase/server";
import type { Faq } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function FaqsPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("faqs").select("*").order("sort_order").order("created_at");

  return (
    <div>
      <PageHeader title="Perguntas frequentes (FAQ)" description="Responda às dúvidas mais comuns sobre prazos, pedido mínimo e entrega." />
      <FaqsManager items={(data ?? []) as Faq[]} />
    </div>
  );
}
