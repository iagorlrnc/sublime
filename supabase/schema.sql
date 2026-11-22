-- =====================================================================
-- CATÁLOGO UNIFORMES (SaaS multiempresa) - Schema do banco (Supabase / PostgreSQL)
-- Instalação nova: execute este arquivo no SQL Editor do Supabase (uma única vez).
-- Depois, opcionalmente, o seed.sql (empresa de demonstração "63 Uniformes").
-- Banco que já existia (versão de empresa única)? Use as migrações em supabase/migrations.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- PLANOS DA PLATAFORMA
-- features: { "provador_3d": bool, "pix": bool, "analytics": bool }
-- max_products / max_users nulos = ilimitado
-- ---------------------------------------------------------------------
create table if not exists public.plans (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique,
  name           text not null,
  description    text,
  price_monthly  numeric(10, 2) not null default 0,
  max_products   int check (max_products is null or max_products >= 0),
  max_users      int check (max_users is null or max_users >= 1),
  max_gallery_categories int check (max_gallery_categories is null or max_gallery_categories >= 0),
  max_gallery_photos     int check (max_gallery_photos is null or max_gallery_photos >= 0),
  features       jsonb not null default '{}'::jsonb,
  highlighted    boolean not null default false,
  active         boolean not null default true,
  sort_order     int not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- EMPRESAS (tenants). O site de cada uma fica em <slug>.<domínio>
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- PERFIS / PAPÉIS
--  role          = papel dentro da empresa (admin, editor, none)
--  platform_role = 'superadmin' dá acesso ao painel dev (controle da plataforma)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  email          text,
  full_name      text,
  role           text not null default 'none' check (role in ('admin', 'editor', 'none')),
  company_id     uuid references public.companies (id) on delete set null,
  platform_role  text check (platform_role in ('superadmin')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists profiles_company_idx on public.profiles (company_id);

-- >>> FUNÇÕES-BASE (copiado também nas migrações)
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
-- <<< FUNÇÕES-BASE

-- ---------------------------------------------------------------------
-- CATEGORIAS
-- ---------------------------------------------------------------------
create table if not exists public.categories (
  id           uuid primary key default gen_random_uuid(),
  company_id   uuid not null default public.default_company_id() references public.companies (id) on delete cascade,
  name         text not null,
  slug         text not null,
  description  text,
  image_url    text,
  sort_order   int not null default 0,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (company_id, slug)
);

-- ---------------------------------------------------------------------
-- MODELOS DE TABELA DE MEDIDAS (por empresa)
-- chart = { "columns": [...], "rows": [ { "size": "P", "values": [...] } ] }
-- ---------------------------------------------------------------------
create table if not exists public.size_chart_templates (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null default public.default_company_id() references public.companies (id) on delete cascade,
  name        text not null,
  description text,
  chart       jsonb not null default '{"columns": [], "rows": []}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- PRODUTOS
-- ---------------------------------------------------------------------
create table if not exists public.products (
  id                 uuid primary key default gen_random_uuid(),
  company_id         uuid not null default public.default_company_id() references public.companies (id) on delete cascade,
  name               text not null,
  slug               text not null,
  short_description  text,
  description        text,
  category_id        uuid references public.categories (id) on delete set null,
  price              numeric(10, 2),
  price_note         text default 'a partir de',
  min_quantity       int default 1,
  production_time    text,
  fabric             text,
  customization      text[] not null default '{}',
  colors             jsonb not null default '[]'::jsonb,
  sizes              text[] not null default '{}',
  size_chart         jsonb not null default '{"columns": [], "rows": []}'::jsonb,
  images             text[] not null default '{}',
  tags               text[] not null default '{}',
  featured           boolean not null default false,
  active             boolean not null default true,
  sort_order         int not null default 0,
  views              int not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (company_id, slug)
);

create index if not exists products_company_idx on public.products (company_id);
create index if not exists products_category_idx on public.products (category_id);
create index if not exists products_active_idx on public.products (active);

-- Visualizações: no máximo 1 por visitante por produto por dia
create table if not exists public.product_view_events (
  product_id  uuid not null references public.products (id) on delete cascade,
  visitor     text not null,
  day         date not null default current_date,
  primary key (product_id, visitor, day)
);

-- ---------------------------------------------------------------------
-- PEDIDOS DE ORÇAMENTO (LEADS)
-- ---------------------------------------------------------------------
create table if not exists public.quote_requests (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null default public.default_company_id() references public.companies (id) on delete cascade,
  name          text not null,
  email         text,
  phone         text not null,
  company       text,
  product_id    uuid references public.products (id) on delete set null,
  product_name  text,
  quantity      int,
  sizes         text,
  message       text,
  source        text not null default 'site',
  status        text not null default 'novo'
                check (status in ('novo', 'em_andamento', 'orcamento_enviado', 'fechado', 'perdido')),
  notes         text,
  quote_number  text,
  document      text,
  address       text,
  city          text,
  items         jsonb not null default '[]'::jsonb,
  preferences   jsonb not null default '{}'::jsonb,
  payment       jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists quote_requests_company_idx on public.quote_requests (company_id, created_at desc);
create index if not exists quote_requests_status_idx on public.quote_requests (status);
create unique index if not exists quote_requests_number_unique on public.quote_requests (quote_number) where quote_number is not null;

-- ---------------------------------------------------------------------
-- BANNERS, DEPOIMENTOS E PERGUNTAS FREQUENTES
-- ---------------------------------------------------------------------
create table if not exists public.banners (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null default public.default_company_id() references public.companies (id) on delete cascade,
  title         text not null,
  subtitle      text,
  image_url     text,
  button_label  text,
  button_link   text,
  active        boolean not null default true,
  sort_order    int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.testimonials (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null default public.default_company_id() references public.companies (id) on delete cascade,
  name        text not null,
  company     text,
  content     text not null,
  rating      int not null default 5 check (rating between 1 and 5),
  avatar_url  text,
  active      boolean not null default true,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.faqs (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null default public.default_company_id() references public.companies (id) on delete cascade,
  question    text not null,
  answer      text not null,
  active      boolean not null default true,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- CONFIGURAÇÕES DO SITE (uma linha por empresa)
-- ---------------------------------------------------------------------
create table if not exists public.settings (
  company_id       uuid primary key references public.companies (id) on delete cascade,
  store_name       text not null,
  tagline          text default 'Uniformes com a cara da sua marca',
  hero_title       text default 'Uniformes que vestem a sua marca',
  hero_subtitle    text default 'Camisetas personalizadas, uniformes esportivos e profissionais com qualidade e acabamento impecável.',
  about            text,
  logo_url         text,
  hero_image_url   text,
  whatsapp         text,
  phone            text,
  email            text,
  notify_email     text,
  instagram        text,
  address          text,
  city             text,
  opening_hours    text default 'Seg a Sex: 08h às 18h',
  maps_url         text,
  stats_clients    text,
  stats_pieces     text,
  stats_followers  text,
  ga_id            text,
  meta_pixel_id    text,
  pix_key          text,
  pix_name         text,
  pix_city         text,
  pix_deposit_pct  int not null default 50 check (pix_deposit_pct between 1 and 100),
  updated_at       timestamptz not null default now()
);

-- >>> FUNÇÕES E POLÍTICAS (copiado também nas migrações)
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
-- <<< FUNÇÕES E POLÍTICAS

-- =====================================================================
-- GALERIA DE FOTOS POR CATEGORIAS (igual à migração 20261125_galeria.sql)
-- =====================================================================
-- >>> GALERIA
-- ---------------------------------------------------------------------
-- Limites da galeria em cada plano (nulo = ilimitado; 0 = sem galeria)
-- ---------------------------------------------------------------------
alter table public.plans add column if not exists max_gallery_categories int
  check (max_gallery_categories is null or max_gallery_categories >= 0);
alter table public.plans add column if not exists max_gallery_photos int
  check (max_gallery_photos is null or max_gallery_photos >= 0);

-- ---------------------------------------------------------------------
-- CATEGORIAS DA GALERIA (ex.: "Uniformes esportivos", "Eventos", "Bastidores")
-- ---------------------------------------------------------------------
create table if not exists public.gallery_categories (
  id           uuid primary key default gen_random_uuid(),
  company_id   uuid not null default public.default_company_id() references public.companies (id) on delete cascade,
  name         text not null,
  slug         text not null,
  description  text,
  sort_order   int not null default 0,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (company_id, slug)
);

-- ---------------------------------------------------------------------
-- FOTOS DA GALERIA
-- ---------------------------------------------------------------------
create table if not exists public.gallery_photos (
  id           uuid primary key default gen_random_uuid(),
  company_id   uuid not null default public.default_company_id() references public.companies (id) on delete cascade,
  category_id  uuid not null references public.gallery_categories (id) on delete cascade,
  image_url    text not null,
  caption      text,
  sort_order   int not null default 0,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists gallery_categories_company_idx on public.gallery_categories (company_id, sort_order);
create index if not exists gallery_photos_category_idx on public.gallery_photos (category_id, sort_order);
create index if not exists gallery_photos_company_idx on public.gallery_photos (company_id);

-- A foto precisa ser de uma categoria da mesma empresa
create or replace function public.gallery_photo_same_company()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.gallery_categories where id = new.category_id and company_id = new.company_id) then
    raise exception 'Categoria da galeria inválida.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Limites do plano (categorias e fotos)
create or replace function public.enforce_gallery_limits()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_max int;
  v_count int;
begin
  if tg_table_name = 'gallery_categories' then
    select p.max_gallery_categories into v_max
    from public.companies c join public.plans p on p.id = c.plan_id where c.id = new.company_id;
    if v_max is not null then
      select count(*) into v_count from public.gallery_categories where company_id = new.company_id;
      if v_count >= v_max then
        raise exception '%', case when v_max = 0
          then 'A galeria de fotos não está disponível no seu plano.'
          else format('Seu plano permite até %s categorias na galeria. Faça upgrade para criar mais.', v_max) end
          using errcode = 'P0001';
      end if;
    end if;
  else
    select p.max_gallery_photos into v_max
    from public.companies c join public.plans p on p.id = c.plan_id where c.id = new.company_id;
    if v_max is not null then
      select count(*) into v_count from public.gallery_photos where company_id = new.company_id;
      if v_count >= v_max then
        raise exception '%', case when v_max = 0
          then 'A galeria de fotos não está disponível no seu plano.'
          else format('Seu plano permite até %s fotos na galeria. Faça upgrade ou remova fotos antigas.', v_max) end
          using errcode = 'P0001';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists gallery_categories_plan_limit on public.gallery_categories;
create trigger gallery_categories_plan_limit before insert on public.gallery_categories
  for each row execute function public.enforce_gallery_limits();

drop trigger if exists gallery_photos_plan_limit on public.gallery_photos;
create trigger gallery_photos_plan_limit before insert on public.gallery_photos
  for each row execute function public.enforce_gallery_limits();

drop trigger if exists gallery_photos_same_company on public.gallery_photos;
create trigger gallery_photos_same_company before insert or update on public.gallery_photos
  for each row execute function public.gallery_photo_same_company();

drop trigger if exists set_updated_at on public.gallery_categories;
create trigger set_updated_at before update on public.gallery_categories for each row execute function public.set_updated_at();
drop trigger if exists set_updated_at on public.gallery_photos;
create trigger set_updated_at before update on public.gallery_photos for each row execute function public.set_updated_at();

-- Permissões e RLS (mesmo padrão do conteúdo do site)
revoke all on public.gallery_categories, public.gallery_photos from anon, authenticated;
grant all on public.gallery_categories, public.gallery_photos to service_role;
grant select on public.gallery_categories, public.gallery_photos to anon;
grant select, insert, update, delete on public.gallery_categories, public.gallery_photos to authenticated;

alter table public.gallery_categories enable row level security;
alter table public.gallery_photos enable row level security;

do $$
declare t text;
begin
  foreach t in array array['gallery_categories','gallery_photos']
  loop
    execute format('drop policy if exists "%s_public_read" on public.%I', t, t);
    execute format('create policy "%s_public_read" on public.%I for select to anon using (active = true and public.company_is_live(company_id))', t, t);
    execute format('drop policy if exists "%s_staff_read" on public.%I', t, t);
    execute format('create policy "%s_staff_read" on public.%I for select to authenticated using (company_id = public.current_company_id())', t, t);
    execute format('drop policy if exists "%s_staff_write" on public.%I', t, t);
    execute format('create policy "%s_staff_write" on public.%I for all to authenticated using (public.is_staff() and company_id = public.current_company_id()) with check (public.is_staff() and company_id = public.current_company_id())', t, t);
  end loop;
end $$;
-- <<< GALERIA

-- ---------------------------------------------------------------------
-- PLANOS PADRÃO (editáveis no painel dev)
-- ---------------------------------------------------------------------
insert into public.plans (slug, name, description, price_monthly, max_products, max_users, max_gallery_categories, max_gallery_photos, features, highlighted, sort_order) values
  ('essencial', 'Essencial', 'Catálogo online com orçamento em PDF e PIX', 79, 30, 2, 3, 30,
   '{"provador_3d": false, "pix": true, "analytics": false, "galeria": true}', false, 1),
  ('profissional', 'Profissional', 'Tudo do Essencial + provador virtual 3D e marketing', 149, 150, 5, 10, 200,
   '{"provador_3d": true, "pix": true, "analytics": true, "galeria": true}', true, 2),
  ('empresarial', 'Empresarial', 'Produtos e usuários ilimitados para operações maiores', 299, null, null, null, null,
   '{"provador_3d": true, "pix": true, "analytics": true, "galeria": true}', false, 3)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------
-- PRIMEIRO ACESSO
-- Crie o superadmin da plataforma com:  npm run create-superadmin
-- ---------------------------------------------------------------------
