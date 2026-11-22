#!/usr/bin/env node
/**
 * Monta supabase/migrations/20261124_multiempresa.sql juntando as partes escritas à mão
 * (.head.sql e .mid.sql) com os blocos de funções e políticas do schema.sql,
 * para que instalação nova e migração tenham exatamente as mesmas regras de acesso.
 *
 * Uso: node scripts/build-migration.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";

const dir = "supabase/migrations";
const schema = readFileSync("supabase/schema.sql", "utf8").replace(/\r\n/g, "\n");

function block(start, end) {
  const i = schema.indexOf(start);
  const j = schema.indexOf(end);
  if (i < 0 || j < 0) throw new Error(`Marcador não encontrado: ${start}`);
  return schema.slice(i + start.length, j).trim() + "\n";
}

const base = block("-- >>> FUNÇÕES-BASE (copiado também nas migrações)", "-- <<< FUNÇÕES-BASE");
const policies = block("-- >>> FUNÇÕES E POLÍTICAS (copiado também nas migrações)", "-- <<< FUNÇÕES E POLÍTICAS");
const head = readFileSync(`${dir}/_partes/20261124_multiempresa.head.sql`, "utf8").replace(/\r\n/g, "\n");
const mid = readFileSync(`${dir}/_partes/20261124_multiempresa.mid.sql`, "utf8").replace(/\r\n/g, "\n");

const out = `${head}-- Funções-base\n${base}${mid}${policies}\n-- Atualiza o cache de schema da API (PostgREST)\nnotify pgrst, 'reload schema';\n`;
writeFileSync(`${dir}/20261124_multiempresa.sql`, out);
console.log(`${dir}/20261124_multiempresa.sql: ${out.split("\n").length} linhas`);
