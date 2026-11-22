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

-- Funções-base
-- Empresa do usuário logado
create or replace function public.current_company_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select company_id from public.profiles where id = auth.uid();
$$;

-- Valor padrão de company_id: empresa do usuário logado (ou a definida pelo seed via app.seed_company).
-- Só preenche o padrão: quem decide se a gravação é permitida é o RLS (company_id = current_company_id()).
create or replace function public.default_company_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_company_id(), nullif(current_setting('app.seed_company', true), '')::uuid);
$$;

-- 2) Recursos da migração 20261123 (se ainda não aplicada) --------------
create table if not exists public.product_view_events (
  product_id  uuid not null references public.products (id) on delete cascade,
  visitor     text not null,
  day         date not null default current_date,
  primary key (product_id, visitor, day)
);
alter table public.quote_requests add column if not exists payment jsonb;
create unique index if not exists quote_requests_number_unique on public.quote_requests (quote_number) where quote_number is not null;

-- 3) Dados existentes viram a primeira empresa --------------------------
insert into public.companies (name, slug, plan_id, status)
select
  coalesce((select nullif(trim(store_name), '') from public.settings limit 1), '63 Uniformes'),
  '63uniformes',
  (select id from public.plans where slug = 'profissional'),
  'active'
where not exists (select 1 from public.companies);

do $$
declare
  c uuid := (select id from public.companies order by created_at limit 1);
  t text;
begin
  update public.profiles set company_id = c where company_id is null and role in ('admin', 'editor');

  foreach t in array array['categories','size_chart_templates','products','quote_requests','banners','testimonials','faqs']
  loop
    execute format('alter table public.%I add column if not exists company_id uuid references public.companies (id) on delete cascade', t);
    execute format('update public.%I set company_id = %L where company_id is null', t, c);
    execute format('alter table public.%I alter column company_id set not null', t);
    execute format('alter table public.%I alter column company_id set default public.default_company_id()', t);
  end loop;

  -- settings: de linha única (id = 1) para uma linha por empresa
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'settings' and column_name = 'id') then
    alter table public.settings add column if not exists company_id uuid references public.companies (id) on delete cascade;
    update public.settings set company_id = c where company_id is null;
    delete from public.settings where company_id is null;
    alter table public.settings drop column id;
    alter table public.settings add primary key (company_id);
  end if;

  update public.companies
  set owner_id = (select id from public.profiles where company_id = c and role = 'admin' order by created_at limit 1)
  where id = c and owner_id is null;
end $$;

alter table public.settings add column if not exists logo_url        text;
alter table public.settings add column if not exists hero_image_url  text;
alter table public.settings add column if not exists notify_email    text;
alter table public.settings add column if not exists ga_id           text;
alter table public.settings add column if not exists meta_pixel_id   text;
alter table public.settings add column if not exists pix_key         text;
alter table public.settings add column if not exists pix_name        text;
alter table public.settings add column if not exists pix_city        text;
alter table public.settings add column if not exists pix_deposit_pct int not null default 50;

-- Padrões que eram da 63 Uniformes deixam de valer para empresas novas
alter table public.settings alter column store_name drop default;
alter table public.settings alter column whatsapp drop default;
alter table public.settings alter column instagram drop default;
alter table public.settings alter column city drop default;
alter table public.settings alter column stats_clients drop default;
alter table public.settings alter column stats_pieces drop default;
alter table public.settings alter column stats_followers drop default;
alter table public.settings alter column tagline set default 'Uniformes com a cara da sua marca';

-- A empresa original usava a foto padrão no topo do site
update public.settings set hero_image_url = '/images/hero.jpg'
where hero_image_url is null and company_id = (select id from public.companies where slug = '63uniformes');

-- Slugs únicos por empresa (antes eram globais)
alter table public.categories drop constraint if exists categories_slug_key;
alter table public.products drop constraint if exists products_slug_key;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'categories_company_id_slug_key') then
    alter table public.categories add constraint categories_company_id_slug_key unique (company_id, slug);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_company_id_slug_key') then
    alter table public.products add constraint products_company_id_slug_key unique (company_id, slug);
  end if;
end $$;

