# 63 Uniformes — Vitrine Online & Painel Administrativo

Site institucional e vitrine de produtos da **63 Uniformes** (`@63uniformespmw`, Palmas - TO), com painel administrativo completo acessível exclusivamente pelo subdomínio `admin.*`, desenvolvido com **Next.js (App Router)**, **TypeScript**, **Tailwind CSS v4** e **Supabase** (Auth, PostgreSQL com RLS e Storage).

---

## Funcionalidades

### Vitrine Pública (`seudominio.com.br`)
- **Página inicial**: hero editável (ou carrossel de banners dinâmicos), estatísticas, categorias (Camisetas Personalizadas, Uniformes Esportivos, Camisetas para Pesca e Uniformes Profissionais), produtos em destaque, técnicas de personalização, passo a passo do pedido, depoimentos e perguntas frequentes (FAQ).
- **Catálogo (`/produtos`)**: filtro por categoria, busca textual e ordenação (relevância, mais vistos, nome e preço).
- **Detalhes do produto (`/produtos/[slug]`)**:
  - Galeria de imagens com miniaturas;
  - Seleção de cores com visualização das amostras;
  - **Seletor interativo de tamanhos** que exibe na hora as medidas exatas (largura, altura, manga, etc.) do tamanho clicado;
  - **Tabela completa de medidas** com guia ilustrado de como medir a peça;
  - Especificações técnicas (tecido, pedido mínimo, prazo e técnicas de personalização);
  - Botão de orçamento direto pelo **WhatsApp** já preenchido com produto, cor, tamanho e quantidade;
  - Formulário de pedido de orçamento salvo automaticamente no Supabase.
- **Sobre (`/sobre`)** e **Contato (`/contato`)** com canais de atendimento e botão flutuante do WhatsApp.

### Painel Administrativo (`admin.seudominio.com.br`)
- **Roteamento exclusivo por subdomínio** (`src/proxy.ts`): acessos a `/admin` no domínio principal retornam `404`.
- **Autenticação completa** (Supabase Auth): login com e-mail e senha, recuperação de senha por e-mail, controle de acesso por papel (`admin`, `editor`, `none`) e Row Level Security (RLS) no banco.
- **Dashboard**: KPIs de produtos ativos, novos orçamentos, categorias, visualizações totais, funil de orçamentos, pedidos recentes e ranking de produtos mais vistos.
- **Produtos**: CRUD completo, busca/filtros, upload múltiplo de fotos (Supabase Storage) com reordenação e definição de capa, editor de cores, seletor de tamanhos, **editor visual da tabela de medidas**, duplicar produto e alternância rápida de ativo/destaque.
- **Tabelas de medidas**: modelos reutilizáveis (Camiseta Adulto, Esportivo, Pesca, Polo, Infantil) aplicáveis com 1 clique nos produtos.
- **Categorias**: CRUD completo com imagem de capa, ordenação e ativação.
- **Orçamentos (Leads)**: acompanhamento por status (`Novo`, `Em andamento`, `Orçamento enviado`, `Fechado`, `Perdido`), anotações internas, botão para responder direto no WhatsApp e **exportação para CSV (Excel)**.
- **Conteúdo do site**: gestão de Banners (carrossel), Depoimentos e Perguntas Frequentes (FAQ).
- **Configurações da loja** *(somente Admin)*: textos, WhatsApp, telefone, e-mail, Instagram, endereço, horário e números da home.
- **Usuários e permissões** *(somente Admin)* e **Meu perfil** (edição de nome e alteração de senha).

---

### Segurança, LGPD e marketing
- **Política de Privacidade** (`/privacidade`) e **aceite obrigatório** nos formulários de orçamento, validado também no servidor.
- **Anti-spam**: honeypot + limite de 5 envios por IP a cada 10 minutos + **Cloudflare Turnstile** (opcional).
- **Aviso por e-mail** à equipe a cada novo orçamento, com link direto para o painel (Resend, opcional).
- **Google Analytics 4 e Meta Pixel** carregados **somente após o aceite de cookies**, com evento de conversão `generate_lead` / `Lead` ao enviar orçamento.
- **Dados estruturados (JSON-LD)**: `ClothingStore` (SEO local) em todas as páginas e `Product` nas páginas de produto.

