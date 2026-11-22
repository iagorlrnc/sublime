#!/usr/bin/env node
/**
 * Valida o banco de verdade num Postgres em memória (PGlite), sem precisar do Supabase:
 *  1. instalação nova (schema.sql + seed.sql);
 *  2. banco antigo de empresa única + migrações 22, 23 e 24 (nenhum dado pode ser perdido);
 *  3. regras de acesso (RLS) entre empresas, limites de plano, storage e contador de visualizações.
 * Uso: npm run test:sql
 */
process.on("unhandledRejection", (e) => { console.error("ERRO:", e.message, e.position ? "pos " + e.position : "", e.where ?? ""); process.exit(1); });
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const FILES = {
  "./schema.sql": "supabase/schema.sql",
  "./seed.sql": "supabase/seed.sql",
  "./old-schema.sql": "supabase/tests/fixtures/legacy-schema.sql",
  "./old-seed.sql": "supabase/tests/fixtures/legacy-seed.sql",
  "./20261122_orcamento_varios_itens.sql": "supabase/migrations/20261122_orcamento_varios_itens.sql",
  "./20261123_seguranca_pix.sql": "supabase/migrations/20261123_seguranca_pix.sql",
  "./20261124_multiempresa.sql": "supabase/migrations/20261124_multiempresa.sql",
  "./20261125_galeria.sql": "supabase/migrations/20261125_galeria.sql",
};
const read = (f) => readFileSync(FILES[f], "utf8").replace(/notify pgrst[^;]*;/g, "").replace(/create extension if not exists "pgcrypto";/g, "");

