-- =====================================================================
-- SUBLIME - Migração de marca (63 Uniformes -> Sublime)
-- Execute uma única vez no SQL Editor do Supabase em um banco que já
-- foi populado com os dados antigos. Revise e-mail / Instagram abaixo
-- antes de rodar.
-- =====================================================================

alter table public.settings alter column store_name set default 'Sublime';
alter table public.settings alter column instagram  set default 'sublimesports';

update public.settings set
  store_name = 'Sublime',
  email      = 'contato@sublime.com.br',  -- ajuste para o e-mail real
  instagram  = 'sublimesports',           -- ajuste para o @ real (sem o @)
  about      = replace(replace(about, '63 Uniformes', 'Sublime'), '63 UNIFORMES', 'SUBLIME');

-- Substitui menções à marca antiga em qualquer outro texto cadastrado
update public.settings set
  tagline       = replace(tagline,       '63 Uniformes', 'Sublime'),
  hero_title    = replace(hero_title,    '63 Uniformes', 'Sublime'),
  hero_subtitle = replace(hero_subtitle, '63 Uniformes', 'Sublime');

update public.categories set description = replace(description, '63 Uniformes', 'Sublime')
  where description like '%63 Uniformes%';

update public.products set
  short_description = replace(short_description, '63 Uniformes', 'Sublime'),
  description       = replace(description,       '63 Uniformes', 'Sublime')
  where short_description like '%63 Uniformes%' or description like '%63 Uniformes%';

update public.banners set
  title    = replace(title,    '63 Uniformes', 'Sublime'),
  subtitle = replace(subtitle, '63 Uniformes', 'Sublime')
  where title like '%63 Uniformes%' or subtitle like '%63 Uniformes%';

update public.testimonials set content = replace(content, '63 Uniformes', 'Sublime')
  where content like '%63 Uniformes%';

update public.faqs set
  question = replace(question, '63 Uniformes', 'Sublime'),
  answer   = replace(answer,   '63 Uniformes', 'Sublime')
  where question like '%63 Uniformes%' or answer like '%63 Uniformes%';
