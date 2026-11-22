import type { Banner, Category, Faq, GalleryCategory, GalleryPhoto, Plan, Product, PublicCompany, QuoteRequest, Settings, SizeChart, Testimonial } from "./types";

/**
 * Dados de demonstração usados quando o Supabase ainda não foi configurado.
 * Os mesmos dados estão disponíveis em supabase/seed.sql.
 */

export const CHART_CAMISETA: SizeChart = {
  columns: ["Largura (cm)", "Altura (cm)", "Manga (cm)"],
  rows: [
    { size: "PP", values: ["48", "66", "19"] },
    { size: "P", values: ["50", "70", "20"] },
    { size: "M", values: ["53", "72", "21"] },
    { size: "G", values: ["56", "74", "22"] },
    { size: "GG", values: ["59", "76", "23"] },
    { size: "XG", values: ["62", "78", "24"] },
    { size: "XGG", values: ["65", "80", "25"] },
  ],
};

export const CHART_ESPORTIVO: SizeChart = {
  columns: ["Largura camisa (cm)", "Altura camisa (cm)", "Cintura calção (cm)", "Comp. calção (cm)"],
  rows: [
    { size: "P", values: ["49", "69", "70-78", "44"] },
    { size: "M", values: ["52", "71", "78-86", "46"] },
    { size: "G", values: ["55", "73", "86-94", "48"] },
    { size: "GG", values: ["58", "75", "94-102", "50"] },
    { size: "XG", values: ["61", "77", "102-110", "52"] },
  ],
};

export const CHART_PESCA: SizeChart = {
  columns: ["Largura (cm)", "Altura (cm)", "Manga longa (cm)"],
  rows: [
    { size: "P", values: ["51", "71", "60"] },
    { size: "M", values: ["54", "73", "62"] },
    { size: "G", values: ["57", "75", "64"] },
    { size: "GG", values: ["60", "77", "65"] },
    { size: "XG", values: ["63", "79", "66"] },
    { size: "XGG", values: ["66", "81", "67"] },
  ],
};

export const CHART_POLO: SizeChart = {
  columns: ["Largura (cm)", "Altura (cm)", "Ombro (cm)"],
  rows: [
    { size: "P", values: ["50", "69", "42"] },
    { size: "M", values: ["53", "71", "44"] },
    { size: "G", values: ["56", "73", "46"] },
    { size: "GG", values: ["59", "75", "48"] },
    { size: "XG", values: ["62", "77", "50"] },
  ],
};

export const CHART_INFANTIL: SizeChart = {
  columns: ["Largura (cm)", "Altura (cm)", "Idade aprox."],
  rows: [
    { size: "2", values: ["30", "40", "2 anos"] },
    { size: "4", values: ["33", "44", "4 anos"] },
    { size: "6", values: ["36", "48", "6 anos"] },
    { size: "8", values: ["38", "52", "8 anos"] },
    { size: "10", values: ["41", "56", "10 anos"] },
    { size: "12", values: ["44", "60", "12 anos"] },
    { size: "14", values: ["46", "63", "14 anos"] },
  ],
};

export const DEMO_CATEGORIES: Category[] = [
  { id: "c1", name: "Camisetas Personalizadas", slug: "camisetas-personalizadas", description: "Camisetas com a sua arte para eventos, empresas, igrejas, formaturas e muito mais.", image_url: "/images/camiseta-personalizada.png", sort_order: 1, active: true },
  { id: "c2", name: "Uniformes Esportivos", slug: "uniformes-esportivos", description: "Jogos completos para futebol, futsal, vôlei, corrida e ciclismo com sublimação total.", image_url: null, sort_order: 2, active: true },
  { id: "c3", name: "Camisetas para Pesca", slug: "camisetas-para-pesca", description: "Proteção UV50+, tecido leve e estampas exclusivas para o seu torneio ou equipe.", image_url: null, sort_order: 3, active: true },
  { id: "c4", name: "Uniformes Profissionais", slug: "uniformes-profissionais", description: "Polos, camisas, jalecos e fardamentos que valorizam a imagem da sua empresa.", image_url: "/images/polo-empresarial.png", sort_order: 4, active: true },
];

const base = {
  tags: [] as string[],
  sort_order: 0,
  views: 0,
  active: true,
  price_note: "a partir de",
};

