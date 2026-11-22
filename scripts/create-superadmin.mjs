#!/usr/bin/env node
/**
 * Cria (ou promove) um usuário superadmin da plataforma — acesso ao painel dev (dev.<domínio>).
 * Uso: npm run create-superadmin
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

// Carrega .env.local e .env se existirem
for (const filename of [".env.local", ".env"]) {
  try {
    const envFile = readFileSync(filename, "utf8");
    for (const line of envFile.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
    }
  } catch {
    // arquivo opcional
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";

if (!url || !serviceKey || url.includes("SEU-PROJETO") || serviceKey.startsWith("sua-")) {
  console.error("Erro: defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no arquivo .env.local.");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const rl = createInterface({ input, output });

try {
  console.log("\n=== Criar superadmin da plataforma (painel dev) ===\n");
  const fullName = (await rl.question("Nome completo: ")).trim() || "Superadmin";
  const email = (await rl.question("E-mail: ")).trim().toLowerCase();
  if (!email.includes("@")) throw new Error("E-mail inválido.");

  const { data: existing } = await supabase.from("profiles").select("id").eq("email", email).maybeSingle();
  let userId = existing?.id;

  if (!userId) {
    const password = (await rl.question("Senha (mín. 10 caracteres, com letras e números): ")).trim();
    if (password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      throw new Error("A senha deve ter no mínimo 10 caracteres, com letras e números.");
    }
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (error) throw error;
    userId = data.user.id;
  } else {
    console.log("Usuário já existe — promovendo a superadmin...");
  }

  const { error } = await supabase.from("profiles").upsert({ id: userId, email, full_name: fullName, platform_role: "superadmin" });
  if (error) throw error;

  const protocol = root.startsWith("localhost") ? "http" : "https";
  console.log(`\nPronto! Entre no painel dev em ${protocol}://dev.${root}/login com ${email}\n`);
} catch (err) {
  console.error("\nFalha:", err.message || err);
  process.exit(1);
} finally {
  rl.close();
}
