import { TestimonialsManager } from "@/components/admin/TestimonialsManager";
import { PageHeader } from "@/components/admin/ui";
import { createClient } from "@/lib/supabase/server";
import type { Testimonial } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function TestimonialsPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("testimonials").select("*").order("sort_order").order("created_at", { ascending: false });

  return (
    <div>
      <PageHeader title="Depoimentos" description="Gerencie as avaliações exibidas na página inicial da vitrine." />
      <TestimonialsManager items={(data ?? []) as Testimonial[]} />
    </div>
  );
}
