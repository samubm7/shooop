# Colocar o SpiderShop no GitHub

## 1. Instalar o Git (necessário)

 Este computador ainda não tem o Git instalado. Baixe em:

 https://git-scm.com/download/win

 Execute o instalador com as opções padrão. Depois reinicie o PowerShell.

## 2. Criar o repositório no GitHub

1. Acesse https://github.com e entre na sua conta.
2. Clique em **New repository** (ou o botao **+** > New repository).
3. Nome sugerido: `spidershop`.
4. Deixe como **Public** (ou Private, se preferir).
5. **Nao** marque "Add a README", ".gitignore" nem license — o projeto ja tem esses arquivos.
6. Clique em **Create repository**.

## 3. Enviar o projeto

### Opcao A: script automatico (facil)

1. Instale o Git (passo 1).
2. Dê um duplo clique em `publicar.bat`.
3. Digite seu usuario do GitHub e o nome do repositorio.
4. O script inicializa, faz commit e envia tudo.

### Opcao B: comandos manuais

Abra o PowerShell na pasta do projeto e execute:

```powershell
git init
git add .
git commit -m "SpiderShop - loja virtual com PIX seguro e suporte IA"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/spidershop.git
git push -u origin main
```

Substitua `SEU_USUARIO` pelo seu login do GitHub.

 Se o GitHub pedir autenticacao, use um **Personal Access Token** como senha:
 https://github.com/settings/tokens (marque a opcao `repo`).

## 4. Conectar ao Vercel

Depois de enviar ao GitHub:

1. Acesse https://vercel.com e entre com sua conta do GitHub.
2. Clique em **Add New... > Project**.
3. Importe o repositorio `spidershop`.
4. Configure as variaveis de ambiente:
   - `SPIDERSHOP_SECRET` = um segredo forte.
   - `NODE_ENV` = `production`.
5. Clique em **Deploy**.

O arquivo `vercel.json` ja esta configurado, entao a Vercel vai reconhecer o projeto automaticamente.

## Arquivos do projeto

```
public/        -> site (HTML, CSS, JS)
server/        -> backend Express + SQLite
api/index.js   -> handler Vercel
vercel.json    -> configuracao de deploy
publicar.bat   -> script para enviar ao GitHub
.gitignore     -> protege dados e segredos
```
