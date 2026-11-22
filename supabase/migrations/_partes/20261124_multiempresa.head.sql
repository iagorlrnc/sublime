-- =====================================================================
-- Migração 2026-11-24: empresa única -> SaaS multiempresa
-- Rode no SQL Editor do Supabase em bancos criados antes desta versão
-- (inclui também tudo da migração 20261123, caso ela não tenha sido aplicada).
--
-- O que faz:
--  1. cria as tabelas de planos e empresas e os 3 planos padrão;
--  2. transforma os dados existentes na primeira empresa (subdomínio "63uniformes",
--     plano Profissional, status ativo) — nada é apagado;
--  3. adiciona company_id em todas as tabelas e troca as regras de acesso (RLS)
--     para isolar os dados de cada empresa.
-- Seguro para rodar de novo.
-- =====================================================================

create extension if not exists "pgcrypto";

-- 1) Planos e empresas -------------------------------------------------
create table if not exists public.plans (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique,
  name           text not null,
  description    text,
  price_monthly  numeric(10, 2) not null default 0,
  max_products   int check (max_products is null or max_products >= 0),
  max_users      int check (max_users is null or max_users >= 1),
  features       jsonb not null default '{}'::jsonb,
  highlighted    boolean not null default false,
  active         boolean not null default true,
  sort_order     int not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists public.companies (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  slug           text not null unique
                 check (slug ~ '^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$')
                 check (slug not in ('app', 'dev', 'www', 'admin', 'api', 'mail', 'smtp', 'static', 'cdn', 'assets', 'blog', 'ajuda', 'suporte', 'status', 'docs', 'painel', 'login', 'cadastro')),
  plan_id        uuid references public.plans (id) on delete set null,
  status         text not null default 'trial' check (status in ('trial', 'active', 'suspended', 'canceled')),
  trial_ends_at  timestamptz,
  owner_id       uuid references auth.users (id) on delete set null,
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists companies_plan_idx on public.companies (plan_id);

insert into public.plans (slug, name, description, price_monthly, max_products, max_users, features, highlighted, sort_order) values
  ('essencial', 'Essencial', 'Catálogo online com orçamento em PDF e PIX', 79, 30, 2,
   '{"provador_3d": false, "pix": true, "analytics": false}', false, 1),
  ('profissional', 'Profissional', 'Tudo do Essencial + provador virtual 3D e marketing', 149, 150, 5,
   '{"provador_3d": true, "pix": true, "analytics": true}', true, 2),
  ('empresarial', 'Empresarial', 'Produtos e usuários ilimitados para operações maiores', 299, null, null,
   '{"provador_3d": true, "pix": true, "analytics": true}', false, 3)
on conflict (slug) do nothing;

alter table public.profiles add column if not exists company_id uuid references public.companies (id) on delete set null;
alter table public.profiles add column if not exists platform_role text check (platform_role in ('superadmin'));
create index if not exists profiles_company_idx on public.profiles (company_id);