// Stubs mínimos do ambiente Supabase (schemas auth e storage, papéis)
const STUBS = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb);
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
create schema if not exists storage;
create table if not exists storage.buckets (id text primary key, name text, public boolean);
create table if not exists storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create or replace function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
grant usage on schema storage to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects to authenticated;
`;

async function asUser(db, uid, sql, params = []) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
  }
}
async function asAnon(db, sql, params = []) {
  await db.exec(`set role anon; select set_config('request.jwt.claim.sub', '', false);`);
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec(`reset role;`);
  }
}
async function expectError(fn, label) {
  try {
    await fn();
  } catch (e) {
    console.log(`  ✓ ${label} (bloqueado: ${e.message.split("\n")[0].slice(0, 90)})`);
    return;
  }
  throw new Error(`FALHOU: ${label} deveria ter sido bloqueado`);
}
function check(cond, label) {
  if (!cond) throw new Error(`FALHOU: ${label}`);
  console.log(`  ✓ ${label}`);
}

const U1 = "11111111-1111-1111-1111-111111111111";
const U2 = "22222222-2222-2222-2222-222222222222";
const U3 = "33333333-3333-3333-3333-333333333333";

async function rlsSuite(db, label) {
  console.log(`\n== RLS (${label}) ==`);
  const c1 = (await db.query(`select id from public.companies where slug = '63uniformes'`)).rows[0].id;
  // segunda empresa via setup_company (como o cadastro faz com service_role)
  await db.exec(`insert into public.companies (name, slug, plan_id, status, trial_ends_at) values ('Outra Malharia', 'outra', (select id from public.plans where slug='essencial'), 'trial', now() + interval '14 days') on conflict do nothing;`);
  const c2 = (await db.query(`select id from public.companies where slug = 'outra'`)).rows[0].id;
  await db.query(`select public.setup_company($1, 'Outra Malharia')`, [c2]);

  for (const [u, email] of [[U1, "a@63.com"], [U2, "b@outra.com"], [U3, "hacker@x.com"]]) {
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, '{"role":"admin","full_name":"X"}') on conflict do nothing`, [u, email]);
  }
  const forged = (await db.query(`select role, company_id, platform_role from public.profiles where id = $1`, [U3])).rows[0];
  check(forged.role === "none" && forged.company_id === null, "metadados forjados (role=admin) não dão permissão");
  await db.query(`update public.profiles set role='admin', company_id=$2 where id=$1`, [U1, c1]);
  await db.query(`update public.profiles set role='admin', company_id=$2 where id=$1`, [U2, c2]);

  const p1 = await asUser(db, U1, `select count(*)::int n from public.products`);
  const p2 = await asUser(db, U2, `select count(*)::int n from public.products`);
  check(p1.rows[0].n > 0 && p2.rows[0].n === 0, `empresa 1 vê seus ${p1.rows[0].n} produtos; empresa 2 não vê nenhum`);
  const t2 = await asUser(db, U2, `select count(*)::int n from public.size_chart_templates`);
  check(t2.rows[0].n === 5, "empresa nova recebe 5 tabelas de medidas padrão");

  await asUser(db, U2, `insert into public.categories (name, slug) values ('Polos', 'polos')`);
  const cat = (await db.query(`select company_id from public.categories where slug='polos'`)).rows[0];
  check(cat.company_id === c2, "company_id é preenchido automaticamente com a empresa do usuário");
  await expectError(() => asUser(db, U2, `insert into public.categories (company_id, name, slug) values ($1, 'X', 'x')`, [c1]), "inserir em outra empresa");
  const upd = await asUser(db, U2, `update public.products set name = 'hack' where company_id = $1 returning id`, [c1]);
  check(upd.rows.length === 0, "alterar produtos de outra empresa não afeta nada");
  await expectError(() => asUser(db, U2, `update public.profiles set role = 'admin', company_id = $1 where id = $2`, [c1, U2]), "usuário mudar a própria empresa/papel");
  await expectError(() => asUser(db, U3, `update public.profiles set platform_role = 'superadmin' where id = $1`, [U3]), "virar superadmin sozinho");
  const nm = await asUser(db, U3, `update public.profiles set full_name = 'Novo Nome' where id = $1 returning id`, [U3]);
  check(nm.rows.length === 1, "usuário altera o próprio nome");
  const vis = await asUser(db, U3, `select count(*)::int n from public.profiles`);
  check(vis.rows[0].n === 1, "usuário sem empresa vê só o próprio perfil");
  const q3 = await asUser(db, U3, `select count(*)::int n from public.products`);
  check(q3.rows[0].n === 0, "usuário sem empresa não vê produtos");

  const pub = await asAnon(db, `select count(*)::int n from public.products where company_id = $1`, [c1]);
  check(pub.rows[0].n > 0, "visitante vê produtos ativos da empresa no ar");
  await asAnon(db, `insert into public.quote_requests (company_id, name, phone, status) values ($1, 'Cliente', '63999999999', 'novo')`, [c1]);
  console.log("  ✓ visitante envia orçamento para empresa no ar");
  await expectError(() => asAnon(db, `select * from public.quote_requests`), "visitante ler orçamentos");
  await expectError(() => asAnon(db, `insert into public.quote_requests (company_id, name, phone, status, payment) values ($1, 'C', '63999999999', 'novo', '{"x":1}')`, [c1]), "visitante criar orçamento com cobrança");
  const qs = await asUser(db, U2, `select count(*)::int n from public.quote_requests`);
  check(qs.rows[0].n === 0, "empresa 2 não vê orçamentos da empresa 1");
  await expectError(() => asAnon(db, `select * from public.companies`), "visitante listar empresas");
  const gc = await asAnon(db, `select * from public.get_public_company('63uniformes')`);
  check(gc.rows[0]?.is_live === true && gc.rows[0].features.provador_3d === true, "site resolve a empresa pelo subdomínio (no ar, com provador)");

  await db.query(`update public.companies set status = 'suspended' where id = $1`, [c1]);
  const off = await asAnon(db, `select count(*)::int n from public.products where company_id = $1`, [c1]);
  check(off.rows[0].n === 0, "empresa suspensa: catálogo some do site");
  await expectError(() => asAnon(db, `insert into public.quote_requests (company_id, name, phone, status) values ($1, 'C', '63999999999', 'novo')`, [c1]), "orçamento para empresa suspensa");
  await db.query(`update public.companies set status = 'active' where id = $1`, [c1]);

  // limite do plano Essencial: 30 produtos
  await expectError(async () => {
    for (let i = 0; i < 31; i++) await asUser(db, U2, `insert into public.products (name, slug) values ($1, $2)`, [`P${i}`, `p-${i}`]);
  }, "31º produto no plano Essencial (limite 30)");

  // storage por pasta da empresa
  await asUser(db, U2, `insert into storage.objects (bucket_id, name) values ('media', $1)`, [`${c2}/produtos/a.jpg`]);
  console.log("  ✓ upload na pasta da própria empresa");
  await expectError(() => asUser(db, U2, `insert into storage.objects (bucket_id, name) values ('media', $1)`, [`${c1}/produtos/a.jpg`]), "upload na pasta de outra empresa");

  // galeria: limites do plano Essencial (3 categorias, 30 fotos) e isolamento
  const g = [];
  for (let i = 0; i < 3; i++) {
    g.push((await asUser(db, U2, `insert into public.gallery_categories (name, slug) values ($1, $2) returning id`, [`Cat ${i}`, `cat-${i}`])).rows[0].id);
  }
  console.log("  ✓ 3 categorias de galeria no plano Essencial");
  await expectError(() => asUser(db, U2, `insert into public.gallery_categories (name, slug) values ('Cat 4', 'cat-4')`), "4ª categoria de galeria no Essencial (limite 3)");
  const c1cat = (await asUser(db, U1, `insert into public.gallery_categories (name, slug) values ('Eventos', 'eventos') returning id`)).rows[0].id;
  await expectError(() => asUser(db, U2, `insert into public.gallery_photos (category_id, image_url) values ($1, '/y.jpg')`, [c1cat]), "foto em categoria de outra empresa");
  for (let i = 0; i < 30; i++) {
    await asUser(db, U2, `insert into public.gallery_photos (category_id, image_url) values ($1, $2)`, [g[i % 3], `/f${i}.jpg`]);
  }
  console.log("  ✓ 30 fotos na galeria");
  await expectError(() => asUser(db, U2, `insert into public.gallery_photos (category_id, image_url) values ($1, '/x.jpg')`, [g[0]]), "31ª foto no Essencial (limite 30)");
  const seen = await asUser(db, U1, `select count(*)::int n from public.gallery_photos where company_id = $1`, [c2]);
  check(seen.rows[0].n === 0, "empresa 1 não vê as fotos da empresa 2");
  const pubG = await asAnon(db, `select count(*)::int n from public.gallery_photos where company_id = $1`, [c2]);
  check(pubG.rows[0].n === 30, "visitante vê as fotos ativas da empresa no ar");
  await db.query(`update public.plans set max_gallery_photos = 0, max_gallery_categories = 0 where slug = 'profissional'`);
  await expectError(() => asUser(db, U1, `insert into public.gallery_photos (category_id, image_url) values ($1, '/z.jpg')`, [c1cat]), "galeria em plano sem galeria (limite 0)");
  await db.query(`update public.plans set max_gallery_photos = 200, max_gallery_categories = 10 where slug = 'profissional'`);

  // visualizações
  await asAnon(db, `select public.increment_product_view($1, (select slug from public.products where company_id = $1 and active order by slug limit 1))`, [c1]);
  await asAnon(db, `select public.increment_product_view($1, (select slug from public.products where company_id = $1 and active order by slug limit 1))`, [c1]);
  const ev = (await db.query(`select count(*)::int n from public.product_view_events`)).rows[0].n;
  const vw = (await db.query(`select views from public.products where company_id = $1 and active order by views desc limit 1`, [c1])).rows[0].views;
  console.log("    eventos:", ev, "views:", vw);
  check(ev === 1 && vw >= 1, "2 visualizações do mesmo visitante contam 1");
}

