import type { Metadata } from "next";
import { getSettings } from "@/lib/data";
import { whatsappLink } from "@/lib/utils";
import { tenantFromParams, type TenantParams } from "@/lib/site";
import { PLATFORM_NAME } from "@/lib/tenant";

export const metadata: Metadata = {
  title: "Política de Privacidade",
  description: "Como coletamos, usamos e protegemos os seus dados pessoais, de acordo com a LGPD (Lei nº 13.709/2018).",
};

export const revalidate = 3600;

/**
 * Política de Privacidade (LGPD). Texto-base: revise com o jurídico/contador da empresa
 * e mantenha a data de atualização em dia quando algo mudar.
 */
const LAST_UPDATE = "22 de novembro de 2026";

export default async function PrivacidadePage({ params }: { params: TenantParams }) {
  const company = await tenantFromParams(params);
  const s = await getSettings(company.id);
  const contact = [s.email, s.phone || s.whatsapp].filter(Boolean).join(" · ");

  const sections: { title: string; body: React.ReactNode }[] = [
    {
      title: "1. Quem somos",
      body: (
        <p>
          Este site é mantido por <strong>{s.store_name}</strong>
          {s.address || s.city ? `, com endereço em ${[s.address, s.city].filter(Boolean).join(" – ")}` : ""}, que atua como
          controladora dos dados pessoais tratados aqui, nos termos da Lei Geral de Proteção de Dados (Lei nº 13.709/2018 – LGPD).
          O site funciona na plataforma <strong>{PLATFORM_NAME}</strong>, que atua como operadora: armazena e processa os dados
          somente para prestar o serviço à {s.store_name}.
        </p>
      ),
    },
    {
      title: "2. Quais dados coletamos",
      body: (
        <ul>
          <li><strong>Pedido de orçamento:</strong> nome, telefone/WhatsApp, e-mail, empresa, CPF ou CNPJ, endereço, cidade, produtos, tamanhos, quantidades, preferências e mensagens que você escrever.</li>
          <li><strong>Provador virtual:</strong> as medidas corporais informadas são usadas apenas no seu navegador para simular o caimento e <strong>não são enviadas nem armazenadas</strong> por nós.</li>
          <li><strong>Navegação:</strong> contagem de visualizações dos produtos (sem identificar você) e, somente se você aceitar os cookies, dados de estatística e publicidade (Google Analytics e Meta Pixel).</li>
          <li><strong>Segurança:</strong> endereço IP, usado de forma temporária para limitar envios automáticos (anti-spam).</li>
        </ul>
      ),
    },
    {
      title: "3. Para que usamos os dados",
      body: (
        <ul>
          <li>Elaborar e enviar o orçamento solicitado e entrar em contato sobre ele (base legal: procedimentos preliminares a contrato, art. 7º, V).</li>
          <li>Emitir documentos fiscais e cumprir obrigações legais quando o pedido for fechado (art. 7º, II).</li>
          <li>Medir o desempenho do site e de campanhas, apenas com o seu consentimento (art. 7º, I).</li>
          <li>Proteger o site contra fraudes e spam (legítimo interesse, art. 7º, IX).</li>
        </ul>
      ),
    },
    {
      title: "4. Com quem compartilhamos",
      body: (
        <p>
          Não vendemos seus dados. Eles são processados pela plataforma {PLATFORM_NAME} e por fornecedores que ajudam a operar o site: hospedagem e banco de dados
          (Vercel e Supabase), envio de e-mails de aviso interno (Resend), verificação anti-robô (Cloudflare Turnstile) e, se você
          aceitar, ferramentas de estatística e anúncios (Google e Meta). Alguns desses serviços podem armazenar dados fora do
          Brasil, com as salvaguardas previstas na LGPD.
        </p>
      ),
    },
    {
      title: "5. Por quanto tempo guardamos",
      body: (
        <p>
          Pedidos de orçamento não fechados são mantidos por até 24 meses para histórico de atendimento. Dados de pedidos fechados
          são guardados pelo prazo exigido pela legislação fiscal (em regra, 5 anos). Depois disso, são excluídos ou anonimizados.
        </p>
      ),
    },
    {
      title: "6. Cookies",
      body: (
        <p>
          Usamos armazenamento local do navegador para manter o seu carrinho de orçamento e lembrar a sua escolha sobre cookies.
          Cookies de estatística e publicidade só são ativados se você clicar em &quot;Aceitar&quot; no aviso de cookies. Você pode
          mudar a escolha a qualquer momento pelo link &quot;Preferências de cookies&quot; no rodapé.
        </p>
      ),
    },
    {
      title: "7. Seus direitos",
      body: (
        <p>
          Você pode pedir, a qualquer momento e sem custo: confirmação de que tratamos seus dados, acesso, correção, anonimização,
          portabilidade, exclusão, informação sobre compartilhamento e revogação do consentimento (art. 18 da LGPD). Também pode
          reclamar à Autoridade Nacional de Proteção de Dados (ANPD).
        </p>
      ),
    },
    {
      title: "8. Como falar com a gente",
      body: (
        <p>
          Para exercer seus direitos ou tirar dúvidas sobre privacidade, fale com o nosso encarregado pelos canais: {contact || "WhatsApp"}
          {" "}
          (<a href={whatsappLink(s.whatsapp, "Olá! Tenho uma solicitação sobre meus dados pessoais (LGPD).")} target="_blank" rel="noopener noreferrer">WhatsApp</a>).
          Respondemos em até 15 dias.
        </p>
      ),
    },
  ];

  return (
    <>
      <section className="relative overflow-hidden bg-ink-950 py-14 text-white sm:py-20">
        <div className="bg-grid absolute inset-0 opacity-40" />
        <div className="container-page relative max-w-3xl">
          <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-bold tracking-wider text-brand-100 uppercase">LGPD</span>
          <h1 className="mt-4 text-4xl font-black text-white sm:text-5xl">Política de Privacidade</h1>
          <p className="mt-4 text-lg text-slate-300">Última atualização: {LAST_UPDATE}</p>
        </div>
      </section>

      <section className="py-14 sm:py-20">
        <div className="container-page max-w-3xl space-y-10 text-slate-600 [&_a]:font-semibold [&_a]:text-brand-700 [&_a]:underline [&_li]:mt-2 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
          {sections.map((sec) => (
            <div key={sec.title}>
              <h2 className="mb-3 font-display text-xl font-extrabold text-slate-900">{sec.title}</h2>
              <div className="leading-relaxed">{sec.body}</div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