export const DEMO_PRODUCTS: Product[] = [
  {
    ...base,
    id: "p1",
    name: "Camiseta Personalizada Algodão",
    slug: "camiseta-personalizada-algodao",
    short_description: "Camiseta 100% algodão fio 30.1 penteado com estampa personalizada.",
    description:
      "A camiseta ideal para empresas, eventos, igrejas, escolas e confraternizações. Produzida em malha 100% algodão fio 30.1 penteado, com toque macio e ótimo caimento.\n\nPersonalize com a sua logomarca ou arte em silk screen, DTF ou bordado. Acabamento reforçado na gola e costura de ombro a ombro.",
    category_id: "c1",
    price: 29.9,
    min_quantity: 10,
    production_time: "7 a 10 dias úteis",
    fabric: "100% algodão fio 30.1 penteado",
    customization: ["Silk screen", "DTF", "Bordado"],
    colors: [
      { name: "Azul Royal", hex: "#1D1FD8" },
      { name: "Branco", hex: "#FFFFFF" },
      { name: "Preto", hex: "#111111" },
      { name: "Cinza Mescla", hex: "#9CA3AF" },
    ],
    sizes: ["PP", "P", "M", "G", "GG", "XG", "XGG"],
    size_chart: CHART_CAMISETA,
    images: ["/images/camiseta-personalizada.png"],
    featured: true,
    sort_order: 1,
    category: { id: "c1", name: "Camisetas Personalizadas", slug: "camisetas-personalizadas" },
  },
  {
    ...base,
    id: "p2",
    name: "Camiseta Dry Fit Personalizada",
    slug: "camiseta-dry-fit-personalizada",
    short_description: "Tecido tecnológico leve, que seca rápido. Perfeita para eventos e corridas.",
    description:
      "Camiseta em poliéster dry fit com tecnologia de secagem rápida e alta respirabilidade. Excelente para corridas, eventos ao ar livre, academias e ações promocionais.\n\nSublimação total: cores vivas que não desbotam e não pesam no tecido.",
    category_id: "c1",
    price: 34.9,
    min_quantity: 10,
    production_time: "7 a 12 dias úteis",
    fabric: "100% poliéster Dry Fit",
    customization: ["Sublimação total", "DTF"],
    colors: [
      { name: "Personalizada (sublimação)", hex: "#1D1FD8" },
      { name: "Branco", hex: "#FFFFFF" },
    ],
    sizes: ["P", "M", "G", "GG", "XG"],
    size_chart: CHART_CAMISETA,
    images: [],
    featured: false,
    sort_order: 2,
    category: { id: "c1", name: "Camisetas Personalizadas", slug: "camisetas-personalizadas" },
  },
  {
    ...base,
    id: "p3",
    name: "Uniforme de Futebol Completo",
    slug: "uniforme-de-futebol-completo",
    short_description: "Camisa + calção com sublimação total, nome e número inclusos.",
    description:
      "Jogo de uniforme completo para o seu time: camisa e calção em tecido dry fit com sublimação total. Escudo, patrocinadores, nomes e números inclusos sem custo adicional.\n\nDesenvolvemos a arte junto com você até ficar do jeito que o time sonhou.",
    category_id: "c2",
    price: 79.9,
    min_quantity: 10,
    production_time: "12 a 15 dias úteis",
    fabric: "Dry fit / Dry tech",
    customization: ["Sublimação total"],
    colors: [
      { name: "Personalizado", hex: "#1D1FD8" },
      { name: "Verde", hex: "#16A34A" },
      { name: "Vermelho", hex: "#DC2626" },
    ],
    sizes: ["P", "M", "G", "GG", "XG"],
    size_chart: CHART_ESPORTIVO,
    images: [],
    featured: true,
    sort_order: 3,
    category: { id: "c2", name: "Uniformes Esportivos", slug: "uniformes-esportivos" },
  },
  {
    ...base,
    id: "p4",
    name: "Camisa de Ciclismo Sublimada",
    slug: "camisa-de-ciclismo-sublimada",
    short_description: "Modelagem anatômica, zíper frontal e bolsos traseiros.",
    description:
      "Camisa de ciclismo com modelagem anatômica, zíper frontal, elástico antideslizante na barra e três bolsos traseiros. Tecido com proteção UV e secagem rápida.",
    category_id: "c2",
    price: 119.9,
    min_quantity: 5,
    production_time: "15 dias úteis",
    fabric: "Poliamida com elastano",
    customization: ["Sublimação total"],
    colors: [{ name: "Personalizado", hex: "#0EA5E9" }],
    sizes: ["P", "M", "G", "GG", "XG"],
    size_chart: CHART_CAMISETA,
    images: [],
    featured: false,
    sort_order: 4,
    category: { id: "c2", name: "Uniformes Esportivos", slug: "uniformes-esportivos" },
  },
  {
    ...base,
    id: "p5",
    name: "Camisa de Pesca Manga Longa UV50+",
    slug: "camisa-de-pesca-manga-longa-uv50",
    short_description: "Proteção solar UV50+, capuz opcional e sublimação total.",
    description:
      "Desenvolvida para quem vive o rio! Camisa de pesca manga longa com proteção solar UV50+, tecido leve, respirável e de secagem rápida.\n\nIdeal para torneios, equipes e pescadores que querem estilo e proteção. Opção com capuz e gola tubo.",
    category_id: "c3",
    price: 89.9,
    min_quantity: 1,
    production_time: "10 a 15 dias úteis",
    fabric: "Microfibra com proteção UV50+",
    customization: ["Sublimação total"],
    colors: [
      { name: "Tucunaré", hex: "#CA8A04" },
      { name: "Rio Azul", hex: "#1D4ED8" },
      { name: "Camuflado", hex: "#4D7C0F" },
    ],
    sizes: ["P", "M", "G", "GG", "XG", "XGG"],
    size_chart: CHART_PESCA,
    images: [],
    featured: true,
    sort_order: 5,
    category: { id: "c3", name: "Camisetas para Pesca", slug: "camisetas-para-pesca" },
  },
  {
    ...base,
    id: "p6",
    name: "Camisa Polo Empresarial Bordada",
    slug: "camisa-polo-empresarial-bordada",
    short_description: "Polo em malha piquet com bordado da sua logomarca.",
    description:
      "A polo é o uniforme corporativo mais versátil: elegante, confortável e durável. Produzida em malha piquet com gola e punhos em ribana, com bordado computadorizado da sua marca.",
    category_id: "c4",
    price: 54.9,
    min_quantity: 10,
    production_time: "10 dias úteis",
    fabric: "Malha piquet 50% algodão / 50% poliéster",
    customization: ["Bordado", "Silk screen"],
    colors: [
      { name: "Azul Royal", hex: "#1D1FD8" },
      { name: "Azul Marinho", hex: "#1E293B" },
      { name: "Branco", hex: "#FFFFFF" },
      { name: "Preto", hex: "#111111" },
    ],
    sizes: ["P", "M", "G", "GG", "XG"],
    size_chart: CHART_POLO,
    images: ["/images/polo-empresarial.png"],
    featured: true,
    sort_order: 6,
    category: { id: "c4", name: "Uniformes Profissionais", slug: "uniformes-profissionais" },
  },
  {
    ...base,
    id: "p7",
    name: "Camisa Profissional com Faixa Refletiva",
    slug: "camisa-profissional-faixa-refletiva",
    short_description: "Brim leve com faixas refletivas para segurança no trabalho.",
    description:
      "Uniforme profissional para indústrias, construção civil, oficinas e prestadores de serviço. Tecido brim leve e resistente com faixas refletivas, bolsos frontais e identificação da empresa.",
    category_id: "c4",
    price: null,
    price_note: "sob consulta",
    min_quantity: 10,
    production_time: "15 dias úteis",
    fabric: "Brim leve 100% algodão",
    customization: ["Bordado", "Silk screen"],
    colors: [
      { name: "Azul Royal", hex: "#1D1FD8" },
      { name: "Cinza", hex: "#6B7280" },
      { name: "Laranja", hex: "#EA580C" },
    ],
    sizes: ["P", "M", "G", "GG", "XG", "XGG"],
    size_chart: CHART_CAMISETA,
    images: [],
    featured: false,
    sort_order: 7,
    category: { id: "c4", name: "Uniformes Profissionais", slug: "uniformes-profissionais" },
  },
  {
    ...base,
    id: "p8",
    name: "Camiseta Infantil Personalizada",
    slug: "camiseta-infantil-personalizada",
    short_description: "Para escolas, aniversários e eventos — tamanhos do 2 ao 14.",
    description:
      "Camiseta infantil em algodão macio, perfeita para uniformes escolares, festas de aniversário, gincanas e eventos. Estampa personalizada com a arte que você quiser.",
    category_id: "c1",
    price: 24.9,
    min_quantity: 10,
    production_time: "7 a 10 dias úteis",
    fabric: "100% algodão",
    customization: ["Silk screen", "DTF", "Sublimação total"],
    colors: [
      { name: "Branco", hex: "#FFFFFF" },
      { name: "Amarelo", hex: "#FACC15" },
      { name: "Azul Royal", hex: "#1D1FD8" },
    ],
    sizes: ["2", "4", "6", "8", "10", "12", "14"],
    size_chart: CHART_INFANTIL,
    images: [],
    featured: false,
    sort_order: 8,
    category: { id: "c1", name: "Camisetas Personalizadas", slug: "camisetas-personalizadas" },
  },
];

