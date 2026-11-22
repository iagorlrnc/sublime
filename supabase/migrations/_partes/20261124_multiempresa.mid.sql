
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
