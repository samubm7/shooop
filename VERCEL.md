# Deploy do SpiderShop na Vercel

O projeto está preparado para rodar como aplicação serverless na Vercel.

## O que foi adaptado

- `api/index.js` — entry point serverless que exporta o app Express.
- `vercel.json` — configuração de builds e rotas (SPA + API).
- `server/db.js` — detecta `VERCEL` e roda o SQLite em memória (sem escrever em disco).
- `server/server.js` — exporta o app sem chamar `listen()` quando em serverless.

## Como publicar

### Opção 1: Pelo site da Vercel (mais fácil)

1. Crie uma conta em https://vercel.com e faça login.
2. Envie este projeto para um repositório no GitHub (ou GitLab/Bitbucket).
3. No painel da Vercel, clique em **Add New... > Project**.
4. Importe o repositório. A Verceldetecta o `vercel.json` automaticamente.
5. Em **Environment Variables**, configure:
   - `SPIDERSHOP_SECRET` = um segredo forte e aleatório (ex.: gerado com `openssl rand -hex 32`).
   - `NODE_ENV` = `production`.
6. Clique em **Deploy**.
7. Acesse a URL fornecida pela Vercel (ex.: `spidershop.vercel.app`).

### Opção 2: Pelo CLI da Vercel

```bash
# Instale o CLI (uma vez)
npm i -g vercel

# Na pasta do projeto
vercel login
vercel --prod
```

Durante o deploy, defina as variáveis de ambiente quando perguntado ou no painel.

## IMPORTANTE: sobre os dados

A Vercel usa **sistema de arquivos temporário**. Por isso, neste deploy:

- O banco SQLite roda **em memória** e é recriado a cada cold start.
- Usuários, lojas, produtos e pedidos **não persistem** entre requisições em instâncias diferentes.
- Isso é suficiente para demonstrar o site, mas **não é adequado para produção real**.

### Para produção real

Troque o SQLite por um banco gerenciado, por exemplo:

- **Supabase** (Postgres gratuito) — recomendado.
- **PlanetScale** (MySQL).
- **MongoDB Atlas**.

Depois, adapte `server/db.js` para usar o banco escolhido (com `DATABASE_URL` nas variáveis de ambiente). As rotas em `server/server.js` continuam as mesmas.

## Segurança em produção

- Defina `SPIDERSHOP_SECRET` com um valor forte e **nunca** commite o `.secret-key`.
- Com `NODE_ENV=production`, os cookies de sessão usam `secure: true` (HTTPS).
- O `helmet` já aplica headers de proteção.
- Rate limits protegem login e chat IA.
- A chave PIX é cifrada com AES-256-GCM antes de ser salva.

## Estrutura

```
api/index.js      -> handler Vercel
vercel.json       -> builds/routes/env
server/server.js  -> rotas Express
server/db.js      -> SQLite (memória na Vercel)
server/security.js-> HMAC + AES-256-GCM
public/           -> HTML/CSS/JS (site)
```