export const DEMO_BANNERS: Banner[] = [];

export const DEMO_TESTIMONIALS: Testimonial[] = [
  { id: "t1", name: "Carlos Henrique", company: "Torneio de Pesca do Lago", content: "As camisas de pesca ficaram sensacionais! Tecido leve, proteção UV de verdade e a estampa ficou idêntica à arte. Já fechamos o próximo torneio.", rating: 5, avatar_url: null, active: true, sort_order: 1 },
  { id: "t2", name: "Juliana Martins", company: "Clínica Vida & Saúde", content: "Atendimento rápido e muito profissional. Os uniformes da equipe ficaram lindos e o bordado tem acabamento impecável.", rating: 5, avatar_url: null, active: true, sort_order: 2 },
  { id: "t3", name: "Rafael Souza", company: "Palmas Futsal", content: "Melhor custo-benefício de Palmas. Uniforme completo com nome e número, entregue antes do prazo. Recomendo demais!", rating: 5, avatar_url: null, active: true, sort_order: 3 },
];

export const DEMO_FAQS: Faq[] = [
  { id: "f1", question: "Qual o pedido mínimo?", answer: "O pedido mínimo varia conforme o produto e a técnica de personalização — geralmente a partir de 10 peças. Camisas de pesca podem ser produzidas a partir de 1 unidade.", active: true, sort_order: 1 },
  { id: "f2", question: "Vocês criam a arte?", answer: "Sim! Nossa equipe de design desenvolve ou ajusta a sua arte sem custo adicional e envia o layout para aprovação antes da produção.", active: true, sort_order: 2 },
  { id: "f3", question: "Qual o prazo de produção?", answer: "Em média de 7 a 15 dias úteis após a aprovação da arte e do pagamento do sinal. O prazo de cada produto está na página de detalhes.", active: true, sort_order: 3 },
  { id: "f4", question: "Como escolho o tamanho certo?", answer: "Cada produto possui uma tabela de medidas. Pegue uma camiseta que você goste do caimento, meça a largura (axila a axila) e a altura (do ombro até a barra) e compare com a tabela.", active: true, sort_order: 4 },
  { id: "f5", question: "Vocês enviam para outras cidades?", answer: "Sim, enviamos para todo o Brasil. Em Palmas - TO você também pode retirar na nossa loja.", active: true, sort_order: 5 },
];

