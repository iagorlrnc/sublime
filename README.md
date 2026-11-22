# Catálogo Uniformes — plataforma SaaS para confecções

Plataforma multiempresa em que cada confecção de uniformes tem **o próprio site** (catálogo, orçamento em PDF/Word com cobrança via PIX e provador virtual 3D) e **painel de gestão**, com um **painel dev** para controlar empresas, acessos e planos, e uma **landing page** de divulgação com cadastro self-service.

Feito com **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Three.js** e **Supabase** (Auth com 2FA, PostgreSQL com RLS e Storage).

---

## Endereços

| Endereço | O que é | Código |
|---|---|---|
| `dominio.com.br` | Landing page da plataforma e cadastro (`/cadastro`) | `src/app/page.tsx`, `src/app/cadastro` |
| `app.dominio.com.br` | Painel de cada empresa (catálogo, orçamentos, PIX, site, usuários) | `src/app/admin` |
| `dev.dominio.com.br` | Painel dev: empresas, planos e acessos (só superadmins) | `src/app/dev` |
| `<empresa>.dominio.com.br` | Site da empresa (o subdomínio é definido no cadastro e alterável no painel) | `src/app/s/[tenant]` |

O roteamento por host fica em [`src/proxy.ts`](src/proxy.ts) e [`src/lib/tenant.ts`](src/lib/tenant.ts). O endereço antigo `admin.*` redireciona para `app.*`.

## Funcionalidades

### Site de cada empresa
- Página inicial (hero com imagem própria ou banners, categorias, destaques, depoimentos, FAQ), catálogo com filtros e busca, página de produto com cores, tamanhos e tabela de medidas.
- **Carrinho de orçamento** por grade de tamanhos → PDF e Word no modelo da empresa (com o logo dela), WhatsApp e aviso por e-mail.
- **Provador virtual 3D** com recomendação de tamanho, na cor escolhida e com acabamento por tipo de peça (recurso do plano).
- **Galeria de fotos por categorias** (`/galeria`): filtro por categoria, foto ampliada com navegação por teclado e botão de orçamento. Só aparece no menu quando há fotos.
- LGPD (política de privacidade, aceite obrigatório, cookies de marketing só com consentimento), anti-spam, JSON-LD, sitemap e robots por site.
- Empresa suspensa, cancelada ou com teste vencido: o site sai do ar automaticamente.

### Painel da empresa (`app.*`)
- Dashboard, produtos (upload de fotos, tabela de medidas visual), categorias, tabelas de medidas, banners, depoimentos e FAQ.
- **Galeria de fotos**: categorias, envio de várias fotos de uma vez, legenda, ordem, visibilidade e troca de categoria, com o consumo do plano à vista.
- Orçamentos com funil de status, preços por item, PDF/Word, CSV e **cobrança PIX** (BR Code do Banco Central, sem gateway).
- **Configurações e plano**: subdomínio, logo, imagem de destaque, contatos, e-mail de avisos, GA4/Meta Pixel, PIX e consumo do plano.
- Usuários (até o limite do plano), papéis admin/editor, **2FA (TOTP)** e política de senha forte.

### Painel dev (`dev.*`)
- **Visão geral**: receita mensal das assinaturas ativas, testes em andamento e vencendo, empresas por plano.
- **Empresas**: criar (com administrador), editar nome/subdomínio/plano/status/fim do teste, anotações, equipe, uso e exclusão.
- **Planos**: preço, limites de produtos, usuários e **galeria (categorias e fotos)**, recursos (provador 3D, PIX, analytics, galeria), destaque e ativação.
- **Acessos**: todos os usuários, vínculo com empresa e papel, acesso dev, bloqueio e exclusão.

### Landing page e cadastro
- Recursos, como funciona, planos (lidos do banco), dúvidas e link para um site de exemplo.
- Cadastro self-service: empresa + subdomínio (verificado em tempo real) + administrador, com **14 dias de teste**.

### Isolamento entre empresas
Cada tabela tem `company_id` e as regras de acesso (RLS) garantem que uma empresa só lê e altera os próprios dados. Papéis, empresa e acesso dev nunca podem ser alterados pelo navegador — só pelo servidor com a chave `service_role`. O Storage aceita uploads apenas na pasta da empresa (`<company_id>/...`). Isso é testado em `npm run test:sql`.

---

## Como rodar localmente

### 1. Dependências
```bash
npm install
```

### 2. Banco (Supabase)
1. Crie um projeto em [supabase.com](https://supabase.com).
2. **Instalação nova:** no SQL Editor, rode [`supabase/schema.sql`](supabase/schema.sql) e, se quiser a empresa de demonstração "63 Uniformes", [`supabase/seed.sql`](supabase/seed.sql).
   **Banco que já usa o SaaS:** rode a [`20261125_galeria.sql`](supabase/migrations/20261125_galeria.sql) para ativar a galeria de fotos.
   **Banco da versão de empresa única:** rode as migrações de [`supabase/migrations`](supabase/migrations) em ordem de data. A `20261124_multiempresa.sql` transforma os dados existentes na primeira empresa (`63uniformes`) sem apagar nada.
3. Copie `.env.example` para `.env.local` e preencha as chaves (inclusive `SUPABASE_SERVICE_ROLE_KEY`, obrigatória no SaaS).
4. Em **Authentication > URL Configuration > Redirect URLs**, adicione `http://app.localhost:3000/auth/confirm` (e `https://app.dominio.com.br/auth/confirm` em produção).
5. Em **Authentication > Multi-Factor**, mantenha o TOTP ativo (padrão) para o 2FA.

### 3. Primeiro acesso ao painel dev
```bash
npm run create-superadmin
```

### 4. Servidor
```bash
npm run dev
```
- Landing: http://localhost:3000 · Cadastro: http://localhost:3000/cadastro
- Painel das empresas: http://app.localhost:3000
- Painel dev: http://dev.localhost:3000
- Site de exemplo: http://63uniformes.localhost:3000

> Chrome, Edge e Firefox resolvem `*.localhost` sozinhos. Sem Supabase configurado, a landing e o site `63uniformes` funcionam com dados de demonstração.

---

## Qualidade

```bash
npm run typecheck   # checagem de tipos
npm test            # testes unitários: PIX, orçamento, senha, anti-spam, SEO, provador e roteamento
npm run test:sql    # banco real em memória (PGlite): instalação, migrações sem perda de dados e RLS entre empresas
npm run build       # build de produção
```

O GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) roda os quatro a cada push e pull request.

- Depois de mudar políticas ou funções no `schema.sql`, rode `npm run build:migration` para atualizar a migração `20261124`.
- Depois de regerar os manequins (`node scripts/build-mannequins.mjs`), rode `npm run compress-mannequins`.

## Deploy (Vercel)

1. Adicione ao projeto o domínio raiz **e o curinga** `*.dominio.com.br` (DNS: registro `A`/`CNAME` do raiz e `*` apontando para a Vercel).
2. Variáveis de ambiente: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_ROOT_DOMAIN=dominio.com.br`, `NEXT_PUBLIC_PLATFORM_NAME` e as opcionais do `.env.example`.
3. Nos previews `*.vercel.app` (sem subdomínios), use os caminhos `/admin`, `/dev` e `/s/<empresa>`.