create index if not exists products_company_idx on public.products (company_id);
create index if not exists quote_requests_company_idx on public.quote_requests (company_id, created_at desc);

-- 4) Funções, permissões e políticas (iguais ao schema.sql) -------------
-- ---------------------------------------------------------------------
-- FUNÇÕES AUXILIARES
-- ---------------------------------------------------------------------
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'editor') and company_id is not null
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and company_id is not null
  );
$$;

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and platform_role = 'superadmin');
$$;

-- Site no ar: assinatura ativa ou período de teste vigente
create or replace function public.company_is_live(p_company uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.companies c
    where c.id = p_company
      and (c.status = 'active' or (c.status = 'trial' and (c.trial_ends_at is null or c.trial_ends_at > now())))
  );
$$;

-- Dados públicos de uma empresa pelo subdomínio (o site não lê a tabela companies diretamente)
create or replace function public.get_public_company(p_slug text)
returns table (id uuid, name text, slug text, is_live boolean, features jsonb)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, c.name, c.slug, public.company_is_live(c.id), coalesce(p.features, '{}'::jsonb)
  from public.companies c
  left join public.plans p on p.id = c.plan_id
  where c.slug = lower(p_slug);
$$;

-- Subdomínio disponível? (cadastro e configurações)
create or replace function public.is_slug_available(p_slug text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (select 1 from public.companies where slug = lower(p_slug));
$$;

-- Limite de produtos do plano
create or replace function public.enforce_product_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_max int;
  v_count int;
begin
  select p.max_products into v_max
  from public.companies c join public.plans p on p.id = c.plan_id
  where c.id = new.company_id;
  if v_max is not null then
    select count(*) into v_count from public.products where company_id = new.company_id;
    if v_count >= v_max then
      raise exception 'Limite de % produtos do seu plano atingido. Faça upgrade para cadastrar mais.', v_max
        using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists products_plan_limit on public.products;
create trigger products_plan_limit before insert on public.products
  for each row execute function public.enforce_product_limit();

-- Cria o perfil quando um usuário é criado no Auth.
-- Papel e empresa NUNCA vêm dos metadados (o cadastro público poderia forjá-los):
-- são definidos pelo servidor com a chave service_role.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)), 'none')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Visualizações: 1 por visitante (IP + navegador, informado pelo gateway) por produto por dia
drop function if exists public.increment_product_view(text);
create or replace function public.increment_product_view(p_company uuid, p_slug text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product uuid;
  v_headers json;
  v_ip text;
  v_visitor text;
  v_rows int;
begin
  select id into v_product from public.products
  where company_id = p_company and slug = p_slug and active = true;
  if v_product is null then
    return;
  end if;

  v_headers := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  v_ip := coalesce(
    v_headers ->> 'cf-connecting-ip',
    v_headers ->> 'x-real-ip',
    split_part(coalesce(v_headers ->> 'x-forwarded-for', ''), ',', 1),
    'desconhecido'
  );
  v_visitor := md5(v_ip || '|' || coalesce(v_headers ->> 'user-agent', ''));

  insert into public.product_view_events (product_id, visitor) values (v_product, v_visitor)
  on conflict do nothing;
  get diagnostics v_rows = row_count;
  if v_rows > 0 then
    update public.products set views = views + 1 where id = v_product;
  end if;

  if random() < 0.01 then
    delete from public.product_view_events where day < current_date - 2;
  end if;
end;
$$;

-- Conteúdo inicial de uma empresa nova (configurações, tabelas de medidas e FAQ)
create or replace function public.setup_company(p_company uuid, p_store_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.settings (company_id, store_name) values (p_company, p_store_name)
  on conflict (company_id) do nothing;

  if not exists (select 1 from public.size_chart_templates where company_id = p_company) then
    insert into public.size_chart_templates (company_id, name, description, chart) values
      (p_company, 'Camiseta Tradicional Adulto', 'Modelagem unissex PP ao XGG',
       '{"columns":["Largura (cm)","Altura (cm)","Manga (cm)"],"rows":[{"size":"PP","values":["48","66","19"]},{"size":"P","values":["50","70","20"]},{"size":"M","values":["53","72","21"]},{"size":"G","values":["56","74","22"]},{"size":"GG","values":["59","76","23"]},{"size":"XG","values":["62","78","24"]},{"size":"XGG","values":["65","80","25"]}]}'),
      (p_company, 'Uniforme Esportivo (Camisa + Calção)', 'Conjunto esportivo adulto P ao XG',
       '{"columns":["Largura camisa (cm)","Altura camisa (cm)","Cintura calção (cm)","Comp. calção (cm)"],"rows":[{"size":"P","values":["49","69","70-78","44"]},{"size":"M","values":["52","71","78-86","46"]},{"size":"G","values":["55","73","86-94","48"]},{"size":"GG","values":["58","75","94-102","50"]},{"size":"XG","values":["61","77","102-110","52"]}]}'),
      (p_company, 'Camisa de Pesca Manga Longa', 'Manga longa com proteção UV',
       '{"columns":["Largura (cm)","Altura (cm)","Manga longa (cm)"],"rows":[{"size":"P","values":["51","71","60"]},{"size":"M","values":["54","73","62"]},{"size":"G","values":["57","75","64"]},{"size":"GG","values":["60","77","65"]},{"size":"XG","values":["63","79","66"]}]}'),
      (p_company, 'Camisa Polo', 'Polo piquet P ao XG',
       '{"columns":["Largura (cm)","Altura (cm)","Manga (cm)"],"rows":[{"size":"P","values":["50","69","21"]},{"size":"M","values":["53","71","22"]},{"size":"G","values":["56","73","23"]},{"size":"GG","values":["59","75","24"]},{"size":"XG","values":["62","77","25"]}]}'),
      (p_company, 'Camiseta Infantil', 'Tamanhos 2 ao 14',
       '{"columns":["Largura (cm)","Altura (cm)","Manga (cm)"],"rows":[{"size":"2","values":["30","40","13"]},{"size":"4","values":["33","44","14"]},{"size":"6","values":["36","48","15"]},{"size":"8","values":["38","52","16"]},{"size":"10","values":["41","56","17"]},{"size":"12","values":["44","60","18"]},{"size":"14","values":["46","63","19"]}]}');
  end if;

  if not exists (select 1 from public.faqs where company_id = p_company) then
    insert into public.faqs (company_id, question, answer, sort_order) values
      (p_company, 'Qual o pedido mínimo?', 'Depende do produto: o pedido mínimo aparece na página de cada peça.', 1),
      (p_company, 'Qual o prazo de produção?', 'O prazo é informado no orçamento e começa a contar após a aprovação da arte.', 2),
      (p_company, 'Como escolho o tamanho certo?', 'Use a tabela de medidas de cada produto ou o provador virtual 3D, quando disponível.', 3);
  end if;
end;
$$;

revoke execute on function public.setup_company(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- TRIGGERS updated_at
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['plans','companies','profiles','categories','size_chart_templates','products','quote_requests','banners','testimonials','faqs','settings']
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- PRIVILÉGIOS (GRANTS)
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;

revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;

grant select on public.plans, public.categories, public.products, public.banners, public.testimonials, public.faqs, public.settings to anon;
grant insert on public.quote_requests to anon;

grant select on public.plans, public.companies to authenticated;
grant select, insert, update, delete on
  public.categories, public.size_chart_templates, public.products, public.quote_requests,
  public.banners, public.testimonials, public.faqs
to authenticated;
grant select, update on public.settings to authenticated;
-- Perfil: o próprio usuário só altera o nome. Papel, empresa e acesso dev mudam pelo servidor (service_role).
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;

grant execute on function public.current_company_id() to authenticated;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.company_is_live(uuid) to anon, authenticated;
grant execute on function public.get_public_company(text) to anon, authenticated;
grant execute on function public.is_slug_available(text) to anon, authenticated;
grant execute on function public.increment_product_view(uuid, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.plans                enable row level security;
alter table public.companies            enable row level security;
alter table public.profiles             enable row level security;
alter table public.categories           enable row level security;
alter table public.size_chart_templates enable row level security;
alter table public.products             enable row level security;
alter table public.product_view_events  enable row level security;
alter table public.quote_requests       enable row level security;
alter table public.banners              enable row level security;
alter table public.testimonials         enable row level security;
alter table public.faqs                 enable row level security;
alter table public.settings             enable row level security;

-- Remove políticas antigas (versão de empresa única)
do $$
declare r record;
begin
  for r in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('plans','companies','profiles','categories','size_chart_templates','products','product_view_events','quote_requests','banners','testimonials','faqs','settings')
  loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- PLANOS: vitrine pública mostra os ativos; a gestão é feita pelo painel dev (service_role)
create policy "plans_read" on public.plans for select using (active = true);

-- EMPRESAS: cada usuário vê a própria empresa (o site usa get_public_company)
create policy "companies_read_own" on public.companies
  for select to authenticated using (id = public.current_company_id());

-- PERFIS: o usuário vê a si mesmo e a equipe da própria empresa; altera só o próprio nome
create policy "profiles_read" on public.profiles
  for select to authenticated
  using (id = auth.uid() or (public.is_staff() and company_id = public.current_company_id()));
create policy "profiles_update_self" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Conteúdo do site: visitantes leem o que está ativo de empresas no ar;
-- a equipe lê e altera somente os dados da própria empresa.
do $$
declare t text;
begin
  foreach t in array array['categories','products','banners','testimonials','faqs']
  loop
    execute format('create policy "%s_public_read" on public.%I for select to anon using (active = true and public.company_is_live(company_id))', t, t);
    execute format('create policy "%s_staff_read" on public.%I for select to authenticated using (company_id = public.current_company_id())', t, t);
    execute format('create policy "%s_staff_write" on public.%I for all to authenticated using (public.is_staff() and company_id = public.current_company_id()) with check (public.is_staff() and company_id = public.current_company_id())', t, t);
  end loop;
end $$;

create policy "size_templates_staff" on public.size_chart_templates
  for all to authenticated
  using (public.is_staff() and company_id = public.current_company_id())
  with check (public.is_staff() and company_id = public.current_company_id());

-- Orçamentos: visitante cria para uma empresa no ar; só a equipe da empresa lê/edita
create policy "quotes_public_insert" on public.quote_requests
  for insert to anon, authenticated
  with check (status = 'novo' and payment is null and public.company_is_live(company_id));
create policy "quotes_staff_select" on public.quote_requests
  for select to authenticated using (public.is_staff() and company_id = public.current_company_id());
create policy "quotes_staff_update" on public.quote_requests
  for update to authenticated
  using (public.is_staff() and company_id = public.current_company_id())
  with check (public.is_staff() and company_id = public.current_company_id());
create policy "quotes_staff_delete" on public.quote_requests
  for delete to authenticated using (public.is_staff() and company_id = public.current_company_id());

-- Configurações: leitura pública de empresas no ar; equipe lê; só admin da empresa altera
create policy "settings_public_read" on public.settings
  for select to anon using (public.company_is_live(company_id));
create policy "settings_staff_read" on public.settings
  for select to authenticated using (company_id = public.current_company_id());
create policy "settings_admin_write" on public.settings
  for update to authenticated
  using (public.is_admin() and company_id = public.current_company_id())
  with check (public.is_admin() and company_id = public.current_company_id());

-- product_view_events: sem políticas (somente a função security definer grava)

-- ---------------------------------------------------------------------
-- STORAGE: bucket público "media"; cada empresa grava só na pasta <company_id>/
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do update set public = true;

drop policy if exists "media_public_read" on storage.objects;
create policy "media_public_read" on storage.objects
  for select using (bucket_id = 'media');

drop policy if exists "media_staff_insert" on storage.objects;
create policy "media_staff_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'media' and public.is_staff() and (storage.foldername(name))[1] = public.current_company_id()::text);

drop policy if exists "media_staff_update" on storage.objects;
create policy "media_staff_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'media' and public.is_staff() and (storage.foldername(name))[1] = public.current_company_id()::text);

drop policy if exists "media_staff_delete" on storage.objects;
create policy "media_staff_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'media' and public.is_staff() and (storage.foldername(name))[1] = public.current_company_id()::text);

-- Atualiza o cache de schema da API (PostgREST)
notify pgrst, 'reload schema';
