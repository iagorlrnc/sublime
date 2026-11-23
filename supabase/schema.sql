-- =====================================================================
-- 63 UNIFORMES - Schema do banco de dados (Supabase / PostgreSQL)
-- Execute este arquivo no SQL Editor do Supabase (uma única vez).
-- Depois execute o seed.sql (opcional, dados de exemplo).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- PERFIS / PAPÉIS
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text,
  role        text not null default 'none' check (role in ('admin', 'editor', 'none')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Cria automaticamente o perfil quando um usuário é criado no Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'role', 'none')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Funções auxiliares para RLS
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'editor')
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
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Atualiza updated_at automaticamente
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- CATEGORIAS
-- ---------------------------------------------------------------------
create table if not exists public.categories (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  slug         text not null unique,
  description  text,
  image_url    text,
  sort_order   int not null default 0,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- MODELOS DE TABELA DE MEDIDAS (reutilizáveis entre produtos)
-- chart = { "columns": ["Largura (cm)", "Altura (cm)"],
--           "rows": [ { "size": "P", "values": ["50", "70"] } ] }
-- ---------------------------------------------------------------------
create table if not exists public.size_chart_templates (
  id          uuid primary key default gen_random_uuid(),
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
  name               text not null,
  slug               text not null unique,
  short_description  text,
  description        text,
  category_id        uuid references public.categories (id) on delete set null,
  price              numeric(10, 2),
  price_note         text default 'a partir de',
  min_quantity       int default 1,
  production_time    text,
  fabric             text,
  customization      text[] not null default '{}',
  colors             jsonb not null default '[]'::jsonb,   -- [{ "name": "Azul", "hex": "#1D1FD8" }]
  sizes              text[] not null default '{}',          -- ["P","M","G","GG"]
  size_chart         jsonb not null default '{"columns": [], "rows": []}'::jsonb,
  images             text[] not null default '{}',
  tags               text[] not null default '{}',
  featured           boolean not null default false,
  active             boolean not null default true,
  sort_order         int not null default 0,
  views              int not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists products_category_idx on public.products (category_id);
create index if not exists products_active_idx on public.products (active);

-- Contador de visualizações: ver a seção "VISUALIZAÇÕES, Nº DO ORÇAMENTO E PIX" no final do arquivo.

-- ---------------------------------------------------------------------
-- PEDIDOS DE ORÇAMENTO (LEADS)
-- ---------------------------------------------------------------------
create table if not exists public.quote_requests (
  id            uuid primary key default gen_random_uuid(),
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
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Migração: orçamento com vários itens (carrinho de orçamento).
-- Seguro para rodar novamente em bancos já existentes.
alter table public.quote_requests add column if not exists quote_number text;
alter table public.quote_requests add column if not exists document     text;
alter table public.quote_requests add column if not exists address      text;
alter table public.quote_requests add column if not exists city         text;
alter table public.quote_requests add column if not exists items        jsonb not null default '[]'::jsonb;
alter table public.quote_requests add column if not exists preferences  jsonb not null default '{}'::jsonb;

create index if not exists quote_requests_status_idx on public.quote_requests (status);
create index if not exists quote_requests_number_idx on public.quote_requests (quote_number);
create index if not exists quote_requests_created_idx on public.quote_requests (created_at desc);

-- ---------------------------------------------------------------------
-- BANNERS (carrossel da página inicial)
-- ---------------------------------------------------------------------
create table if not exists public.banners (
  id            uuid primary key default gen_random_uuid(),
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

-- ---------------------------------------------------------------------
-- DEPOIMENTOS
-- ---------------------------------------------------------------------
create table if not exists public.testimonials (
  id          uuid primary key default gen_random_uuid(),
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

-- ---------------------------------------------------------------------
-- GALERIA DE FOTOS (categorias + fotos dos trabalhos entregues)
-- ---------------------------------------------------------------------
create table if not exists public.gallery_categories (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  slug         text not null unique,
  description  text,
  sort_order   int not null default 0,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.gallery_photos (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid not null references public.gallery_categories (id) on delete cascade,
  image_url    text not null,
  caption      text,
  sort_order   int not null default 0,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists gallery_categories_order_idx on public.gallery_categories (sort_order);
create index if not exists gallery_photos_category_idx on public.gallery_photos (category_id, sort_order);

-- ---------------------------------------------------------------------
-- PERGUNTAS FREQUENTES
-- ---------------------------------------------------------------------
create table if not exists public.faqs (
  id          uuid primary key default gen_random_uuid(),
  question    text not null,
  answer      text not null,
  active      boolean not null default true,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- CONFIGURAÇÕES DA LOJA (linha única, id = 1)
-- ---------------------------------------------------------------------
create table if not exists public.settings (
  id               int primary key default 1 check (id = 1),
  store_name       text not null default '63 Uniformes',
  tagline          text default 'Referência em uniformes profissionais!',
  hero_title       text default 'Uniformes que vestem a sua marca',
  hero_subtitle    text default 'Camisetas personalizadas, uniformes esportivos, profissionais e camisetas para pesca com qualidade e acabamento impecável.',
  about            text,
  whatsapp         text default '5563999999999',
  phone            text,
  email            text,
  instagram        text default '63uniformespmw',
  address          text,
  city             text default 'Palmas - TO',
  opening_hours    text default 'Seg a Sex: 08h às 18h | Sáb: 08h às 12h',
  maps_url         text,
  stats_clients    text default '+1.000',
  stats_pieces     text default '+50 mil',
  stats_followers  text default '+16 mil',
  updated_at       timestamptz not null default now()
);

insert into public.settings (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- TRIGGERS updated_at
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles','categories','size_chart_templates','products','quote_requests','banners','testimonials','gallery_categories','gallery_photos','faqs','settings']
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- PRIVILÉGIOS DE ACESSO (GRANTS) + ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;

grant select on public.categories, public.products, public.banners, public.testimonials, public.gallery_categories, public.gallery_photos, public.faqs, public.settings to anon;
grant insert on public.quote_requests to anon;

grant select, insert, update, delete on
  public.categories,
  public.size_chart_templates,
  public.products,
  public.quote_requests,
  public.banners,
  public.testimonials,
  public.gallery_categories,
  public.gallery_photos,
  public.faqs
to authenticated;

grant select, update on public.settings to authenticated;
grant select, update, delete on public.profiles to authenticated;
grant all on all tables in schema public to service_role;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.is_admin() to authenticated;

alter table public.profiles             enable row level security;
alter table public.categories           enable row level security;
alter table public.size_chart_templates enable row level security;
alter table public.products             enable row level security;
alter table public.quote_requests       enable row level security;
alter table public.banners              enable row level security;
alter table public.testimonials         enable row level security;
alter table public.gallery_categories   enable row level security;
alter table public.gallery_photos       enable row level security;
alter table public.faqs                 enable row level security;
alter table public.settings             enable row level security;

-- PROFILES
drop policy if exists "profiles_select_self_or_staff" on public.profiles;
create policy "profiles_select_self_or_staff" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_staff());

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin" on public.profiles
  for update to authenticated using (public.is_admin() or id = auth.uid())
  with check (public.is_admin() or (id = auth.uid() and role = (select p.role from public.profiles p where p.id = auth.uid())));

drop policy if exists "profiles_delete_admin" on public.profiles;
create policy "profiles_delete_admin" on public.profiles
  for delete to authenticated using (public.is_admin());

-- Conteúdo público (leitura de itens ativos / staff vê tudo; escrita só staff)
do $$
declare t text;
begin
  foreach t in array array['categories','products','banners','testimonials','gallery_categories','gallery_photos','faqs']
  loop
    execute format('drop policy if exists "%s_public_read" on public.%I', t, t);
    execute format('create policy "%s_public_read" on public.%I for select using (active = true or public.is_staff())', t, t);
    execute format('drop policy if exists "%s_staff_write" on public.%I', t, t);
    execute format('create policy "%s_staff_write" on public.%I for all to authenticated using (public.is_staff()) with check (public.is_staff())', t, t);
  end loop;
end $$;

-- Modelos de tabela de medidas: só staff
drop policy if exists "size_templates_staff" on public.size_chart_templates;
create policy "size_templates_staff" on public.size_chart_templates
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- Orçamentos: qualquer visitante pode criar, só staff lê/edita
drop policy if exists "quotes_public_insert" on public.quote_requests;
create policy "quotes_public_insert" on public.quote_requests
  for insert to anon, authenticated with check (status = 'novo');

drop policy if exists "quotes_staff_select" on public.quote_requests;
create policy "quotes_staff_select" on public.quote_requests
  for select to authenticated using (public.is_staff());

drop policy if exists "quotes_staff_update" on public.quote_requests;
create policy "quotes_staff_update" on public.quote_requests
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "quotes_staff_delete" on public.quote_requests;
create policy "quotes_staff_delete" on public.quote_requests
  for delete to authenticated using (public.is_staff());

-- Configurações: leitura pública, escrita apenas admin
drop policy if exists "settings_public_read" on public.settings;
create policy "settings_public_read" on public.settings for select using (true);

drop policy if exists "settings_admin_write" on public.settings;
create policy "settings_admin_write" on public.settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- STORAGE (bucket público para imagens)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do update set public = true;

drop policy if exists "media_public_read" on storage.objects;
create policy "media_public_read" on storage.objects
  for select using (bucket_id = 'media');

drop policy if exists "media_staff_insert" on storage.objects;
create policy "media_staff_insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'media' and public.is_staff());

drop policy if exists "media_staff_update" on storage.objects;
create policy "media_staff_update" on storage.objects
  for update to authenticated using (bucket_id = 'media' and public.is_staff());

drop policy if exists "media_staff_delete" on storage.objects;
create policy "media_staff_delete" on storage.objects
  for delete to authenticated using (bucket_id = 'media' and public.is_staff());

-- =====================================================================
-- VISUALIZAÇÕES, Nº DO ORÇAMENTO E PIX
-- =====================================================================
-- ---------------------------------------------------------------------
-- 1) Visualizações: no máximo 1 por visitante (IP + navegador) por produto por dia
-- ---------------------------------------------------------------------
create table if not exists public.product_view_events (
  product_id  uuid not null references public.products (id) on delete cascade,
  visitor     text not null,
  day         date not null default current_date,
  primary key (product_id, visitor, day)
);

-- Só a função (security definer) grava aqui; ninguém lê pela API.
alter table public.product_view_events enable row level security;
revoke all on public.product_view_events from anon, authenticated;

create or replace function public.increment_product_view(p_slug text)
returns void
language plpgsql
security definer
set search_path = public
as $
declare
  v_product uuid;
  v_headers json;
  v_ip text;
  v_visitor text;
  v_rows int;
begin
  select id into v_product from public.products where slug = p_slug and active = true;
  if v_product is null then
    return;
  end if;

  -- IP real do visitante, informado pelo gateway do Supabase (não é controlado pelo navegador)
  v_headers := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  v_ip := coalesce(
    v_headers ->> 'cf-connecting-ip',
    v_headers ->> 'x-real-ip',
    split_part(coalesce(v_headers ->> 'x-forwarded-for', ''), ',', 1),
    'desconhecido'
  );
  v_visitor := md5(v_ip || '|' || coalesce(v_headers ->> 'user-agent', ''));

  insert into public.product_view_events (product_id, visitor)
  values (v_product, v_visitor)
  on conflict do nothing;
  get diagnostics v_rows = row_count;

  if v_rows > 0 then
    update public.products set views = views + 1 where id = v_product;
  end if;

  -- Limpeza ocasional (a contagem fica em products.views; os eventos só servem para deduplicar)
  if random() < 0.01 then
    delete from public.product_view_events where day < current_date - 2;
  end if;
end;
$;

grant execute on function public.increment_product_view(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 2) Número do orçamento único
-- ---------------------------------------------------------------------
create unique index if not exists quote_requests_number_unique
  on public.quote_requests (quote_number)
  where quote_number is not null;

-- ---------------------------------------------------------------------
-- 3) PIX: dados de recebimento e cobrança por orçamento
-- ---------------------------------------------------------------------
alter table public.settings add column if not exists pix_key          text;
alter table public.settings add column if not exists pix_name         text;
alter table public.settings add column if not exists pix_city         text;
alter table public.settings add column if not exists pix_deposit_pct  int not null default 50
  check (pix_deposit_pct between 1 and 100);

alter table public.quote_requests add column if not exists payment jsonb;


-- ---------------------------------------------------------------------
-- PROMOVER UM USUÁRIO A ADMINISTRADOR
-- Após criar o usuário em Authentication > Users, rode:
--   update public.profiles set role = 'admin' where email = 'seu@email.com';
-- ---------------------------------------------------------------------
