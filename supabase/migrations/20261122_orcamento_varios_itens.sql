-- =====================================================================
-- Migração: orçamento com vários itens (carrinho de orçamento)
-- Rode no SQL Editor do Supabase em bancos criados antes desta versão.
-- (O schema.sql completo já inclui estas colunas.)
-- =====================================================================
alter table public.quote_requests add column if not exists quote_number text;
alter table public.quote_requests add column if not exists document     text;
alter table public.quote_requests add column if not exists address      text;
alter table public.quote_requests add column if not exists city         text;
alter table public.quote_requests add column if not exists items        jsonb not null default '[]'::jsonb;
alter table public.quote_requests add column if not exists preferences  jsonb not null default '{}'::jsonb;

create index if not exists quote_requests_number_idx on public.quote_requests (quote_number);

-- Atualiza o cache de schema da API (PostgREST)
notify pgrst, 'reload schema';