/** Planos padrão (iguais aos do schema.sql), usados sem Supabase. */
export const DEMO_PLANS: Plan[] = [
  { id: "plan-essencial", slug: "essencial", name: "Essencial", description: "Catálogo online com orçamento em PDF e PIX", price_monthly: 79, max_products: 30, max_users: 2, max_gallery_categories: 3, max_gallery_photos: 30, features: { provador_3d: false, pix: true, analytics: false, galeria: true }, highlighted: false, active: true, sort_order: 1 },
  { id: "plan-profissional", slug: "profissional", name: "Profissional", description: "Tudo do Essencial + provador virtual 3D e marketing", price_monthly: 149, max_products: 150, max_users: 5, max_gallery_categories: 10, max_gallery_photos: 200, features: { provador_3d: true, pix: true, analytics: true, galeria: true }, highlighted: true, active: true, sort_order: 2 },
  { id: "plan-empresarial", slug: "empresarial", name: "Empresarial", description: "Produtos e usuários ilimitados para operações maiores", price_monthly: 299, max_products: null, max_users: null, max_gallery_categories: null, max_gallery_photos: null, features: { provador_3d: true, pix: true, analytics: true, galeria: true }, highlighted: false, active: true, sort_order: 3 },
];

/** Empresa de demonstração (site em 63uniformes.<domínio>). */
export const DEMO_COMPANY: PublicCompany = {
  id: "00000000-0000-4000-8000-0000000000c1",
  name: "63 Uniformes",
  slug: "63uniformes",
  is_live: true,
  features: { provador_3d: true, pix: true, analytics: true, galeria: true },
};

