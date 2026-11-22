-- =====================================================================
-- Migração 2026-11-23: segurança e PIX
-- Rode no SQL Editor do Supabase em bancos criados antes desta versão.
-- (O schema.sql completo já inclui tudo abaixo.) Seguro para rodar de novo.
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
as $$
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
$$;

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

-- Atualiza o cache de schema da API (PostgREST)
notify pgrst, 'reload schema';
