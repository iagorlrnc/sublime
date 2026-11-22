# Relatório de Análise Técnica e Avaliação de Mercado
## Projeto: Catálogo Uniformes (SaaS) — antes "63 Uniformes": vitrine, orçamento com PIX, provador 3D, painéis e landing

| Item | Detalhe |
|---|---|
| Versão do relatório | **3.0** — 24/11/2026: transformação em SaaS (seção 11). Versão 2.0 de 23/11/2026 mantida abaixo; ver [Histórico de versões](#10-histórico-de-versões) |
| Branch analisada | `63uniformes` (commit `7d925ab` + transformação em SaaS **ainda não commitada**) |
| Escopo | Código-fonte completo (`src/`, `supabase/`, `scripts/`, `public/`, `tests/`), banco de dados, segurança, LGPD, SEO, desempenho, UX, painel e site público |
| Método | Leitura do código, checagem de tipos (`tsc --noEmit`), 20 testes automatizados, build de produção (`next build`), verificação no navegador, estimativa de esforço por módulo e comparação com preços públicos de mercado (fontes na seção 9) |
| Situação da verificação | ✅ Tipos sem erros · ✅ 20/20 testes · ✅ build de produção · ✅ site público e provador 3D conferidos no navegador · ⚠️ fluxos do painel com login real (2FA, PIX) não testados |

---

## 1. Resumo executivo

O projeto é uma **plataforma web sob medida** para uma confecção de uniformes (Palmas‑TO). Ela junta produtos que normalmente são comprados separados:

1. **Site institucional + catálogo** com SEO técnico e dados estruturados (equivale a um site de agência ou a um plano de plataforma de loja).
2. **Carrinho de orçamento com vários itens**, que gera **PDF e Word (.docx)** no padrão da empresa e integra com o WhatsApp (equivale a um CPQ, ou "configure, price, quote", simplificado).
3. **Cobrança do sinal via PIX** no próprio orçamento, com QR Code e "copia e cola" no padrão oficial do Banco Central, sem gateway e sem taxa.
4. **Provador virtual 3D com recomendação de tamanho** pelas medidas do cliente, com a cor escolhida e o acabamento de cada tipo de peça (equivale a soluções SaaS como a Sizebay, vendidas por assinatura e sob consulta).
5. **Painel administrativo completo** com papéis, RLS, verificação em duas etapas (2FA), gestão de leads, funil de status e configurações (equivale a um CMS com um mini‑CRM).

Desde a versão 1.0 deste relatório, **os 16 problemas apontados foram tratados** (15 corrigidos e 1 mitigado). O projeto também passou a ter testes, CI e monitoramento de erros (seção 6.2).

### Valor do projeto (síntese)

| Ótica de avaliação | Valor |
|---|---|
| **Custo de reconstrução** (≈ 1.105 h × R$ 100–200/h, dev pleno/sênior) | **R$ 110.500 a R$ 221.000** (ponto médio: R$ 165.750) |
| **Valor justo de mercado** (preço de venda do projeto pronto, com desconto pelas lacunas que restam e pelo porte do cliente) | **R$ 95.000 a R$ 125.000** |
| **➡ Valor de referência recomendado (v2.0, empresa única)** | **R$ 110.000** |
| **➡ Valor de referência da versão 3.0 (SaaS)** | **R$ 145.000** (faixa R$ 125 a 165 mil; ver seção 11) |
| Versão **sem o provador 3D** (site + catálogo + orçamento + PIX + painel) | R$ 50.000 a R$ 70.000 |
| Manutenção e evolução mensal sugerida | R$ 1.500 a R$ 3.500/mês |
| Custo de infraestrutura | R$ 0 (planos gratuitos) até cerca de US$ 45/mês (Supabase Pro + Vercel Pro) |
| *Referência: versão 1.0 (antes das correções)* | *R$ 85.000 (faixa de R$ 70.000 a R$ 100.000)* |

> O **custo de reconstrução** responde à pergunta "quanto custaria contratar alguém para fazer isso do zero". O **valor justo de mercado** responde a "por quanto isso seria vendido hoje com honestidade". Na conversa anterior, antes do recálculo completo, foi citada uma estimativa preliminar de cerca de R$ 105 mil. O recálculo módulo a módulo da seção 4 chegou a **R$ 110 mil**, que passa a ser o valor oficial deste relatório. Os valores não incluem impostos (ISS/Simples) nem a margem de agência acima da média.

---

## 2. Stack tecnológica

| Camada | Tecnologia | Avaliação |
|---|---|---|
| Framework | **Next.js 16.4 (App Router)**, React 19.3 (Server Components + Server Actions), Turbopack | Atual, padrão de mercado em 2026 |
| Linguagem | **TypeScript** estrito (checagem de tipos sem erros) | ✅ |
| Estilo | **Tailwind CSS v4**, fontes Inter/Montserrat via `next/font` | ✅ |
| Backend/BaaS | **Supabase**: Auth com **MFA/TOTP**, PostgreSQL com **Row Level Security**, Storage | ✅ |
| 3D | **Three.js 0.187** + malhas **MakeHuman (CC0)** convertidas para `.glb` por script próprio e comprimidas com **EXT_meshopt_compression** | Diferencial técnico raro |
| Documentos | **pdf-lib** + **JSZip** (PDF e `.docx` no navegador e no servidor) | ✅ Sem dependências nativas |
| Pagamentos | **PIX BR Code** próprio (EMV/CRC16) + `qrcode` | ✅ Sem gateway nem taxa |
| Qualidade | **Vitest** (20 testes), **GitHub Actions** (tipos + testes + build), `onRequestError` + telas de erro | ✅ |
| Integrações opcionais | Cloudflare Turnstile, Resend (e-mail), GA4, Meta Pixel, webhook de erros | Ligadas por variável de ambiente |
| Dependências | Versões fixadas (sem `latest`) | ✅ Builds reproduzíveis |
| Hospedagem alvo | Vercel (ou Node/Nginx) com subdomínio `admin.` | ✅ |

### Tamanho do código (aproximado, sem `node_modules`/assets)

| Área | Linhas |
|---|---|
| Provador virtual 3D (`mannequin3d/*`, `MannequinCanvas3D`, `VirtualMannequinStudio`, `lib/mannequin.ts`) | ~4.700 |
| Scripts 3D (geração e compressão dos manequins) | ~1.000 |
| Orçamento + PIX (carrinho, documentos, cobrança, rotas de PDF/DOCX/CSV) | ~2.600 |
| Painel administrativo (páginas, componentes, Server Actions) | ~5.400 |
| Site público (páginas + componentes) | ~3.900 |
| Bibliotecas de apoio (`src/lib`: dados, auth, SEO, antispam, PIX, monitoramento etc.) | ~2.800 |
| Banco (schema, seed, migrações) | ~800 |
| Testes automatizados | ~200 |
| **Total em `src/`** | **≈ 16.300 linhas** (contra ≈ 10–12 mil na versão 1.0) |

---

## 3. Inventário de funcionalidades

### 3.1 Site público (`seudominio.com.br`)

| Página / recurso | O que faz |
|---|---|
| **Home** (`/`) | Hero editável ou carrossel de banners, números da empresa, categorias, produtos em destaque, técnicas de personalização, passo a passo do pedido, depoimentos, FAQ e CTA final |
| **Catálogo** (`/produtos`) | Filtro por categoria, busca textual, ordenação (relevância, mais vistos, nome, menor/maior preço) |
| **Categorias** (`/categorias`) | Grade de categorias com capa |
| **Produto** (`/produtos/[slug]`) | Galeria, seleção de cor, **seletor de tamanho que mostra as medidas na hora**, tabela de medidas com guia de como medir, especificações, WhatsApp pré‑preenchido, "adicionar ao orçamento" e contador de visualizações protegido contra inflação |
| **Provador virtual 3D** (`/produtos/[slug]/manequim`) | Ver a seção 3.2 |
| **Orçamento** (`/orcamento`) | Carrinho com vários itens e grade de tamanho × quantidade, dados do cliente com máscaras de telefone e CPF/CNPJ, preferências de personalização, pagamento e entrega, **aceite LGPD obrigatório** e **verificação anti‑robô**. Gera **PDF e DOCX no padrão da empresa** (incluindo a chave PIX, se configurada), salva no banco, **avisa a equipe por e-mail** e oferece envio pelo WhatsApp |
| **Política de Privacidade** (`/privacidade`) | Texto LGPD: dados coletados, finalidades e bases legais, compartilhamento, retenção, cookies, direitos do titular e canal de contato |
| **Sobre, Contato, Perguntas frequentes** | Conteúdo vindo das configurações do painel |
| **Aviso de cookies** | GA4 e Meta Pixel só carregam depois do aceite, com evento de conversão (`generate_lead`/`Lead`) ao enviar orçamento |
| **SEO** | Metadata por página, Open Graph, `sitemap.xml` dinâmico, `robots.txt` que bloqueia o admin, **JSON‑LD `ClothingStore`** em todo o site e **`Product`** com oferta em BRL nas páginas de produto |
| **Resiliência** | Telas de erro amigáveis que avisam o monitoramento, página 404 própria e **modo demonstração** sem Supabase |

### 3.2 Provador virtual 3D (principal diferencial)

- Manequins **masculino e feminino** realistas (MakeHuman CC0) com **10 morph targets anatômicos** calibrados em centímetros, gerados por pipeline próprio de exportação glTF 2.0.
- O cliente informa **altura, peito/busto, cintura, quadril e ombros** ou escolhe biotipos prontos, inclusive infantis, e o corpo se deforma em tempo real.
- A peça é ajustada ao **tamanho escolhido** pela tabela de medidas do painel: estica e sobe quando aperta, sobra quando fica larga, com colisão contra a pele.
- **Novo:** a peça usa a **cor escolhida** e o **acabamento do tipo de produto**:

| Tipo (detectado pelo nome/categoria) | Como aparece no manequim |
|---|---|
| Camiseta | Lisa, manga curta |
| Polo | Gola dobrada, carcela e 2 botões |
| Pesca | **Manga longa** com punhos em contraste e painéis laterais |
| Esportivo | Recortes laterais e punhos em cor de contraste |
| Profissional | 2 faixas refletivas no tronco, faixas nas mangas e bolso no peito |

- **Avaliação de caimento** por região (peito, cintura, comprimento, ombros e calção), **recomendação automática do melhor tamanho**, **mapa de calor** de folga/aperto e **cotas de medida** sobre a peça (também na manga longa).
- Estúdio 3D (ciclorama, piso refletivo, LEDs, plataforma giratória, régua de altura) e câmeras frente/lateral/costas.
- **Novo:** modelos comprimidos **sem perda** (dados idênticos aos originais, conferidos por script): manequim de **3,4 MB → ~0,78 MB**, camiseta de **342 KB → ~148 KB** e textura de relevo em WebP (121 KB).

### 3.3 Painel administrativo (`admin.seudominio.com.br`)

| Módulo | Recursos |
|---|---|
| **Acesso** | Painel só pelo subdomínio; `/admin` por caminho apenas em previews da Vercel. Login com e-mail/senha, **verificação em duas etapas (TOTP)** exigida no proxy e no servidor, recuperação de senha, **senhas com mínimo de 10 caracteres** (letras e números, bloqueando senhas comuns e com o e-mail), papéis `admin`/`editor`/`none` e RLS |
| **Dashboard** | KPIs, funil por status, orçamentos recentes e ranking dos mais vistos |
| **Produtos** | CRUD, busca e filtros, upload múltiplo de fotos com capa e ordenação, editor de cores, tamanhos e **tabela de medidas visual**, duplicar, ativar/destacar com um clique |
| **Tabelas de medidas** | Modelos reutilizáveis aplicados com um clique |
| **Categorias** | CRUD com imagem, ordenação e ativação |
| **Orçamentos (leads)** | Status (Novo → Fechado/Perdido), anotações, **preço unitário por item**, **PDF/DOCX preenchidos**, resposta pelo WhatsApp, **exportação CSV** e **cobrança PIX** (sinal configurável ou valor total, QR Code, copia e cola, envio pelo WhatsApp, confirmação de pagamento e aviso quando os preços mudam depois da cobrança) |
| **Conteúdo** | Banners, depoimentos e FAQ |
| **Configurações** (só admin) | Textos, contatos, endereço, horário, números e **dados de recebimento PIX** (chave, nome, cidade e percentual padrão do sinal) |
| **Usuários** (só admin) e **Meu perfil** | Criar, alterar papel e excluir usuários. Trocar nome e senha. **Ativar/desativar 2FA** com QR Code |

### 3.4 Banco de dados

10 tabelas (`profiles`, `categories`, `size_chart_templates`, `products`, `product_view_events`, `quote_requests`, `banners`, `testimonials`, `faqs`, `settings`), triggers de `updated_at`, funções `is_staff()`/`is_admin()` (`security definer`), RLS por tabela, bucket `media` com escrita restrita à equipe e migrações idempotentes. Novidades:

- **Contador de visualizações** que conta no máximo 1 por visitante por produto por dia. O visitante é identificado pelo IP real informado pelo gateway, que o navegador não controla.
- **Índice único** no número do orçamento.
- Colunas de **PIX** (`settings`) e da **cobrança** (`quote_requests.payment`).

> ⚠️ Bancos existentes precisam rodar `supabase/migrations/20261123_seguranca_pix.sql`.

### 3.5 Qualidade, segurança e operação

| Recurso | Detalhe |
|---|---|
| Testes automatizados | 20 testes (Vitest): PIX (incluindo o **exemplo oficial do Manual do BR Code**), orçamento, senha, anti‑spam, JSON‑LD e recomendação de tamanho |
| CI | GitHub Actions roda checagem de tipos, testes e build a cada push/PR |
| Anti‑spam | Honeypot + limite de 5 envios por IP a cada 10 min + Cloudflare Turnstile (opcional) |
| LGPD | Política de privacidade, aceite obrigatório (validado no servidor) e cookies de marketing só com consentimento |
| Alertas | E-mail à equipe a cada orçamento (Resend, opcional) |
| Monitoramento | Erros do servidor (`onRequestError`) e do navegador viram log estruturado e, opcionalmente, alerta em webhook (Slack/Discord) com agrupamento de repetições |
| Desempenho | Uma única consulta para todos os itens do carrinho e modelos 3D comprimidos |

---

## 4. Valor por funcionalidade

Taxa base: **R$ 150/h** (dev pleno/sênior React/Next.js, ponto médio da faixa de R$ 80 a R$ 200/h encontrada para 2026). As colunas mínima e máxima usam R$ 100/h e R$ 200/h.

| # | Módulo | Horas | Mínimo (R$ 100/h) | **Base (R$ 150/h)** | Máximo (R$ 200/h) | Por que vale isso |
|---|---|---|---|---|---|---|
| 1 | Planejamento, arquitetura, UI/UX e design system | 50 | 5.000 | **7.500** | 10.000 | Identidade visual própria, componentes reutilizáveis, responsividade |
| 2 | Infraestrutura: proxy por subdomínio, Auth SSR, schema, RLS, Storage, seed, migrações, modo demo | 55 | 5.500 | **8.250** | 11.000 | Segurança no banco (RLS), arquitetura com dois domínios |
| 3 | Site público: home, catálogo, produto, institucionais e SEO básico | 120 | 12.000 | **18.000** | 24.000 | Compatível com um "site corporativo" (R$ 5 a 20 mil+) somado ao catálogo dinâmico |
| 4 | Carrinho de orçamento + PDF/DOCX + WhatsApp | 90 | 9.000 | **13.500** | 18.000 | CPQ simples: o cliente sai com um orçamento formal no padrão da empresa |
| 5 | **Provador virtual 3D + recomendação de tamanho + peças por tipo e cor + compressão** | 360 | 36.000 | **54.000** | 72.000 | Pipeline 3D próprio, simulação de caimento, acabamentos por tipo e modelos otimizados. SaaS equivalentes custam de US$ 129 a 549/mês ou sob consulta |
| 6 | Painel administrativo completo (8 módulos + dashboard + usuários) | 230 | 23.000 | **34.500** | 46.000 | CMS e mini‑CRM sob medida com controle de papéis |
| 7 | **Segurança e LGPD:** política de privacidade, consentimento, antispam, 2FA, política de senha, contador protegido, nº de orçamento único, restrição do `/admin` | 50 | 5.000 | **7.500** | 10.000 | Reduz o risco jurídico e operacional e protege dados de clientes (CPF/CNPJ, endereço) |
| 8 | **Cobrança PIX no orçamento** (BR Code, QR, painel de cobrança, documentos) | 40 | 4.000 | **6.000** | 8.000 | Fecha o pedido online sem gateway e sem taxa por transação |
| 9 | **Marketing e conversão:** GA4 + Meta Pixel com consentimento, eventos de lead, JSON‑LD, alerta de orçamento por e-mail | 20 | 2.000 | **3.000** | 4.000 | Campanhas mensuráveis, SEO local e resposta mais rápida aos leads |
| 10 | **Qualidade:** testes, CI, monitoramento de erros | 35 | 3.500 | **5.250** | 7.000 | Manutenção segura e detecção rápida de falhas |
| 11 | QA, responsividade, ajustes finos e documentação (README, scripts) | 55 | 5.500 | **8.250** | 11.000 | Documentação de deploy, migrações e scripts |
| | **Total (custo de reconstrução)** | **≈ 1.105 h** | **110.500** | **165.750** | **221.000** | |

### Do custo de reconstrução ao valor justo de mercado

| Ajuste | Versão 1.0 | **Versão 2.0** |
|---|---|---|
| Lacunas técnicas | −10% a −15% (sem testes, antispam fraco, sem analytics, sem LGPD) | **−3% a −5%** (sem testes E2E, PIX com confirmação manual, migração pendente; ver 6.3) |
| Porte do cliente (PME regional) e preços praticados no Tocantins | −20% a −30% | −20% a −30% |
| Diferencial competitivo do provador 3D | +5% a +10% | +5% a +10% |
| Fator de prudência (pouco tempo em produção) | aplicado | aplicado |
| **Resultado** | R$ 70.000 a R$ 100.000 (ref. R$ 85.000) | **R$ 95.000 a R$ 125.000 (ref. R$ 110.000)** |

> **Observação de transparência:** o histórico do git mostra 7 commits entre 19 e 22/11/2026, e as correções de 22–23/11 ainda não foram commitadas. O valor mede **o que foi entregue** (escopo e complexidade), não as horas efetivamente gastas. Ferramentas de IA e reaproveitamento de código diminuem o custo de produção, mas não o valor do resultado para o cliente. A pouca maturidade em produção continua sendo um motivo de desconto.

---

## 5. Comparação com outras plataformas

### 5.1 Tabela comparativa

| Critério | **63 Uniformes (este projeto)** | Nuvemshop | Shopify | Wix / construtores | WordPress + WooCommerce |
|---|---|---|---|---|---|
| Custo inicial | Alto (projeto sob medida) | R$ 0 | R$ 0 | R$ 0 | Baixo a médio |
| Mensalidade da plataforma | Cerca de R$ 0 a 250 (infra) | Grátis, R$ 59, R$ 139 ou R$ 389/mês | US$ 19 a 399/mês (cerca de R$ 210/mês no Basic, segundo estimativas) | Varia | Hospedagem e plugins |
| Taxa por venda | **0%** (PIX direto na conta) | 0% a 2% (conforme plano/gateway) | 2% no Basic + gateway (Shopify Payments indisponível no Brasil) | Varia | Gateway |
| **Orçamento B2B com grade e PDF/DOCX no modelo da empresa** | ✅ Nativo | ❌ (só por apps) | ❌ (só por apps) | ❌ | Plugins pagos e limitados |
| **Provador 3D com recomendação de tamanho** | ✅ Nativo, por tipo de peça e cor | Por app de terceiros (Sizebay etc., sob consulta) | Por app (cerca de US$ 129 a 549/mês) | ❌ | Plugins |
| Tabela de medidas por produto + modelos reutilizáveis | ✅ | Parcial | Por app | ❌ | Plugins |
| Gestão de leads com funil | ✅ Simples + alerta por e-mail | ❌ | ❌ | Formulários | Plugins |
| Pagamento online | ⚠️ **PIX do sinal/total** (QR + copia e cola, confirmação manual); sem cartão | ✅ Checkout completo | ✅ | ✅ | ✅ |
| Estoque, frete, NF‑e, marketplaces | ❌ | ✅ | ✅ (apps) | Parcial | Plugins |
| 2FA no painel | ✅ (TOTP) | ✅ | ✅ | ✅ | Plugin |
| LGPD (política + consentimento de cookies) | ✅ | ✅ | Por app | Parcial | Plugins |
| Propriedade do código e dos dados | ✅ Total | ❌ (dependência) | ❌ | ❌ | ✅ |
| Personalização sem limites | ✅ | Limitada a temas/apps | Alta, mas com custo | Baixa | Alta |
| Manutenção técnica | Exige desenvolvedor (com testes e CI) | Inclusa | Inclusa | Inclusa | Exige atualização constante |

### 5.2 Comparação de custo total em 3 anos (equivalente em SaaS)

Para chegar às principais funções deste projeto com ferramentas de mercado (câmbio estimado: **R$ 5,50/US$**):

| Ferramenta equivalente | Custo mensal | 36 meses |
|---|---|---|
| Nuvemshop Impulso (loja/catálogo) | R$ 139 | R$ 5.004 |
| Provador virtual SaaS (faixa citada pela Shopify para o setor) | US$ 129 a 549 (cerca de R$ 710 a 3.020) | R$ 25.500 a R$ 108.700 |
| Configurador/personalizador 3D (Zakeke Starter a Scale) | US$ 29,90 a 149,90 + taxa por venda | R$ 5.900 a R$ 29.700 |
| CRM para leads (RD Station CRM Basic, 2 usuários) | R$ 131 | R$ 4.730 |
| **Total aproximado** | | **R$ 35.000 a R$ 140.000** |

Mesmo assim, o resultado **não seria equivalente**: o orçamento com grade e documento no modelo da empresa, a cobrança PIX dentro do orçamento e o provador ligado à tabela de medidas de cada produto exigiriam integrações extras. A faixa de **R$ 95 mil a R$ 125 mil** está coerente com o que o mercado cobra pelas mesmas capacidades.

### 5.3 Concorrentes diretos do provador

| Solução | Modelo | Diferença em relação a este projeto |
|---|---|---|
| **Sizebay** (brasileira, mais de 1.200 lojas) | B2B por assinatura, preço sob consulta, integração em cerca de 7 dias úteis | Mais madura e com dados de muitas lojas. A do projeto é própria, sem mensalidade e mostra o caimento em 3D com a cor e o tipo da peça |
| Zakeke | SaaS de personalização 2D/3D | Foca em personalizar estampa, não em caimento e tamanho |
| Freelancers de Three.js (Fiverr/Upwork) | Projeto avulso | Normalmente entregam um visualizador de produto, não simulação anatômica com recomendação |

---

## 6. Pontos positivos, problemas corrigidos e riscos que permanecem

### 6.1 ✅ Pontos positivos

1. **Diferencial raro:** provador 3D com simulação de caimento, recomendação de tamanho e acabamento por tipo de peça, incomum até em grandes varejistas brasileiros.
2. **Fluxo B2B completo:** orçamento por grade e quantidade → documento formal → cobrança do sinal via PIX, sem forçar um e-commerce tradicional.
3. **Segurança em camadas:** RLS no banco, verificação no servidor em cada Server Action, painel isolado em subdomínio, 2FA, política de senha, preços recalculados no servidor, antispam e chave `service_role` só no servidor.
4. **Conformidade:** política de privacidade, consentimento para formulários e cookies de marketing.
5. **Stack moderna e sem licença** (Next.js 16, React 19, Tailwind 4, Supabase), com **versões fixadas**.
6. **Qualidade verificável:** TypeScript estrito, 20 testes, CI e monitoramento de erros.
7. **Autonomia do cliente:** quase todo o conteúdo e os dados do PIX são editáveis pelo painel.
8. **Resiliência:** modo demonstração, fallback para bancos sem as migrações, telas de erro e recursos opcionais que só ligam com as chaves.
9. **Zero taxa por venda** e posse total do código e dos dados.
10. **Ativos 3D com licença CC0** (MakeHuman), sem risco de direitos autorais.

### 6.2 Problemas encontrados na análise (v1.0) e como foram resolvidos

| # | Problema (v1.0) | Status | Como foi resolvido | Onde |
|---|---|---|---|---|
| 1 | Sem testes automatizados | ✅ Corrigido | 20 testes com Vitest + CI no GitHub Actions (tipos, testes e build) | `tests/`, `.github/workflows/ci.yml` |
| 2 | Antispam fraco (só honeypot) | ✅ Corrigido | Limite de 5 envios por IP a cada 10 min + Cloudflare Turnstile opcional | `src/lib/antispam.ts` |
| 3 | Visualizações manipuláveis | ✅ Corrigido | No máximo 1 por visitante por produto por dia, com deduplicação no banco | migração `20261123` |
| 4 | LGPD sem política nem consentimento | ✅ Corrigido | `/privacidade`, link no rodapé e aceite obrigatório nos dois formulários, validado no servidor | `src/app/(site)/privacidade` |
| 5 | Equipe não era avisada de novos orçamentos | ✅ Corrigido | E-mail via Resend com itens e link para o painel, enviado depois da resposta ao cliente | `src/lib/notify.ts` |
| 6 | Sem analytics/pixel | ✅ Corrigido | GA4 e Meta Pixel após aceite de cookies, com evento de lead | `Analytics.tsx` |
| 7 | Sem dados estruturados | ✅ Corrigido | JSON‑LD `ClothingStore` e `Product` | `src/lib/seo.ts` |
| 8 | Dependências em `latest` | ✅ Corrigido | Versões fixadas | `package.json` |
| 9 | Nº do orçamento com colisão possível | ✅ Corrigido | 6 caracteres criptográficos sem 0/O/1/I + índice único + nova tentativa automática | `src/lib/quote.ts`, `actions.ts` |
| 10 | `/admin` acessível em `*.vercel.app` | ✅ Corrigido | Só em previews (ou com `ALLOW_ADMIN_PATH=true`) | `src/proxy.ts` |
| 11 | Senha mínima de 6 caracteres, sem 2FA | ✅ Corrigido | Mínimo de 10 com letras e números + 2FA TOTP exigido no login, no proxy e no servidor | `src/lib/password.ts`, `MfaSettings.tsx` |
| 12 | Provador com camiseta azul padrão para tudo | ✅ Corrigido | Cor escolhida + acabamento por tipo (polo, pesca, esportivo, profissional) | `mannequin3d/styles.ts` |
| 13 | Modelos 3D pesados (3,4 MB + 0,9 MB) | ✅ Corrigido | Meshopt sem perda (~0,78 MB), relevo em WebP e textura não usada removida | `scripts/compress-mannequins.mjs` |
| 14 | Uma consulta por item no carrinho | ✅ Corrigido | Uma única consulta (`getProductsBySlugs`) | `src/lib/data.ts` |
| 15 | Sem pagamento online | ✅ Corrigido (parcial) | Cobrança PIX no orçamento (sinal ou total), sem cartão nem checkout | `src/lib/pix.ts`, `PixCharge.tsx` |
| 16 | Histórico curto, sem monitoramento | ✅ Mitigado | Monitoramento de erros do servidor e do navegador + alerta por webhook. A maturidade só vem com tempo de uso | `src/lib/monitoring.ts`, `instrumentation.ts` |

### 6.3 ⚠️ Riscos e limitações que permanecem

| # | Ponto | Impacto | Recomendação |
|---|---|---|---|
| 1 | **Migração `20261123_seguranca_pix.sql` ainda não aplicada** no banco de produção | Contador protegido, nº único e PIX não funcionam até aplicar | Rodar no SQL Editor do Supabase antes do deploy |
| 2 | **Alterações ainda não commitadas** | Risco de perda e sem rastreabilidade | Commitar e abrir PR para `main` |
| 3 | **Fluxos do painel não testados com login real** (2FA, PIX, configurações) | Algum detalhe de integração pode falhar | Teste manual guiado após a migração; depois, testes E2E |
| 4 | **Sem testes E2E** (Playwright) | Regressões de interface passam despercebidas | Cobrir orçamento, login com 2FA e cobrança PIX |
| 5 | **PIX estático com confirmação manual** | Exige conferir o extrato; sem baixa automática | Com volume maior, integrar a API Pix Cobrança de um PSP (webhook de pagamento) |
| 6 | **Limite por IP em memória** (por instância serverless) | Em várias instâncias, o limite é por instância | Turnstile em produção (já suportado) ou rate limit distribuído (Redis/Upstash) |
| 7 | **Recursos opcionais dependem de chaves** (Turnstile, Resend, GA4, Pixel, webhook) | Sem as chaves, ficam desligados | Preencher o `.env` de produção |
| 8 | **Política de privacidade é texto‑base** | Pode não refletir exatamente a operação | Revisão jurídica |
| 9 | **2FA é opcional por usuário**, e o Supabase não tem códigos de recuperação | Admin sem 2FA fica só com a senha; quem perder o celular precisa de ajuda via painel do Supabase | Política interna: 2FA obrigatório para admins e 2 aplicativos cadastrados |
| 10 | **Acabamentos 3D são procedurais** (não modelos 3D exclusivos por peça); só o manequim masculino foi conferido visualmente | Fidelidade aproximada; o feminino pode ter pequenos ajustes | Revisão visual no feminino e, se necessário, modelos dedicados de polo/manga longa |
| 11 | **Nome da loja no banco está "Uniformes"** (sem o "63") | Aparece no rodapé e nos dados estruturados | Corrigir em Configurações |
| 12 | **Exportação CSV não inclui a cobrança PIX** | Relatório financeiro incompleto | Adicionar colunas de valor/status do PIX |
| 13 | **Sem estoque, frete e NF‑e** | Fora do escopo atual (venda B2B por orçamento) | Só se a empresa for vender no varejo online |

---

## 7. Informações complementares

### 7.1 Custos recorrentes estimados

| Item | Valor |
|---|---|
| Domínio `.com.br` | cerca de R$ 40/ano |
| Supabase | Grátis no início. Pro a partir de US$ 25/mês por organização (inclui US$ 10 em créditos de computação). MFA TOTP sem custo |
| Vercel | Hobby grátis (uso não comercial). Pro a US$ 20/usuário/mês |
| Cloudflare Turnstile | Gratuito |
| Resend (e-mail de alerta) | Grátis até um volume baixo |
| GA4 / Meta Pixel | Gratuitos |
| PIX | Sem custo pelo sistema. Para conta PJ, o banco pode cobrar tarifa no recebimento, conforme o contrato da empresa |
| **Total típico em produção comercial** | **cerca de US$ 45/mês (≈ R$ 250/mês)** |

### 7.2 Roadmap sugerido (próxima fase)

| Prioridade | Item | Esforço | Valor agregado |
|---|---|---|---|
| Alta | Aplicar migração, commitar, testar o painel com login real e preencher as chaves | ~4 h | Coloca as correções em produção |
| Alta | Testes E2E (Playwright): orçamento, login com 2FA e PIX | ~20 h | Evita regressões de interface |
| Média | PIX com baixa automática (API Pix Cobrança de um PSP + webhook) | ~30 h | Confirmação de pagamento sem conferir extrato |
| Média | CSV/dashboard financeiro com sinais recebidos | ~10 h | Visão de caixa |
| Média | Rate limit distribuído e 2FA obrigatório para admins | ~8 h | Segurança em escala |
| Opcional | Área do cliente (acompanhar pedido e produção) | ~80 h | Fidelização |
| Opcional | Modelos 3D dedicados por peça (polo, manga longa) | ~60 h | Provador ainda mais fiel |

### 7.3 Possibilidade de produto (SaaS)

O provador 3D, o orçamento por grade e a cobrança PIX servem a **qualquer confecção de uniformes**. Transformar o projeto em SaaS multi‑empresa (tenant por subdomínio, parecido com o proxy atual) abriria receita recorrente. Para referência, ferramentas do setor cobram de US$ 30 a 549/mês por loja.

---

## 8. Conclusão

O projeto passou de **tecnicamente sólido com lacunas de maturidade** (v1.0) para **pronto para operação comercial**, faltando apenas os passos de implantação da seção 6.3 (aplicar a migração, commitar e preencher as chaves). Os 16 problemas apontados foram tratados, e o projeto ganhou recursos que aumentam diretamente a receita e a segurança: **PIX no orçamento, 2FA, LGPD, antispam, analytics com consentimento, SEO estruturado e um provador 3D mais fiel e 4× mais leve**.

O provador 3D continua sendo o principal diferencial, com cerca de um terço do valor. As fragilidades que restam são **operacionais** (testes E2E, conciliação manual do PIX, tempo em produção), não de arquitetura.

**Valor de referência do projeto: R$ 110.000** (faixa justa de R$ 95.000 a R$ 125.000; custo de reconstrução de R$ 110.500 a R$ 221.000).

---

## 9. Fontes de pesquisa

### Mercado de desenvolvimento (preço de sites e hora de desenvolvedor)
- Hostinger: [Quanto custa um site para pequena empresa em 2026](https://www.hostinger.com/pt/tutoriais/?p=46889) (site institucional personalizado de R$ 5.000 a R$ 50.000)
- Hostinger: [Custo de site e-commerce 2026](https://www.hostinger.com/br/tutoriais/?p=54949) (de R$ 10.000 a mais de R$ 100.000)
- Wix: [Quanto custa um site profissional](https://pt.wix.com/blog/quanto-custa-um-site-profissional) (corporativo de R$ 5.000 a R$ 20.000+)
- InfinitePay: [Quanto custa criar um site](https://www.infinitepay.io/blog/quanto-custa-criar-um-site)
- HostGator: [Custo do desenvolvimento de sites](https://hostgator.com.br/blog/custo-do-desenvolvimento-de-sites/)
- Nuvemshop: [Quanto custa um site em 2026](https://www.nuvemshop.com.br/blog/quanto-custa-um-site/)
- Agilize: [Salário de dev freelance 2026](https://artigos.agilize.com.br/salario-dev-freelance-2026/) (R$ 50 a R$ 260/h)
- Monitor do Mercado: [Quanto um programador freelancer cobra por hora em 2026](https://monitordomercado.com.br/noticias/399275-quanto-um-programador-freelancer-cobra-por-hora-no-brasil-em-2026-e-o-que-define-o-nivel-junior-pleno-e-senior/)
- JobRise: [Freelance developer Brasil 2026 — preços](https://jobrise.io/pt/blog/freelance-developer-brasil-2026-precos/)
- Clockify: [Média de valores por hora 2026](https://clockify.me/pt/average-hourly-rates)
- Workana: [Vaga full stack React/Node](https://www.workana.com/job/desenvolvedor-full-stack-jreact-node-pleno-brasil)

### Plataformas comparadas
- Nuvemshop: [Planos e o que incluem](https://atendimento.nuvemshop.com.br/planos-da-nuvemshop/quais-sao-os-planos-da-nuvemshop-e-o-que-incluem) e [Blog — planos](https://www.nuvemshop.com.br/blog/planos-nuvemshop/)
- Shopify: [Planos e preços (oficial)](https://shopify.com/pt/precos), [Sellfy — preços Shopify 2026](https://sellfy.com/pt/blog/precos-do-shopify/), [Base — guia Shopify](https://base.com/pt-BR/blog/shopify-guia-completo/)
- Sizebay: [Site oficial](https://www.sizebay.com), [Nuvemshop — o que é Sizebay](https://www.nuvemshop.com.br/blog/sizebay/), [Central Nuvemshop — provador virtual](https://atendimento.nuvemshop.com.br/recursos-extras/o-que-e-provador-virtual-e-como-integrar-na-minha-loja), [Capterra — Sizebay](https://www.capterra.com/p/218571/Sizebay/), [Startupi — provador cresce 40% na Europa](https://startupi.com.br/provador-virtual-cresce-mais-de-40-na-europa-com-tecnologia-made-in-brazil/)
- Shopify Blog: [Provadores virtuais](https://www.shopify.com/br/blog/provadores-virtuais) (faixa de US$ 129 a 549/mês)
- Zakeke: [Capterra — preços](https://www.capterra.com/p/162400/Zakeke/pricing/), [Shopify App Store](https://apps.shopify.com/zakeke-interactive-product-designer), [Fibbl — análise de preços](https://fibbl.com/zakeke-pricing/)
- RD Station: [Preços do CRM](https://www.rdstation.com/precos-crm/), [Encontre seu plano](https://www.rdstation.com/planos/crm/encontre-seu-plano-ideal/)
- Configuradores 3D (referências de escopo): [Fiverr — configurador Three.js/Next.js](https://fiverr.com/giacomoruetta/develop-a-custom-3d-product-configurator-with-threejs), [Contra — 3D web configurator](https://contra.com/s/UB7qvbsW-custom-3-d-web-configurator-development), [Upwork — real-time 3D configurator](https://www.upwork.com/services/product/development-it-a-real-time-3d-product-configurator-for-web-1964071426747807695)

### Padrões e documentação técnica usados nas correções
- Banco Central do Brasil: [Manual de Padrões para Iniciação do Pix](https://www.bcb.gov.br/content/estabilidadefinanceira/pix/Regulamento_Pix/II_ManualdePadroesparaIniciacaodoPix.pdf) (estrutura do BR Code e exemplo usado nos testes) e [Instrução Normativa BCB nº 658/2025](https://www.normasbrasil.com.br/norma/instrucao-normativa-658-2025_483236.html) (versão 2.9.0 do manual)
- Supabase: [MFA com TOTP](https://supabase.com/docs/guides/auth/auth-mfa/totp) e [referência da API `auth.mfa`](https://supabase.com/docs/reference/javascript/auth-mfa-api) (TOTP gratuito e ativo por padrão; sem códigos de recuperação)
- Khronos glTF: [proposta do EXT_meshopt_compression (PR #1830)](https://github.com/KhronosGroup/glTF/pull/1830), que inclui morph targets, e [implementação no glTF Transform](https://cdn.jsdelivr.net/npm/@gltf-transform/extensions@4.3.0/src/ext-meshopt-compression/meshopt-compression.ts)
- Lei nº 13.709/2018: [Lei Geral de Proteção de Dados (LGPD)](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm)

### Infraestrutura
- [Supabase — Pricing](https://supabase.com/pricing)
- [Vercel — Pro plan](https://vercel.com/docs/plans/pro-plan)
- [Vercel Community — Supabase via Vercel](https://community.vercel.com/t/whats-cheaper-getting-supabase-separately-or-through-vercel/30365)

### Análise interna (código do projeto)
- `README.md`, `package.json`, `supabase/schema.sql`, `supabase/migrations/*.sql`
- `src/proxy.ts`, `src/instrumentation.ts`, `src/lib/*` (auth, data, quote, quote-document, pix, seo, antispam, notify, monitoring, password, mannequin)
- `src/app/(site)/**`, `src/app/admin/**`, `src/app/api/erros`, `src/components/site/**`, `src/components/admin/**`
- `scripts/build-mannequins.mjs`, `scripts/compress-mannequins.mjs`, `scripts/create-admin.mjs`
- `tests/*.test.ts`, `.github/workflows/ci.yml`
- Verificações de 23/11/2026: `tsc --noEmit` sem erros, `vitest run` com 20/20 testes, `next build` concluído e comparação byte a byte dos modelos 3D antes e depois da compressão (valores idênticos)

> **Notas metodológicas:** (1) os preços de terceiros foram coletados em novembro de 2026 e mudam com frequência; confirme nas páginas oficiais. (2) As conversões usam R$ 5,50/US$ como premissa. (3) As horas por módulo são estimativas do analista com base no tamanho e na complexidade do código, não um registro de horas trabalhadas. (4) Este relatório é uma avaliação técnica e comercial, não um laudo contábil ou financeiro.

---

## 11. Versão 3.0 — Transformação em SaaS (Catálogo Uniformes)

O projeto deixou de ser o site de **uma** confecção e virou uma **plataforma multiempresa**. A 63 Uniformes passou a ser a primeira empresa (`63uniformes`), com todos os dados preservados.

### 11.1 Arquitetura de endereços

| Endereço | Público | Função |
|---|---|---|
| `dominio.com.br` | Prospects | Landing page com recursos, planos (lidos do banco), dúvidas e **cadastro self-service** (14 dias de teste) |
| `app.dominio.com.br` | Equipe de cada empresa | Painel de gestão (catálogo, orçamentos, PIX, site, usuários, plano) |
| `dev.dominio.com.br` | Equipe da plataforma | **Painel dev**: empresas, planos, acessos e receita |
| `<empresa>.dominio.com.br` | Clientes de cada empresa | Site da empresa (subdomínio escolhido no cadastro e alterável no painel) |

### 11.2 O que foi construído

| Módulo | Detalhes |
|---|---|
| **Banco multiempresa** | Tabelas `plans` e `companies`, `company_id` em todas as tabelas, configurações por empresa, slugs únicos por empresa, limite de produtos por plano (gatilho no banco), conteúdo inicial automático (`setup_company`) |
| **Isolamento (RLS)** | Cada empresa só lê/altera os próprios dados; visitantes só veem empresas no ar; papel, empresa e acesso dev só mudam pelo servidor; uploads só na pasta da empresa |
| **Migração sem perda** | `20261124_multiempresa.sql` converte o banco de empresa única na primeira empresa — **já aplicada no Supabase do projeto** |
| **Roteamento por host** | Proxy reescreve cada subdomínio para a área certa; rotas internas bloqueadas nos outros hosts; `admin.*` antigo redireciona para `app.*` |
| **Site por empresa** | Marca, logo, imagem de destaque, analytics e JSON-LD de cada empresa; site fora do ar se a assinatura estiver suspensa/cancelada ou o teste vencer; provador 3D e PIX conforme o plano |
| **Painel da empresa** | Página "Configurações e plano" com subdomínio, logo, e-mail de avisos, IDs de marketing, PIX e consumo do plano; usuários limitados pelo plano; logo da empresa nos PDF/Word |
| **Painel dev** | Visão geral (receita mensal das ativas, testes vencendo, empresas por plano), CRUD de empresas e planos, gestão de acessos (vínculo, papel, acesso dev, bloqueio, exclusão) |
| **Landing + cadastro** | Página de vendas e cadastro com verificação do subdomínio em tempo real, anti-spam, aceite de termos e criação de empresa + administrador |
| **Galeria de fotos por categorias** | Página `/galeria` no site (filtro, foto ampliada, orçamento pelo WhatsApp), gestão no painel e limites por plano aplicados pelo banco: Essencial 3 categorias/30 fotos, Profissional 10/200, Empresarial ilimitado (migração `20261125_galeria.sql`) |
| **Qualidade** | 25 testes unitários + **`npm run test:sql`**, que roda o banco real em memória (PGlite): instalação nova, migração de banco antigo sem perda de dados e 58 verificações (isolamento entre empresas, limites, storage e contador) — tudo no CI |

### 11.3 Valor da versão SaaS

| Módulo novo | Horas | Base (R$ 150/h) |
|---|---|---|
| Banco multiempresa, RLS, migração e validação automatizada | 50 | 7.500 |
| Roteamento por host e subdomínios | 20 | 3.000 |
| Site por empresa (refatoração da camada de dados e páginas) | 30 | 4.500 |
| Painel da empresa por tenant (plano, limites, marca, logo nos documentos) | 30 | 4.500 |
| Painel dev (empresas, planos, acessos, receita) | 50 | 7.500 |
| Landing page e cadastro self-service | 40 | 6.000 |
| Testes, documentação e ajustes | 20 | 3.000 |
| **Total da etapa SaaS** | **≈ 240 h** | **R$ 36.000** (faixa R$ 24 a 48 mil) |

| Ótica | Versão 2.0 | **Versão 3.0 (SaaS)** |
|---|---|---|
| Horas totais estimadas | ≈ 1.105 h | **≈ 1.345 h** |
| Custo de reconstrução | R$ 110,5 a 221 mil | **R$ 134,5 a 269 mil** (médio R$ 201,75 mil) |
| Valor justo do software | R$ 95 a 125 mil (ref. R$ 110 mil) | **R$ 125 a 165 mil (ref. R$ 145 mil)** |

O salto vem de o software deixar de atender **um** cliente e passar a ser um **produto vendável para muitas confecções**, com operação (cadastro, planos, limites, suspensão) já automatizada. Os mesmos ajustes da seção 4 foram aplicados (porte, prudência e diferencial do provador).

> **Sem receita, o valor de um SaaS é o do software.** O valor de negócio só aparece com clientes pagantes. Simulação com os preços padrão (Essencial R$ 79, Profissional R$ 149, Empresarial R$ 299):
>
> | Clientes | Mix (E/P/Em) | Receita mensal | Receita anual |
> |---|---|---|---|
> | 20 | 8 / 10 / 2 | R$ 2.720 | R$ 32.640 |
> | 50 | 20 / 25 / 5 | R$ 6.800 | R$ 81.600 |
> | 150 | 60 / 75 / 15 | R$ 20.400 | R$ 244.800 |
>
> Custos variáveis são baixos (Supabase/Vercel nos planos Pro atendem dezenas de empresas por cerca de US$ 45 a 100/mês), então a maior parte dessa receita vira margem.

### 11.4 Pontos positivos da versão SaaS
1. **Produto pronto para vender**: cadastro, teste grátis, planos e limites funcionam sem intervenção manual.
2. **Segurança verificada por teste**, não só por revisão: o isolamento entre empresas roda a cada commit.
3. **Migração sem perda**: a 63 Uniformes continuou funcionando, agora como primeira cliente.
4. **Nicho bem definido** (confecções que vendem por grade), com recursos que plataformas genéricas não têm nativamente.
5. **Custo marginal quase zero** por empresa nova.

### 11.5 Riscos e limitações da versão SaaS

| # | Ponto | Recomendação |
|---|---|---|
| 1 | **Cobrança das assinaturas é manual** (o dev muda o status no painel) | Integrar assinatura recorrente (Mercado Pago, Asaas, Stripe) com webhook que ativa/suspende a empresa |
| 2 | **Sem domínio próprio por empresa** (só subdomínio) | Suporte a domínio personalizado (Vercel Domains API + verificação de DNS) |
| 3 | Fluxos com login real (painel da empresa, painel dev, cadastro completo) **não foram testados de ponta a ponta** no navegador | Teste manual guiado e testes E2E (Playwright) |
| 4 | **Precisa de `SUPABASE_SERVICE_ROLE_KEY`** no servidor | Já documentado; guardar só em variáveis de ambiente do servidor |
| 5 | Previews `*.vercel.app`: os links internos dos sites usam caminhos da raiz | Usar um domínio de staging com curinga (`*.staging.dominio`) |
| 6 | **Termos de uso da plataforma** ainda não existem (o cadastro pede aceite) | Redigir termos de uso e contrato de operador de dados (LGPD) |
| 7 | Exportação de dados ao cancelar é feita sob pedido | Botão de exportação completa (produtos + orçamentos) no painel |
| 8 | Alterações ainda não commitadas | Commitar e abrir PR |

---

## 10. Histórico de versões

| Versão | Data | Mudanças |
|---|---|---|
| 1.0 | 22/11/2026 | Análise inicial: inventário, valor por módulo (≈ 900 h), comparações, 16 problemas apontados. Valor de referência: **R$ 85.000** |
| 1.1 | 22/11/2026 | Correção dos itens de prioridade alta (LGPD, antispam, alertas, analytics, JSON‑LD, dependências). Estimativa preliminar: ≈ R$ 90.000 |
| **2.0** | **23/11/2026** | Todos os 16 problemas tratados, mais 2FA, PIX, testes, CI, monitoramento e provador 3D por tipo e cor e comprimido. Recálculo completo (≈ 1.105 h), seção de riscos que permanecem e novas fontes técnicas. Valor de referência: **R$ 110.000** |
| **3.0** | **24/11/2026** | Transformação em SaaS multiempresa: landing + cadastro, painel da empresa em `app.*`, painel dev em `dev.*`, sites em `<empresa>.*`, planos com limites, RLS por empresa validado em banco real (PGlite) e migração sem perda. ≈ 1.345 h. Valor de referência: **R$ 145.000** |
