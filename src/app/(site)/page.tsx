import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Brush,
  ChevronDown,
  Clock,
  MessageCircle,
  Palette,
  Ruler,
  Scissors,
  ShieldCheck,
  Droplets,
  Star,
  Truck,
} from "lucide-react";
import { ProductCard } from "@/components/site/ProductCard";
import { ProductImage } from "@/components/ProductImage";
import { InstagramIcon, WhatsAppIcon } from "@/components/icons";
import { HeroCarousel } from "@/components/site/HeroCarousel";
import heroBg from "../../../public/images/hero.png";
import camisetaImg from "../../../public/images/camiseta-personalizada.png";
import poloImg from "../../../public/images/polo-empresarial.png";
import { getBanners, getCategories, getFaqs, getFeaturedProducts, getGallery, getSettings, getTestimonials } from "@/lib/data";
import { whatsappLink } from "@/lib/utils";
import type { Testimonial } from "@/lib/types";

export const revalidate = 60;

const CATEGORY_COLORS = ["#111111", "#3F3F46", "#27272A", "#52525B", "#18181B", "#71717A"];

export default async function HomePage() {
  const [settings, categories, featured, testimonials, faqs, banners, gallery] = await Promise.all([
    getSettings(),
    getCategories(),
    getFeaturedProducts(8),
    getTestimonials(),
    getFaqs(),
    getBanners(),
    getGallery(),
  ]);

  const galleryPreview = gallery
    .flatMap((c) => c.photos.map((p) => ({ ...p, categoryName: c.name })))
    .slice(0, 8);

  const wa = whatsappLink(settings.whatsapp, `Olá, ${settings.store_name}! Gostaria de solicitar um orçamento.`);

  return (
    <>
      {/* HERO */}
      {banners.length > 0 ? (
        <HeroCarousel banners={banners} />
      ) : (
        <section className="relative overflow-hidden bg-ink-950">
          <Image src={heroBg} alt="" aria-hidden="true" fill priority sizes="100vw" className="object-cover object-right" />
          <div className="absolute inset-0 bg-gradient-to-r from-ink-950/70 via-ink-950/30 to-transparent" />
          <div className="container-page relative grid min-h-[480px] sm:min-h-[560px] items-center py-20 lg:min-h-[640px]">
            <div className="max-w-2xl animate-fade-up">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-bold tracking-wider text-brand-100 uppercase ring-1 ring-white/20 backdrop-blur">
                <BadgeCheck className="h-4 w-4 text-neutral-300" /> {settings.tagline}
              </span>
              <h1 className="mt-6 text-4xl leading-[1.05] font-black tracking-tight text-white sm:text-5xl lg:text-6xl">
                {settings.hero_title}
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">{settings.hero_subtitle}</p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link href="/produtos" className="btn btn-lg bg-white text-brand-700 shadow-lg hover:bg-brand-100">
                  Ver catálogo <ArrowRight className="h-5 w-5" />
                </Link>
                <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-lg bg-white/10 text-white ring-1 ring-white/25 backdrop-blur hover:bg-white/20">
                  <WhatsAppIcon className="h-5 w-5" /> Orçamento pelo WhatsApp
                </a>
              </div>
              <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm text-slate-300">
                <span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-neutral-300" /> Qualidade garantida</span>
                <span className="flex items-center gap-2"><Palette className="h-4 w-4 text-neutral-300" /> Arte grátis</span>
                <span className="flex items-center gap-2"><Truck className="h-4 w-4 text-neutral-300" /> Envio para todo o Brasil</span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* STATS */}
      <section className="relative z-10 -mt-10">
        <div className="container-page">
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl bg-slate-200 shadow-xl shadow-brand-900/5 ring-1 ring-slate-200 lg:grid-cols-4">
            {[
              { value: settings.stats_clients, label: "Clientes atendidos" },
              { value: settings.stats_pieces, label: "Peças produzidas" },
              { value: settings.stats_followers, label: "Seguidores no Instagram" },
              { value: "100%", label: "Personalizável" },
            ].map((s) => (
              <div key={s.label} className="bg-white px-6 py-7 text-center">
                <p className="font-display text-3xl font-black text-brand-700 sm:text-4xl">{s.value}</p>
                <p className="mt-1 text-sm font-medium text-slate-500">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CATEGORIAS */}
      <section id="categorias" className="scroll-mt-24 py-16 sm:py-24">
        <div className="container-page">
          <div className="mx-auto max-w-2xl text-center">
            <span className="eyebrow">Nossas linhas</span>
            <h2 className="section-title mt-4">Uniformes para cada ocasião</h2>
            <p className="mt-4 text-lg text-slate-500">
              Do time de futebol ao torneio de pesca, da sua empresa ao evento da família — temos a peça certa.
            </p>
          </div>
          <div className="mt-14 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
            {categories.map((c, i) => (
              <Link
                key={c.id}
                href={`/produtos?categoria=${c.slug}`}
                className="group relative flex aspect-[3/4] flex-col justify-end overflow-hidden rounded-2xl bg-ink-900 p-4 sm:rounded-3xl sm:p-6"
              >
                <ProductImage
                  src={c.image_url}
                  alt={c.name}
                  color={CATEGORY_COLORS[i % CATEGORY_COLORS.length]}
                  className="!absolute inset-0 transition-transform duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/50 to-transparent" />
                <div className="relative">
                  <h3 className="text-base leading-tight font-extrabold text-white sm:text-xl">{c.name}</h3>
                  {c.description && <p className="mt-2 hidden text-sm text-slate-300 sm:line-clamp-2">{c.description}</p>}
                  <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-neutral-300 sm:mt-4 sm:text-sm">
                    Ver produtos <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* DESTAQUES */}
      <section className="bg-slate-50 py-16 sm:py-24">
        <div className="container-page">
          <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
            <div>
              <span className="eyebrow">Mais pedidos</span>
              <h2 className="section-title mt-4">Produtos em destaque</h2>
              <p className="mt-3 max-w-xl text-slate-500">Clique em detalhes para ver tecidos, cores e a tabela de medidas de cada peça.</p>
            </div>
            <Link href="/produtos" className="btn btn-secondary">
              Ver todos os produtos <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-12 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
            {featured.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      </section>

      {/* TÉCNICAS */}
      <section className="overflow-x-clip py-16 sm:py-24">
        <div className="container-page grid items-center gap-14 lg:grid-cols-2">
          <div>
            <span className="eyebrow">Personalização</span>
            <h2 className="section-title mt-4">As melhores técnicas para a sua marca</h2>
            <p className="mt-4 text-lg text-slate-500">
              Trabalhamos com equipamentos modernos e insumos de alta qualidade para entregar cores vivas e durabilidade.
            </p>
            <div className="mt-10 grid gap-5 sm:grid-cols-2">
              {[
                { icon: Droplets, title: "Sublimação total", text: "Estampa em toda a peça, cores vivas que não desbotam." },
                { icon: Brush, title: "Silk screen", text: "Clássico, resistente e ideal para grandes quantidades." },
                { icon: Scissors, title: "Bordado", text: "Acabamento elegante e sofisticado para uniformes corporativos." },
                { icon: Palette, title: "DTF", text: "Alta definição e liberdade de cores, até em pequenas tiragens." },
              ].map(({ icon: Icon, title, text }) => (
                <div key={title} className="rounded-2xl border border-slate-200 p-5 transition hover:border-brand-200 hover:shadow-lg">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-700 text-white shadow-lg shadow-brand-700/30">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-bold">{title}</h3>
                  <p className="mt-1 text-sm text-slate-500">{text}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="relative">
            <div className="absolute -inset-4 -z-10 rotate-3 rounded-[2.5rem] bg-gradient-to-br from-brand-700 to-neutral-500 opacity-20 blur-2xl" />
            <div className="grid grid-cols-2 gap-4">
              <div className="relative aspect-[3/4] overflow-hidden rounded-3xl shadow-2xl">
                <Image src={camisetaImg} alt="Camiseta personalizada" fill sizes="(max-width: 1024px) 50vw, 25vw" className="object-cover" />
              </div>
              <div className="relative mt-12 aspect-[3/4] overflow-hidden rounded-3xl shadow-2xl">
                <Image src={poloImg} alt="Polo empresarial bordada" fill sizes="(max-width: 1024px) 50vw, 25vw" className="object-cover" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* COMO FUNCIONA */}
      <section className="relative overflow-hidden bg-brand-800 py-16 sm:py-24 text-white">
        <div className="bg-grid absolute inset-0 opacity-50" />
        <div className="container-page relative">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-bold tracking-wider text-brand-100 uppercase">Simples e rápido</span>
            <h2 className="mt-4 font-display text-3xl font-extrabold text-white sm:text-4xl">Como fazer o seu pedido</h2>
          </div>
          <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: MessageCircle, title: "1. Fale com a gente", text: "Escolha o produto e envie sua ideia, logo ou referência." },
              { icon: Palette, title: "2. Aprovação da arte", text: "Criamos o layout e você aprova antes da produção." },
              { icon: Ruler, title: "3. Tamanhos e quantidades", text: "Use a tabela de medidas e informe a grade de tamanhos." },
              { icon: Clock, title: "4. Produção e entrega", text: "Produzimos com agilidade e entregamos no prazo combinado." },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-3xl bg-white/5 p-7 ring-1 ring-white/10 backdrop-blur transition hover:bg-white/10">
                <Icon className="h-8 w-8 text-neutral-300" />
                <h3 className="mt-5 text-lg font-bold text-white">{title}</h3>
                <p className="mt-2 text-sm text-brand-100">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* GALERIA */}
      {galleryPreview.length > 0 && (
        <section className="py-16 sm:py-24">
          <div className="container-page">
            <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
              <div>
                <span className="eyebrow">Nossos trabalhos</span>
                <h2 className="section-title mt-4">Galeria de fotos</h2>
                <p className="mt-3 max-w-xl text-slate-500">Confira algumas peças que já saíram da nossa produção.</p>
              </div>
              <Link href="/galeria" className="btn btn-secondary">
                Ver galeria completa <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
              {galleryPreview.map((p) => (
                <Link
                  key={p.id}
                  href="/galeria"
                  className="group relative aspect-square overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200 sm:rounded-3xl"
                >
                  <Image
                    src={p.image_url}
                    alt={p.caption ?? p.categoryName}
                    fill
                    sizes="(max-width: 768px) 50vw, 25vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-950/80 to-transparent p-3 text-xs font-semibold text-white opacity-0 transition group-hover:opacity-100 sm:text-sm">
                    {p.caption ?? p.categoryName}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* DEPOIMENTOS */}
      {testimonials.length > 0 && (
        <section className="overflow-x-clip py-16 sm:py-24">
          <div className="container-page">
            <div className="mx-auto max-w-2xl text-center">
              <span className="eyebrow">Depoimentos</span>
              <h2 className="section-title mt-4">Quem veste, recomenda</h2>
            </div>
            {/* Celular: carrossel automático e lento (pausa ao tocar) */}
            <div className="relative -mx-4 mt-10 overflow-hidden motion-reduce:overflow-x-auto md:hidden" aria-label="Depoimentos de clientes">
              <div
                className="flex w-max animate-marquee hover:[animation-play-state:paused] active:[animation-play-state:paused] motion-reduce:animate-none"
                style={{ animationDuration: `${Math.max(testimonials.length, 2) * 12}s` }}
              >
                {[...testimonials, ...testimonials].map((t, i) => (
                  <div key={`${t.id}-${i}`} className="w-[80vw] max-w-sm shrink-0 pl-4" aria-hidden={i >= testimonials.length}>
                    <TestimonialCard t={t} />
                  </div>
                ))}
              </div>
              <div className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-white to-transparent" />
              <div className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-white to-transparent" />
            </div>

            {/* Tablet e desktop: grade */}
            <div className="mt-14 hidden gap-6 md:grid md:grid-cols-3">
              {testimonials.map((t) => (
                <TestimonialCard key={t.id} t={t} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* FAQ */}
      {faqs.length > 0 && (
        <section id="faq" className="scroll-mt-24 bg-slate-50 py-16 sm:py-24">
          <div className="container-page grid gap-12 lg:grid-cols-[1fr_1.5fr]">
            <div>
              <span className="eyebrow">Dúvidas</span>
              <h2 className="section-title mt-4">Perguntas frequentes</h2>
              <p className="mt-4 text-slate-500">Não encontrou o que procurava? Fale com a nossa equipe pelo WhatsApp.</p>
              <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp mt-6">
                <WhatsAppIcon className="h-4 w-4" /> Chamar no WhatsApp
              </a>
            </div>
            <div className="space-y-3">
              {faqs.map((f) => (
                <details key={f.id} className="group rounded-2xl border border-slate-200 bg-white p-5 open:shadow-md">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-slate-900">
                    {f.question}
                    <ChevronDown className="h-5 w-5 shrink-0 text-brand-700 transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 leading-relaxed text-slate-600">{f.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="overflow-x-clip py-16 sm:py-24">
        <div className="container-page">
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-700 via-brand-800 to-ink-950 px-6 py-12 text-center shadow-2xl sm:px-16 sm:py-16">
            <div className="bg-grid absolute inset-0 opacity-40" />
            <div className="relative mx-auto max-w-2xl">
              <h2 className="font-display text-3xl font-black text-white sm:text-4xl">Vamos criar o uniforme da sua equipe?</h2>
              <p className="mt-4 text-lg text-brand-100">Solicite um orçamento sem compromisso. A arte é por nossa conta!</p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp btn-lg">
                  <WhatsAppIcon className="h-5 w-5" /> Falar no WhatsApp
                </a>
                {settings.instagram && (
                  <a
                    href={`https://www.instagram.com/${settings.instagram}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-lg bg-white text-brand-800 hover:bg-brand-50"
                  >
                    <InstagramIcon className="h-5 w-5" /> @{settings.instagram}
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function TestimonialCard({ t }: { t: Testimonial }) {
  return (
    <figure className="flex h-full flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
      <div className="flex gap-0.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star key={i} className={`h-4 w-4 ${i < t.rating ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />
        ))}
      </div>
      <blockquote className="mt-4 flex-1 leading-relaxed text-slate-600">“{t.content}”</blockquote>
      <figcaption className="mt-6 flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-700">
          {t.name.charAt(0)}
        </span>
        <span>
          <span className="block font-bold text-slate-900">{t.name}</span>
          {t.company && <span className="block text-sm text-slate-500">{t.company}</span>}
        </span>
      </figcaption>
    </figure>
  );
}
