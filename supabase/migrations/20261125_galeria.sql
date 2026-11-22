-- =====================================================================
-- Migração 2026-11-25: galeria de fotos por categorias, com limites por plano
-- Rode no SQL Editor do Supabase depois da 20261124. Seguro para rodar de novo.
-- (O schema.sql completo já inclui tudo abaixo.)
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

-- Limites padrão dos planos existentes (o painel dev pode mudar depois)
update public.plans set max_gallery_categories = 3, max_gallery_photos = 30,
  features = features || '{"galeria": true}'::jsonb
where slug = 'essencial' and max_gallery_photos is null;
update public.plans set max_gallery_categories = 10, max_gallery_photos = 200,
  features = features || '{"galeria": true}'::jsonb
where slug = 'profissional' and max_gallery_photos is null;
update public.plans set features = features || '{"galeria": true}'::jsonb
where slug = 'empresarial';

notify pgrst, 'reload schema';
