-- =====================================================================
-- Migração 2026-11-24: galeria de fotos (categorias + fotos)
-- Rode no SQL Editor do Supabase em bancos criados antes desta versão.
-- (O schema.sql completo já inclui tudo abaixo.) Seguro para rodar de novo.
-- =====================================================================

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

drop trigger if exists set_updated_at on public.gallery_categories;
create trigger set_updated_at before update on public.gallery_categories for each row execute function public.set_updated_at();
drop trigger if exists set_updated_at on public.gallery_photos;
create trigger set_updated_at before update on public.gallery_photos for each row execute function public.set_updated_at();

-- Permissões e RLS (mesmo padrão do conteúdo do site)
grant select on public.gallery_categories, public.gallery_photos to anon;
grant select, insert, update, delete on public.gallery_categories, public.gallery_photos to authenticated;
grant all on public.gallery_categories, public.gallery_photos to service_role;

alter table public.gallery_categories enable row level security;
alter table public.gallery_photos enable row level security;

do $$
declare t text;
begin
  foreach t in array array['gallery_categories','gallery_photos']
  loop
    execute format('drop policy if exists "%s_public_read" on public.%I', t, t);
    execute format('create policy "%s_public_read" on public.%I for select using (active = true or public.is_staff())', t, t);
    execute format('drop policy if exists "%s_staff_write" on public.%I', t, t);
    execute format('create policy "%s_staff_write" on public.%I for all to authenticated using (public.is_staff()) with check (public.is_staff())', t, t);
  end loop;
end $$;

notify pgrst, 'reload schema';
