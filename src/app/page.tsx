import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Check,
  FileText,
  Globe,
  Lock,
  MessageCircle,
  QrCode,
  Ruler,
  ShieldCheck,
  Shirt,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { PlatformLogo } from "@/components/Logo";
import { Analytics } from "@/components/site/Analytics";
import { getPublicPlans } from "@/lib/data";
import { TRIAL_DAYS } from "@/lib/companies";
import { PLATFORM_NAME, ROOT_DOMAIN, appUrl, tenantUrl } from "@/lib/tenant";
import { cn, formatPrice } from "@/lib/utils";
import camisetaImg from "../../public/images/camiseta-personalizada.png";
import poloImg from "../../public/images/polo-empresarial.png";

export const revalidate = 300;

const DEMO_SLUG = process.env.NEXT_PUBLIC_DEMO_SLUG || "63uniformes";

const FEATURES = [
  {
    icon: Globe,
    title: "Site próprio em minutos",
    text: `Seu catálogo em ${"sua-marca"}.${ROOT_DOMAIN}, com sua logo, cores dos produtos, categorias, busca e páginas institucionais.`,
  },
  {
    icon: FileText,
    title: "Orçamento em PDF e Word",
    text: "O cliente monta o pedido por grade de tamanhos e quantidades e sai com o orçamento formal da sua empresa na hora.",
  },
  {
    icon: QrCode,
    title: "Sinal via PIX, sem taxa",
    text: "Gere o QR Code e o PIX copia e cola do sinal direto do orçamento. O dinheiro cai na sua conta, sem intermediário.",
  },
  {
    icon: Shirt,
    title: "Provador virtual 3D",
    text: "O cliente informa as medidas, vê a peça no manequim e recebe a recomendação de tamanho. Menos troca, mais confiança.",
  },
  {
    icon: Ruler,
    title: "Tabelas de medidas",
    text: "Modelos prontos (adulto, infantil, esportivo, polo, pesca) aplicados com um clique em cada produto.",
  },
  {
    icon: MessageCircle,
    title: "Leads organizados",
    text: "Todos os pedidos num funil com status, anotações, resposta pelo WhatsApp, aviso por e-mail e exportação para Excel.",
  },
  {
    icon: BarChart3,
    title: "Marketing medido",
    text: "Google Analytics e Meta Pixel com consentimento de cookies, conversão de lead e SEO com dados estruturados.",
  },
  {
    icon: Lock,
    title: "Segurança e LGPD",
    text: "Verificação em duas etapas, dados isolados por empresa, política de privacidade e anti-spam nos formulários.",
  },
];

const STEPS = [
  { title: "Crie sua conta", text: `Escolha o endereço do seu site e comece ${TRIAL_DAYS} dias grátis, sem cartão.` },
  { title: "Cadastre o catálogo", text: "Fotos, cores, tamanhos e tabela de medidas de cada peça pelo painel." },
  { title: "Receba orçamentos", text: "Divulgue o link no Instagram e no WhatsApp e acompanhe cada pedido até o pagamento." },
];

const FAQ = [
  ["Preciso saber programar?", "Não. Tudo é feito pelo painel: textos, fotos, produtos, preços e configurações."],
  ["Posso cancelar quando quiser?", "Sim. Não há fidelidade. Ao cancelar, o site sai do ar e você pode pedir a exportação dos seus orçamentos."],
  ["O pagamento do cliente passa pela plataforma?", "Não. O PIX é gerado com a sua chave e o valor cai direto na sua conta, sem taxa por venda."],
  ["Funciona para qualquer confecção?", "Sim: camisetas personalizadas, uniformes profissionais, esportivos, escolares, camisas de pesca e mais."],
  ["Meus dados ficam separados dos de outras empresas?", "Sim. Cada empresa só acessa os próprios produtos, clientes e orçamentos — isso é garantido no banco de dados."],
];

