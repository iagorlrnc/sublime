-- =====================================================================
-- CATÁLOGO UNIFORMES - Dados de demonstração (Seed)
-- Cria a empresa "63 Uniformes" (site em 63uniformes.<domínio>) com catálogo completo.
-- Execute no SQL Editor do Supabase APÓS o schema.sql. É idempotente.
-- =====================================================================

-- ---------------------------------------------------------------------
-- EMPRESA DE DEMONSTRAÇÃO
-- ---------------------------------------------------------------------
insert into public.companies (name, slug, plan_id, status)
values ('63 Uniformes', '63uniformes', (select id from public.plans where slug = 'profissional'), 'active')
on conflict (slug) do nothing;

-- As inserções abaixo usam esta empresa como company_id padrão (default_company_id)
select set_config('app.seed_company', (select id::text from public.companies where slug = '63uniformes'), false);

insert into public.settings (company_id, store_name) values (public.default_company_id(), '63 Uniformes')
on conflict (company_id) do nothing;

-- ---------------------------------------------------------------------
-- CONFIGURAÇÕES DO SITE
-- ---------------------------------------------------------------------
update public.settings
set
  store_name      = '63 Uniformes',
  tagline         = 'Referência em uniformes profissionais!',
  hero_title      = 'Uniformes que vestem a sua marca',
  hero_subtitle   = 'Camisetas personalizadas, uniformes esportivos, profissionais e camisetas para pesca com qualidade, conforto e acabamento impecável.',
  about           = E'A 63 Uniformes nasceu em Palmas - TO com um propósito: vestir empresas, equipes e pessoas com uniformes de qualidade, que transmitem identidade e orgulho.

Trabalhamos com as melhores malhas e as técnicas mais modernas de personalização — sublimação total, silk screen, DTF e bordado computadorizado — para entregar peças duráveis, confortáveis e com acabamento impecável.',
  hero_image_url  = '/images/hero.jpg',
  whatsapp        = '5563999999999',
  phone           = '(63) 99999-9999',
  email           = 'contato@63uniformes.com.br',
  instagram       = '63uniformespmw',
  address         = 'Palmas - Tocantins',
  city            = 'Palmas - TO',
  opening_hours   = 'Seg a Sex: 08h às 18h | Sáb: 08h às 12h',
  stats_clients   = '+1.000',
  stats_pieces    = '+50 mil',
  stats_followers = '+16 mil'
where company_id = public.default_company_id();

-- ---------------------------------------------------------------------
-- CATEGORIAS
-- ---------------------------------------------------------------------
insert into public.categories (name, slug, description, image_url, sort_order, active) values
  ('Camisetas Personalizadas', 'camisetas-personalizadas', 'Camisetas com a sua arte para eventos, empresas, igrejas, formaturas e muito mais.', '/images/camiseta-personalizada.png', 1, true),
  ('Uniformes Esportivos',     'uniformes-esportivos',     'Jogos completos para futebol, futsal, vôlei, corrida e ciclismo com sublimação total.', null, 2, true),
  ('Camisetas para Pesca',     'camisetas-para-pesca',     'Proteção UV50+, tecido leve e estampas exclusivas para o seu torneio ou equipe.', null, 3, true),
  ('Uniformes Profissionais',  'uniformes-profissionais',  'Polos, camisas, jalecos e fardamentos que valorizam a imagem da sua empresa.', '/images/polo-empresarial.png', 4, true)
on conflict (company_id, slug) do nothing;

