#!/usr/bin/env node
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
      if (match && !process.env[match[1]]) {
        process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
      }
    }
  } catch {
    // arquivo opcional
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey || url.includes("SEU-PROJETO") || serviceKey.startsWith("sua-")) {
  console.error("Erro: defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no arquivo .env.local.");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const rl = createInterface({ input, output });
try {
  console.log("\n=== Criar administrador - 63 Uniformes ===\n");
  const fullName = (await rl.question("Nome completo: ")).trim() || "Administrador";
  const email = (await rl.question("E-mail: ")).trim().toLowerCase();
  const password = (await rl.question("Senha (mín. 10 caracteres, com letras e números): ")).trim();

  if (!email.includes("@")) throw new Error("E-mail inválido.");
  if (password.length < 10 || !/[A-Za-z]/.test(password) || !/d/.test(password)) {
    throw new Error("Senha deve ter no mínimo 10 caracteres, com letras e números.");
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, role: "admin" },
  });

  let userId = data?.user?.id;
  if (error) {
    if (error.message.toLowerCase().includes("already")) {
      console.log("Usuário já existe no Auth — promovendo a administrador...");
      const { data: list } = await supabase.auth.admin.listUsers();
      const existing = list?.users.find((u) => u.email?.toLowerCase() === email);
      if (!existing) throw error;
      userId = existing.id;
    } else {
      throw error;
    }
  }

  const { error: profileError } = await supabase.from("profiles").upsert({
    id: userId,
    email,
    full_name: fullName,
    role: "admin",
  });
  if (profileError) throw profileError;

  console.log(`\nAdministrador pronto! Acesse http://admin.localhost:3000/login com ${email}\n`);
} catch (err) {
  console.error("\nFalha:", err.message || err);
  process.exit(1);
} finally {
  rl.close();
}
