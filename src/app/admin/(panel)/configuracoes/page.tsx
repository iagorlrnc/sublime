import { redirect } from "next/navigation";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { PageHeader } from "@/components/admin/ui";
import { adminHref, getAdminPrefix } from "@/lib/admin-path";
import { requireStaff } from "@/lib/auth";
import { DEMO_SETTINGS } from "@/lib/demo-data";
import { createClient } from "@/lib/supabase/server";
import type { Settings } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await requireStaff();
  if (!session.isAdmin) redirect(adminHref(await getAdminPrefix(), "/"));

  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("*").eq("id", 1).maybeSingle();

  return (
    <div>
      <PageHeader
        title="Configurações da loja"
        description="Edite textos, WhatsApp, Instagram, endereço, horário de funcionamento e estatísticas da vitrine."
      />
      <SettingsForm settings={(data as Settings) ?? DEMO_SETTINGS} />
    </div>
  );
}