-- ---------------------------------------------------------------------
-- MODELOS DE TABELA DE MEDIDAS
-- ---------------------------------------------------------------------
insert into public.size_chart_templates (name, description, chart)
select * from (values
  (
    'Camiseta Tradicional Adulto',
    'Modelagem unissex PP ao XGG',
    '{"columns":["Largura (cm)","Altura (cm)","Manga (cm)"],"rows":[{"size":"PP","values":["48","66","19"]},{"size":"P","values":["50","70","20"]},{"size":"M","values":["53","72","21"]},{"size":"G","values":["56","74","22"]},{"size":"GG","values":["59","76","23"]},{"size":"XG","values":["62","78","24"]},{"size":"XGG","values":["65","80","25"]}]}'::jsonb
  ),
  (
    'Uniforme Esportivo (Camisa + Calção)',
    'Conjunto esportivo adulto P ao XG',
    '{"columns":["Largura camisa (cm)","Altura camisa (cm)","Cintura calção (cm)","Comp. calção (cm)"],"rows":[{"size":"P","values":["49","69","70-78","44"]},{"size":"M","values":["52","71","78-86","46"]},{"size":"G","values":["55","73","86-94","48"]},{"size":"GG","values":["58","75","94-102","50"]},{"size":"XG","values":["61","77","102-110","52"]}]}'::jsonb
  ),
  (
    'Camisa de Pesca Manga Longa',
    'Modelagem manga longa com proteção UV50+',
    '{"columns":["Largura (cm)","Altura (cm)","Manga longa (cm)"],"rows":[{"size":"P","values":["51","71","60"]},{"size":"M","values":["54","73","62"]},{"size":"G","values":["57","75","64"]},{"size":"GG","values":["60","77","65"]},{"size":"XG","values":["63","79","66"]},{"size":"XGG","values":["66","81","67"]}]}'::jsonb
  ),
  (
    'Camisa Polo Empresarial',
    'Modelagem piquet adulto P ao XG',
    '{"columns":["Largura (cm)","Altura (cm)","Ombro (cm)"],"rows":[{"size":"P","values":["50","69","42"]},{"size":"M","values":["53","71","44"]},{"size":"G","values":["56","73","46"]},{"size":"GG","values":["59","75","48"]},{"size":"XG","values":["62","77","50"]}]}'::jsonb
  ),
  (
    'Camiseta Infantil',
    'Grade infantil do 2 ao 14',
    '{"columns":["Largura (cm)","Altura (cm)","Idade aprox."],"rows":[{"size":"2","values":["30","40","2 anos"]},{"size":"4","values":["33","44","4 anos"]},{"size":"6","values":["36","48","6 anos"]},{"size":"8","values":["38","52","8 anos"]},{"size":"10","values":["41","56","10 anos"]},{"size":"12","values":["44","60","12 anos"]},{"size":"14","values":["46","63","14 anos"]}]}'::jsonb
  )
) as v(name, description, chart)
where not exists (select 1 from public.size_chart_templates t where t.name = v.name and t.company_id = public.default_company_id());