export default async function LandingPage() {
  const plans = await getPublicPlans();

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/90 backdrop-blur-lg">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Link href="/" aria-label={PLATFORM_NAME}>
            <PlatformLogo />
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-semibold text-slate-600 md:flex">
            <a href="#recursos" className="hover:text-brand-700">Recursos</a>
            <a href="#planos" className="hover:text-brand-700">Planos</a>
            <a href="#duvidas" className="hover:text-brand-700">Dúvidas</a>
          </nav>
          <div className="flex items-center gap-2">
            <a href={appUrl("/login")} className="btn btn-ghost hidden sm:inline-flex">
              Entrar
            </a>
            <Link href="/cadastro" className="btn btn-primary">
              Começar grátis
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* HERO */}
        <section className="relative overflow-hidden bg-ink-950 text-white">
          <div className="bg-grid absolute inset-0 opacity-40" />
          <div className="absolute -top-40 -right-20 h-[28rem] w-[28rem] rounded-full bg-brand-700 opacity-40 blur-3xl" />
          <div className="container-page relative grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-bold tracking-wider text-brand-100 uppercase ring-1 ring-white/20">
                <Sparkles className="h-4 w-4 text-amber-300" /> Para confecções de uniformes
              </span>
              <h1 className="mt-6 text-4xl leading-[1.05] font-black tracking-tight text-white sm:text-5xl lg:text-6xl">
                Seu catálogo online que já entrega o orçamento pronto
              </h1>
              <p className="mt-6 max-w-xl text-lg text-slate-300">
                Site com a sua marca, orçamento em PDF por grade de tamanhos, cobrança do sinal via PIX e provador virtual 3D.
                Tudo num painel simples.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/cadastro" className="btn btn-primary btn-lg">
                  Testar {TRIAL_DAYS} dias grátis <ArrowRight className="h-5 w-5" />
                </Link>
                <a href={tenantUrl(DEMO_SLUG)} target="_blank" rel="noopener" className="btn btn-lg bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/20">
                  Ver site de exemplo
                </a>
              </div>
              <p className="mt-4 text-sm text-slate-400">Sem cartão de crédito · Sem taxa por venda · Cancele quando quiser</p>
            </div>

            {/* Prévia: navegador com o site de uma empresa */}
            <div className="relative mx-auto w-full max-w-lg" aria-hidden="true">
              <div className="overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-white/10">
                <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-4 py-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <span className="ml-3 truncate rounded-md bg-white px-3 py-1 text-xs text-slate-500 ring-1 ring-slate-200">
                    sua-marca.{ROOT_DOMAIN}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 p-4">
                  {[
                    { img: camisetaImg, name: "Camiseta Personalizada", price: "R$ 29,90" },
                    { img: poloImg, name: "Polo Empresarial", price: "R$ 49,90" },
                  ].map((p) => (
                    <div key={p.name} className="rounded-xl ring-1 ring-slate-100">
                      <div className="relative aspect-square overflow-hidden rounded-t-xl bg-slate-50">
                        <Image src={p.img} alt="" fill sizes="240px" className="object-cover" />
                      </div>
                      <div className="p-2.5">
                        <p className="truncate text-xs font-bold text-slate-900">{p.name}</p>
                        <p className="text-xs text-brand-700">a partir de {p.price}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="absolute -bottom-6 -left-4 w-56 rounded-2xl bg-white p-4 text-slate-900 shadow-xl ring-1 ring-slate-200 sm:-left-10">
                <p className="text-xs font-semibold text-slate-500">Novo orçamento</p>
                <p className="mt-1 text-sm font-bold">ORC-261124-K7Q2PM</p>
                <p className="text-xs text-slate-500">40 camisetas · M 20 · G 15 · GG 5</p>
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                  <QrCode className="h-3.5 w-3.5" /> Sinal via PIX: R$ 598,00
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* RECURSOS */}
        <section id="recursos" className="scroll-mt-20 py-16 sm:py-24">
          <div className="container-page">
            <div className="mx-auto max-w-2xl text-center">
              <span className="eyebrow">Recursos</span>
              <h2 className="section-title mt-4">Tudo o que uma confecção precisa para vender online</h2>
              <p className="mt-4 text-lg text-slate-500">
                Feito para quem vende por grade e quantidade — não é uma loja genérica adaptada.
              </p>
            </div>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <div key={title} className="card p-6">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-bold text-slate-900">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* COMO FUNCIONA */}
        <section className="bg-slate-50 py-16 sm:py-24">
          <div className="container-page">
            <div className="mx-auto max-w-2xl text-center">
              <span className="eyebrow">Como funciona</span>
              <h2 className="section-title mt-4">No ar hoje mesmo</h2>
            </div>
            <ol className="mt-12 grid gap-6 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className="card p-6">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-700 font-black text-white">{i + 1}</span>
                  <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
                  <p className="mt-2 text-slate-500">{s.text}</p>
                </li>
              ))}
            </ol>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-slate-600">
              {[
                [Smartphone, "Pensado para celular"],
                [ShieldCheck, "Dados isolados por empresa"],
                [Globe, "Seu subdomínio próprio"],
              ].map(([Icon, label]) => {
                const I = Icon as typeof Smartphone;
                return (
                  <span key={label as string} className="flex items-center gap-2">
                    <I className="h-4 w-4 text-brand-700" /> {label as string}
                  </span>
                );
              })}
            </div>
          </div>
        </section>

        {/* PLANOS */}
        <section id="planos" className="scroll-mt-20 py-16 sm:py-24">
          <div className="container-page">
            <div className="mx-auto max-w-2xl text-center">
              <span className="eyebrow">Planos</span>
              <h2 className="section-title mt-4">Preço fixo, sem taxa por venda</h2>
              <p className="mt-4 text-lg text-slate-500">Todos os planos começam com {TRIAL_DAYS} dias grátis.</p>
            </div>
            <div className={cn("mx-auto mt-12 grid max-w-5xl gap-6", plans.length >= 3 ? "lg:grid-cols-3" : "md:grid-cols-2")}>
              {plans.map((p) => {
                const items = [
                  p.max_products ? `Até ${p.max_products} produtos` : "Produtos ilimitados",
                  p.max_users ? `Até ${p.max_users} usuários no painel` : "Usuários ilimitados",
                  "Orçamento em PDF e Word",
                  "Site com subdomínio próprio",
                  ...(p.features.pix !== false ? ["Cobrança do sinal via PIX"] : []),
                  ...(p.features.provador_3d !== false ? ["Provador virtual 3D"] : []),
                  ...(p.features.galeria !== false && p.max_gallery_photos !== 0
                    ? [
                        p.max_gallery_photos === null
                          ? "Galeria de fotos ilimitada"
                          : `Galeria com até ${p.max_gallery_photos} fotos${p.max_gallery_categories ? ` em ${p.max_gallery_categories} categorias` : ""}`,
                      ]
                    : []),
                  ...(p.features.analytics !== false ? ["Google Analytics e Meta Pixel"] : []),
                ];
                return (
                  <div
                    key={p.id}
                    className={cn(
                      "card relative flex flex-col p-7",
                      p.highlighted && "ring-2 ring-brand-600 lg:-translate-y-2",
                    )}
                  >
                    {p.highlighted && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand-700 px-3 py-1 text-xs font-bold text-white">
                        Mais escolhido
                      </span>
                    )}
                    <h3 className="text-xl font-black">{p.name}</h3>
                    {p.description && <p className="mt-1 text-sm text-slate-500">{p.description}</p>}
                    <p className="mt-5">
                      <span className="text-4xl font-black text-slate-900">{formatPrice(p.price_monthly)}</span>
                      <span className="text-slate-500">/mês</span>
                    </p>
                    <ul className="mt-6 flex-1 space-y-2.5 text-sm text-slate-700">
                      {items.map((it) => (
                        <li key={it} className="flex gap-2">
                          <Check className="h-4 w-4 shrink-0 text-emerald-600" /> {it}
                        </li>
                      ))}
                    </ul>
                    <Link href={`/cadastro?plano=${p.slug}`} className={cn("btn btn-lg mt-8 w-full", p.highlighted ? "btn-primary" : "btn-secondary")}>
                      Começar teste grátis
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* DÚVIDAS */}
        <section id="duvidas" className="scroll-mt-20 bg-slate-50 py-16 sm:py-24">
          <div className="container-page max-w-3xl">
            <h2 className="section-title text-center">Dúvidas frequentes</h2>
            <div className="mt-10 space-y-3">
              {FAQ.map(([q, a]) => (
                <details key={q} className="card group p-5">
                  <summary className="cursor-pointer list-none font-bold text-slate-900">{q}</summary>
                  <p className="mt-3 text-slate-600">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="py-16 sm:py-24">
          <div className="container-page">
            <div className="rounded-3xl bg-brand-800 px-6 py-12 text-center text-white sm:px-12">
              <h2 className="text-3xl font-black sm:text-4xl">Coloque sua confecção na internet hoje</h2>
              <p className="mx-auto mt-4 max-w-xl text-brand-100">
                {TRIAL_DAYS} dias grátis para testar tudo. Sem cartão de crédito.
              </p>
              <Link href="/cadastro" className="btn btn-lg mt-8 bg-white text-brand-800 hover:bg-brand-50">
                Criar minha conta <ArrowRight className="h-5 w-5" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-100 py-10">
        <div className="container-page flex flex-col items-center justify-between gap-4 text-sm text-slate-500 sm:flex-row">
          <PlatformLogo />
          <p>
            © {new Date().getFullYear()} {PLATFORM_NAME}
          </p>
          <a href={appUrl("/login")} className="font-semibold hover:text-brand-700">
            Entrar no painel
          </a>
        </div>
      </footer>
      <Analytics gaId={process.env.NEXT_PUBLIC_GA_ID} pixelId={process.env.NEXT_PUBLIC_META_PIXEL_ID} />
    </div>
  );
}