// ---------------------------------------------------------------- 1) Instalação nova
{
  console.log("== Instalação nova: schema.sql + seed.sql ==");
  const db = new PGlite();
  await db.exec(STUBS);
  await db.exec(read("./schema.sql"));
  console.log("  ✓ schema.sql");
  await db.exec(read("./seed.sql"));
  await db.exec(read("./seed.sql"));
  console.log("  ✓ seed.sql (rodado 2x: idempotente)");
  const r = (await db.query(`select (select count(*)::int from public.products) p, (select count(*)::int from public.faqs) f, (select count(*)::int from public.size_chart_templates) t, (select store_name from public.settings) s, (select count(*)::int from public.plans) pl`)).rows[0];
  check(r.p === 8 && r.f === 5 && r.pl === 3 && r.s === "63 Uniformes", `seed: ${r.p} produtos, ${r.f} FAQs, ${r.t} tabelas, ${r.pl} planos`);
  await db.exec(read("./schema.sql"));
  console.log("  ✓ schema.sql rodado de novo sem erro");
  await rlsSuite(db, "instalação nova");
}

// ---------------------------------------------------------------- 2) Banco antigo + migrações
{
  console.log("\n== Banco antigo (empresa única) + migrações 22, 23 e 24 ==");
  const db = new PGlite();
  await db.exec(STUBS);
  await db.exec(read("./old-schema.sql"));
  await db.exec(read("./old-seed.sql"));
  await db.exec(read("./20261122_orcamento_varios_itens.sql"));
  // dados reais simulados: um admin e um orçamento
  await db.query(`insert into auth.users (id, email) values ($1, 'dono@63.com')`, [U1]);
  await db.query(`update public.profiles set role = 'admin' where id = $1`, [U1]);
  await db.query(`insert into public.quote_requests (name, phone, status) values ('Cliente Antigo', '63988887777', 'novo')`);
  const before = (await db.query(`select (select count(*)::int from public.products) p, (select count(*)::int from public.quote_requests) q, (select count(*)::int from public.faqs) f`)).rows[0];
  await db.exec(read("./20261123_seguranca_pix.sql"));
  console.log("  ✓ migração 20261123");
  await db.exec(read("./20261124_multiempresa.sql"));
  console.log("  ✓ migração 20261124");
  await db.exec(read("./20261124_multiempresa.sql"));
  console.log("  ✓ migração 20261124 rodada de novo sem erro");
  await db.exec(read("./20261125_galeria.sql"));
  await db.exec(read("./20261125_galeria.sql"));
  console.log("  ✓ migração 20261125 (galeria), 2x");
  const lim = (await db.query(`select slug, max_gallery_categories c, max_gallery_photos f from public.plans order by sort_order`)).rows;
  check(lim[0].c === 3 && lim[0].f === 30 && lim[1].f === 200 && lim[2].f === null, "limites padrão da galeria nos planos existentes");
  const after = (await db.query(`select (select count(*)::int from public.products) p, (select count(*)::int from public.quote_requests) q, (select count(*)::int from public.faqs) f`)).rows[0];
  check(JSON.stringify(before) === JSON.stringify(after), `nenhum dado perdido (${after.p} produtos, ${after.q} orçamentos, ${after.f} FAQs)`);
  const co = (await db.query(`select c.slug, c.status, p.slug plan, (select count(*)::int from public.products where company_id = c.id) prods, (select role from public.profiles where id = '${U1}') role, (select company_id = c.id from public.profiles where id = '${U1}') linked, (select store_name from public.settings where company_id = c.id) store from public.companies c join public.plans p on p.id = c.plan_id`)).rows;
  check(co.length === 1 && co[0].slug === "63uniformes" && co[0].status === "active" && co[0].plan === "profissional" && co[0].prods === after.p && co[0].linked && co[0].store === "63 Uniformes", "dados viraram a empresa 63uniformes (ativa, plano Profissional, admin vinculado, configurações preservadas)");
  const nulls = (await db.query(`select (select count(*) from public.products where company_id is null) + (select count(*) from public.quote_requests where company_id is null) n`)).rows[0].n;
  check(Number(nulls) === 0, "nenhuma linha sem empresa");
  await rlsSuite(db, "banco migrado");
}

console.log("\nTudo certo.");