-- ---------------------------------------------------------------------
-- PRODUTOS INICIAIS
-- ---------------------------------------------------------------------
insert into public.products (
  name, slug, short_description, description, category_id, price, price_note,
  min_quantity, production_time, fabric, customization, colors, sizes,
  size_chart, images, tags, featured, active, sort_order
)
values
  (
    'Camiseta Personalizada Algodão',
    'camiseta-personalizada-algodao',
    'Camiseta 100% algodão fio 30.1 penteado com estampa personalizada.',
    E'A camiseta ideal para empresas, eventos, igrejas, escolas e confraternizações. Produzida em malha 100% algodão fio 30.1 penteado, com toque macio e ótimo caimento.\n\nPersonalize com a sua logomarca ou arte em silk screen, DTF ou bordado. Acabamento reforçado na gola e costura de ombro a ombro.',
    (select id from public.categories where slug = 'camisetas-personalizadas' and company_id = public.default_company_id()),
    29.90, 'a partir de', 10, '7 a 10 dias úteis', '100% algodão fio 30.1 penteado',
    array['Silk screen','DTF','Bordado'],
    '[{"name":"Azul Royal","hex":"#1D1FD8"},{"name":"Branco","hex":"#FFFFFF"},{"name":"Preto","hex":"#111111"},{"name":"Cinza Mescla","hex":"#9CA3AF"}]'::jsonb,
    array['PP','P','M','G','GG','XG','XGG'],
    '{"columns":["Largura (cm)","Altura (cm)","Manga (cm)"],"rows":[{"size":"PP","values":["48","66","19"]},{"size":"P","values":["50","70","20"]},{"size":"M","values":["53","72","21"]},{"size":"G","values":["56","74","22"]},{"size":"GG","values":["59","76","23"]},{"size":"XG","values":["62","78","24"]},{"size":"XGG","values":["65","80","25"]}]}'::jsonb,
    array['/images/camiseta-personalizada.png'],
    array['algodao','personalizada','eventos'],
    true, true, 1
  ),
  (
    'Camiseta Dry Fit Personalizada',
    'camiseta-dry-fit-personalizada',
    'Tecido tecnológico leve, que seca rápido. Perfeita para eventos e corridas.',
    E'Camiseta em poliéster dry fit com tecnologia de secagem rápida e alta respirabilidade. Excelente para corridas, eventos ao ar livre, academias e ações promocionais.\n\nSublimação total: cores vivas que não desbotam e não pesam no tecido.',
    (select id from public.categories where slug = 'camisetas-personalizadas' and company_id = public.default_company_id()),
    34.90, 'a partir de', 10, '7 a 12 dias úteis', '100% poliéster Dry Fit',
    array['Sublimação total','DTF'],
    '[{"name":"Personalizada (sublimação)","hex":"#1D1FD8"},{"name":"Branco","hex":"#FFFFFF"}]'::jsonb,
    array['P','M','G','GG','XG'],
    '{"columns":["Largura (cm)","Altura (cm)","Manga (cm)"],"rows":[{"size":"P","values":["50","70","20"]},{"size":"M","values":["53","72","21"]},{"size":"G","values":["56","74","22"]},{"size":"GG","values":["59","76","23"]},{"size":"XG","values":["62","78","24"]}]}'::jsonb,
    '{}',
    array['dryfit','corrida','sublimacao'],
    false, true, 2
  ),
  (
    'Uniforme de Futebol Completo',
    'uniforme-de-futebol-completo',
    'Camisa + calção com sublimação total, nome e número inclusos.',
    E'Jogo de uniforme completo para o seu time: camisa e calção em tecido dry fit com sublimação total. Escudo, patrocinadores, nomes e números inclusos sem custo adicional.\n\nDesenvolvemos a arte junto com você até ficar do jeito que o time sonhou.',
    (select id from public.categories where slug = 'uniformes-esportivos' and company_id = public.default_company_id()),
    79.90, 'a partir de', 10, '12 a 15 dias úteis', 'Dry fit / Dry tech',
    array['Sublimação total'],
    '[{"name":"Personalizado","hex":"#1D1FD8"},{"name":"Verde","hex":"#16A34A"},{"name":"Vermelho","hex":"#DC2626"}]'::jsonb,
    array['P','M','G','GG','XG'],
    '{"columns":["Largura camisa (cm)","Altura camisa (cm)","Cintura calção (cm)","Comp. calção (cm)"],"rows":[{"size":"P","values":["49","69","70-78","44"]},{"size":"M","values":["52","71","78-86","46"]},{"size":"G","values":["55","73","86-94","48"]},{"size":"GG","values":["58","75","94-102","50"]},{"size":"XG","values":["61","77","102-110","52"]}]}'::jsonb,
    '{}',
    array['futebol','esportivo','time'],
    true, true, 3
  ),
  (
    'Camisa de Ciclismo Sublimada',
    'camisa-de-ciclismo-sublimada',
    'Modelagem anatômica, zíper frontal e bolsos traseiros.',
    'Camisa de ciclismo com modelagem anatômica, zíper frontal, elástico antideslizante na barra e três bolsos traseiros. Tecido com proteção UV e secagem rápida.',
    (select id from public.categories where slug = 'uniformes-esportivos' and company_id = public.default_company_id()),
    119.90, 'a partir de', 5, '15 dias úteis', 'Poliamida com elastano',
    array['Sublimação total'],
    '[{"name":"Personalizado","hex":"#0EA5E9"}]'::jsonb,
    array['P','M','G','GG','XG'],
    '{"columns":["Largura (cm)","Altura (cm)","Manga (cm)"],"rows":[{"size":"P","values":["47","67","21"]},{"size":"M","values":["50","69","22"]},{"size":"G","values":["53","71","23"]},{"size":"GG","values":["56","73","24"]},{"size":"XG","values":["59","75","25"]}]}'::jsonb,
    '{}',
    array['ciclismo','bike','uv'],
    false, true, 4
  ),
  (
    'Camisa de Pesca Manga Longa UV50+',
    'camisa-de-pesca-manga-longa-uv50',
    'Proteção solar UV50+, capuz opcional e sublimação total.',
    E'Desenvolvida para quem vive o rio! Camisa de pesca manga longa com proteção solar UV50+, tecido leve, respirável e de secagem rápida.\n\nIdeal para torneios, equipes e pescadores que querem estilo e proteção. Opção com capuz e gola tubo.',
    (select id from public.categories where slug = 'camisetas-para-pesca' and company_id = public.default_company_id()),
    89.90, 'a partir de', 1, '10 a 15 dias úteis', 'Microfibra com proteção UV50+',
    array['Sublimação total'],
    '[{"name":"Tucunaré","hex":"#CA8A04"},{"name":"Rio Azul","hex":"#1D4ED8"},{"name":"Camuflado","hex":"#4D7C0F"}]'::jsonb,
    array['P','M','G','GG','XG','XGG'],
    '{"columns":["Largura (cm)","Altura (cm)","Manga longa (cm)"],"rows":[{"size":"P","values":["51","71","60"]},{"size":"M","values":["54","73","62"]},{"size":"G","values":["57","75","64"]},{"size":"GG","values":["60","77","65"]},{"size":"XG","values":["63","79","66"]},{"size":"XGG","values":["66","81","67"]}]}'::jsonb,
    '{}',
    array['pesca','uv50','tucunare'],
    true, true, 5
  ),
  (
    'Camisa Polo Empresarial Bordada',
    'camisa-polo-empresarial-bordada',
    'Polo em malha piquet com bordado da sua logomarca.',
    'A polo é o uniforme corporativo mais versátil: elegante, confortável e durável. Produzida em malha piquet com gola e punhos em ribana, com bordado computadorizado da sua marca.',
    (select id from public.categories where slug = 'uniformes-profissionais' and company_id = public.default_company_id()),
    54.90, 'a partir de', 10, '10 dias úteis', 'Malha piquet 50% algodão / 50% poliéster',
    array['Bordado','Silk screen'],
    '[{"name":"Azul Royal","hex":"#1D1FD8"},{"name":"Azul Marinho","hex":"#1E293B"},{"name":"Branco","hex":"#FFFFFF"},{"name":"Preto","hex":"#111111"}]'::jsonb,
    array['P','M','G','GG','XG'],
    '{"columns":["Largura (cm)","Altura (cm)","Ombro (cm)"],"rows":[{"size":"P","values":["50","69","42"]},{"size":"M","values":["53","71","44"]},{"size":"G","values":["56","73","46"]},{"size":"GG","values":["59","75","48"]},{"size":"XG","values":["62","77","50"]}]}'::jsonb,
    array['/images/polo-empresarial.png'],
    array['polo','empresarial','bordado'],
    true, true, 6
  ),
  (
    'Camisa Profissional com Faixa Refletiva',
    'camisa-profissional-faixa-refletiva',
    'Brim leve com faixas refletivas para segurança no trabalho.',
    'Uniforme profissional para indústrias, construção civil, oficinas e prestadores de serviço. Tecido brim leve e resistente com faixas refletivas, bolsos frontais e identificação da empresa.',
    (select id from public.categories where slug = 'uniformes-profissionais' and company_id = public.default_company_id()),
    null, 'sob consulta', 10, '15 dias úteis', 'Brim leve 100% algodão',
    array['Bordado','Silk screen'],
    '[{"name":"Azul Royal","hex":"#1D1FD8"},{"name":"Cinza","hex":"#6B7280"},{"name":"Laranja","hex":"#EA580C"}]'::jsonb,
    array['P','M','G','GG','XG','XGG'],
    '{"columns":["Largura (cm)","Altura (cm)","Manga (cm)"],"rows":[{"size":"P","values":["52","71","22"]},{"size":"M","values":["55","73","23"]},{"size":"G","values":["58","75","24"]},{"size":"GG","values":["61","77","25"]},{"size":"XG","values":["64","79","26"]},{"size":"XGG","values":["67","81","27"]}]}'::jsonb,
    '{}',
    array['profissional','brim','refletiva'],
    false, true, 7
  ),
  (
    'Camiseta Infantil Personalizada',
    'camiseta-infantil-personalizada',
    'Para escolas, aniversários e eventos — tamanhos do 2 ao 14.',
    'Camiseta infantil em algodão macio, perfeita para uniformes escolares, festas de aniversário, gincanas e eventos. Estampa personalizada com a arte que você quiser.',
    (select id from public.categories where slug = 'camisetas-personalizadas' and company_id = public.default_company_id()),
    24.90, 'a partir de', 10, '7 a 10 dias úteis', '100% algodão',
    array['Silk screen','DTF','Sublimação total'],
    '[{"name":"Branco","hex":"#FFFFFF"},{"name":"Amarelo","hex":"#FACC15"},{"name":"Azul Royal","hex":"#1D1FD8"}]'::jsonb,
    array['2','4','6','8','10','12','14'],
    '{"columns":["Largura (cm)","Altura (cm)","Idade aprox."],"rows":[{"size":"2","values":["30","40","2 anos"]},{"size":"4","values":["33","44","4 anos"]},{"size":"6","values":["36","48","6 anos"]},{"size":"8","values":["38","52","8 anos"]},{"size":"10","values":["41","56","10 anos"]},{"size":"12","values":["44","60","12 anos"]},{"size":"14","values":["46","63","14 anos"]}]}'::jsonb,
    '{}',
    array['infantil','escolar','eventos'],
    false, true, 8
  )