/** Galeria de demonstração (fotos já existentes em /public/images). */
export const DEMO_GALLERY_CATEGORIES: GalleryCategory[] = [
  { id: "g1", name: "Camisetas personalizadas", slug: "camisetas-personalizadas", description: "Peças entregues para empresas, eventos e igrejas.", sort_order: 1, active: true },
  { id: "g2", name: "Uniformes profissionais", slug: "uniformes-profissionais", description: "Polos e camisas bordadas para equipes.", sort_order: 2, active: true },
];

export const DEMO_GALLERY_PHOTOS: GalleryPhoto[] = [
  { id: "p1", category_id: "g1", image_url: "/images/camiseta-personalizada.png", caption: "Camiseta personalizada em algodão", sort_order: 1, active: true },
  { id: "p2", category_id: "g1", image_url: "/images/hero.jpg", caption: "Equipe com os uniformes do evento", sort_order: 2, active: true },
  { id: "p3", category_id: "g2", image_url: "/images/polo-empresarial.png", caption: "Polo empresarial com bordado", sort_order: 1, active: true },
];

export const DEMO_SETTINGS: Settings = {
  company_id: "00000000-0000-4000-8000-0000000000c1",
  logo_url: null,
  hero_image_url: "/images/hero.jpg",
  notify_email: null,
  ga_id: null,
  meta_pixel_id: null,
  store_name: "63 Uniformes",
  tagline: "Referência em uniformes profissionais!",
  hero_title: "Uniformes que vestem a sua marca",
  hero_subtitle:
    "Camisetas personalizadas, uniformes esportivos, profissionais e camisetas para pesca com qualidade, conforto e acabamento impecável.",
  about:
    "A 63 Uniformes nasceu em Palmas - TO com um propósito: vestir empresas, equipes e pessoas com uniformes de qualidade, que transmitem identidade e orgulho.\n\nTrabalhamos com as melhores malhas e as técnicas mais modernas de personalização — sublimação total, silk screen, DTF e bordado computadorizado — para entregar peças duráveis, confortáveis e com acabamento impecável.",
  whatsapp: "5563999999999",
  phone: "(63) 99999-9999",
  email: "contato@63uniformes.com.br",
  instagram: "63uniformespmw",
  address: "Palmas - Tocantins",
  city: "Palmas - TO",
  opening_hours: "Seg a Sex: 08h às 18h | Sáb: 08h às 12h",
  maps_url: null,
  stats_clients: "+1.000",
  stats_pieces: "+50 mil",
  stats_followers: "+16 mil",
  pix_key: null,
  pix_name: null,
  pix_city: null,
  pix_deposit_pct: 50,
};

/** Exemplo de orçamento com vários itens (modo demonstração). */
export const DEMO_QUOTES: QuoteRequest[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    quote_number: "ORC-261122-DEMO",
    name: "Maria Souza",
    phone: "(63) 98888-7777",
    email: "maria@empresa.com.br",
    company: "Empresa Exemplo Ltda",
    document: "12345678000190",
    address: "Quadra 104 Norte, Av. LO-02, 10",
    city: "Palmas - TO",
    product_id: null,
    product_name: "Camiseta Personalizada Algodão +1 item",
    quantity: 45,
    sizes: null,
    message: "Precisamos da logo no peito e nas costas.",
    source: "site_carrinho",
    status: "novo",
    notes: null,
    created_at: "2026-11-22T13:00:00.000Z",
    items: [
      {
        product_id: "p1",
        product_slug: "camiseta-personalizada-algodao",
        product_name: "Camiseta Personalizada Algodão",
        fabric: "100% algodão fio 30.1 penteado",
        color: "Azul Royal",
        sizes: [
          { size: "M", quantity: 15 },
          { size: "G", quantity: 15 },
        ],
        quantity: 30,
        unit_price: 29.9,
      },
      {
        product_id: "p2",
        product_slug: null,
        product_name: "Camisa Polo Piquet",
        fabric: null,
        color: "Branco",
        sizes: [{ size: "G", quantity: 15 }],
        quantity: 15,
        unit_price: null,
      },
    ],
    preferences: { customization: ["Bordado"], payment_methods: ["PIX"], delivery: "retirada" },
  },
];