- **Verificação em duas etapas (2FA/TOTP)** em *Meu perfil* e senhas com no mínimo 10 caracteres (letras e números).
- **PIX no orçamento**: QR Code e “copia e cola” (padrão BR Code do Banco Central) do sinal ou do valor total, sem gateway e sem taxa; a condição de pagamento e a chave saem no PDF/Word.
- **Contador de visualizações protegido**: no máximo 1 visualização por visitante por produto por dia.
- **Monitoramento de erros**: erros do servidor e do navegador viram log estruturado e, opcionalmente, alerta em um webhook (Slack/Discord).
- **Provador 3D**: peça na cor escolhida pelo cliente e com acabamento do tipo de produto (gola e botões na polo, manga longa na pesca, faixas refletivas e bolso na profissional, recortes e punhos no esportivo). Modelos comprimidos com Meshopt (~3,4 MB → ~0,8 MB).

> Todos esses recursos opcionais ligam sozinhos ao preencher as variáveis correspondentes no `.env.local` (veja o `.env.example`).

## Como configurar e rodar localmente

### 1. Instalar dependências
```bash
npm install
```

### 2. Configurar o Supabase
1. Crie um projeto gratuito em [supabase.com](https://supabase.com).
2. No **SQL Editor**, execute o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) para criar as tabelas, triggers, políticas RLS e o bucket `media` no Storage.
3. *(Opcional, recomendado)* Execute [`supabase/seed.sql`](supabase/seed.sql) para popular categorias, modelos de tabela de medidas, produtos de exemplo, depoimentos, FAQ e configurações da 63 Uniformes.
4. Copie `.env.example` para `.env.local` e preencha as chaves em **Project Settings > API**:
```env
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-anon-key
SUPABASE_SERVICE_ROLE_KEY=sua-service-role-key
NEXT_PUBLIC_ROOT_DOMAIN=localhost:3000
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```
5. No Supabase, em **Authentication > URL Configuration**, adicione em *Redirect URLs*:
   - `http://admin.localhost:3000/auth/confirm`
   - `https://admin.seudominio.com.br/auth/confirm` (em produção)

> **Banco já existente?** Rode também as migrações em [`supabase/migrations`](supabase/migrations) (em ordem de data) no SQL Editor. A de `20261123` traz o contador de visualizações protegido, o número de orçamento único e os campos do PIX.

### 3. Criar o primeiro administrador
Com `SUPABASE_SERVICE_ROLE_KEY` definida no `.env.local`, rode:
```bash
npm run create-admin
```
*(Alternativa sem service role: crie o usuário em **Authentication > Users** no Supabase e rode no SQL Editor: `update public.profiles set role = 'admin' where email = 'seu@email.com';`.)*

### 4. Iniciar o servidor
```bash
npm run dev
```
- **Vitrine pública**: [http://localhost:3000](http://localhost:3000)
- **Painel administrativo**: [http://admin.localhost:3000](http://admin.localhost:3000)

> Navegadores modernos (Chrome, Edge, Firefox) resolvem `*.localhost` automaticamente para `127.0.0.1`, sem precisar editar o arquivo `hosts`.

> **Modo demonstração**: mesmo antes de preencher o `.env.local`, a vitrine pública funciona exibindo dados de exemplo da 63 Uniformes.

---

## Qualidade

```bash
npm run typecheck   # checagem de tipos
npm test            # testes unitários (Vitest): PIX, orçamento, senha, anti-spam, SEO e provador
npm run build       # build de produção
```

O GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) roda os três a cada push e pull request.

Depois de regerar os manequins (`node scripts/build-mannequins.mjs`), rode `npm run compress-mannequins` para comprimir os `.glb` e converter as texturas.

## Deploy em produção (Vercel / DNS)

1. Aponte o domínio raiz (`seudominio.com.br`) e o subdomínio (`admin.seudominio.com.br`) para o mesmo projeto na Vercel (ou servidor Node/Nginx).
2. Configure as variáveis de ambiente no provedor:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_ROOT_DOMAIN=seudominio.com.br`
   - `NEXT_PUBLIC_SITE_URL=https://seudominio.com.br`
3. O proxy (`src/proxy.ts`) detecta automaticamente qualquer host iniciado por `admin.` e direciona para o painel administrativo protegido por autenticação.