on conflict (company_id, slug) do nothing;

-- ---------------------------------------------------------------------
-- DEPOIMENTOS
-- ---------------------------------------------------------------------
insert into public.testimonials (name, company, content, rating, sort_order, active)
select * from (values
  ('Carlos Henrique', 'Torneio de Pesca do Lago', 'As camisas de pesca ficaram sensacionais! Tecido leve, proteção UV de verdade e a estampa ficou idêntica à arte. Já fechamos o próximo torneio.', 5, 1, true),
  ('Juliana Martins', 'Clínica Vida & Saúde',     'Atendimento rápido e muito profissional. Os uniformes da equipe ficaram lindos e o bordado tem acabamento impecável.', 5, 2, true),
  ('Rafael Souza',    'Palmas Futsal',            'Melhor custo-benefício de Palmas. Uniforme completo com nome e número, entregue antes do prazo. Recomendo demais!', 5, 3, true)
) as v(name, company, content, rating, sort_order, active)
where not exists (select 1 from public.testimonials t where t.name = v.name and t.company_id = public.default_company_id());

-- ---------------------------------------------------------------------
-- PERGUNTAS FREQUENTES
-- ---------------------------------------------------------------------
insert into public.faqs (question, answer, sort_order, active)
select * from (values
  ('Qual o pedido mínimo?', 'O pedido mínimo varia conforme o produto e a técnica de personalização — geralmente a partir de 10 peças. Camisas de pesca podem ser produzidas a partir de 1 unidade.', 1, true),
  ('Vocês criam a arte?', 'Sim! Nossa equipe de design desenvolve ou ajusta a sua arte sem custo adicional e envia o layout para aprovação antes da produção.', 2, true),
  ('Qual o prazo de produção?', 'Em média de 7 a 15 dias úteis após a aprovação da arte e do pagamento do sinal. O prazo de cada produto está na página de detalhes.', 3, true),
  ('Como escolho o tamanho certo?', 'Cada produto possui uma tabela de medidas. Pegue uma camiseta que você goste do caimento, meça a largura (axila a axila) e a altura (do ombro até a barra) e compare com a tabela.', 4, true),
  ('Vocês enviam para outras cidades?', 'Sim, enviamos para todo o Brasil. Em Palmas - TO você também pode retirar na nossa loja.', 5, true)
) as v(question, answer, sort_order, active)
where not exists (select 1 from public.faqs f where f.question = v.question and f.company_id = public.default_company_id());

