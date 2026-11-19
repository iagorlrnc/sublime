"use server";

import { redirect } from "next/navigation";
import { adminHref, getAdminPrefix } from "@/lib/admin-path";
import { createClient } from "@/lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const prefix = await getAdminPrefix();
  redirect(adminHref(prefix, "/login"));
}