-- ---------------------------------------------------------------------
-- GALERIA DE FOTOS
-- ---------------------------------------------------------------------
insert into public.gallery_categories (name, slug, description, sort_order) values
  ('Camisetas personalizadas', 'camisetas-personalizadas', 'Peças entregues para empresas, eventos e igrejas.', 1),
  ('Uniformes profissionais', 'uniformes-profissionais', 'Polos e camisas bordadas para equipes.', 2)
on conflict (company_id, slug) do nothing;

insert into public.gallery_photos (category_id, image_url, caption, sort_order)
select c.id, v.url, v.caption, v.ord
from (values
  ('camisetas-personalizadas', '/images/camiseta-personalizada.png', 'Camiseta personalizada em algodão', 1),
  ('camisetas-personalizadas', '/images/hero.jpg', 'Equipe com os uniformes do evento', 2),
  ('uniformes-profissionais', '/images/polo-empresarial.png', 'Polo empresarial com bordado', 1)
) as v(cat, url, caption, ord)
join public.gallery_categories c on c.slug = v.cat and c.company_id = public.default_company_id()
where not exists (select 1 from public.gallery_photos g where g.image_url = v.url and g.company_id = public.default_company_id());

-- Completa o que faltar (não duplica: só insere quando a empresa ainda não tem)
select public.setup_company(public.default_company_id(), '63 Uniformes');
