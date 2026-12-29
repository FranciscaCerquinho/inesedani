# Site de casamento · Inês & Dani

Site de uma página (HTML + CSS + JS simples), alojado na **Cloudflare Workers**, com as respostas guardadas numa base de dados **D1**.

```
public/          o que é publicado (index, obrigado, backoffice, css, js, img)
src/worker.js    recebe os formulários e serve o backoffice
wrangler.jsonc   configuração da Cloudflare
```

## Ver o site localmente

```bash
npm install
echo 'BACKOFFICE_PASSWORD=teste' > .dev.vars
npm run dev      # http://localhost:8787 (formulários e backoffice incluídos)
```

## Deploy (GitHub → Cloudflare)

1. Envia o código para o GitHub.
2. Cloudflare → **Workers & Pages → Create → Import a repository** e escolhe `inesedani`. O nome do Worker tem de ser `inesedani`.
3. Sem comando de build; o comando de deploy é `npx wrangler deploy`.
4. Depois do primeiro deploy: Worker → **Settings → Variables and Secrets → Add**, tipo **Secret**, nome `BACKOFFICE_PASSWORD`.
5. A cada `git push` para `main` a Cloudflare faz deploy automático.

Domínio próprio: Worker → **Settings → Domains & Routes → Add → Custom domain**. Depois troca `osnisvaocasar.com` nas meta tags `og:` (`index.html` e `obrigado.html`).

## Respostas dos formulários

Em `https://O-TEU-SITE/backoffice/`, com a palavra-passe, vês as respostas, apagas as que quiseres e descarregas um `.xlsx`. Não há notificações por email.

## Placeholders a trocar

| O quê | Onde (procura o comentário `TROCAR` / o texto) |
|---|---|
| IBAN e MB WAY | `public/index.html`, `id="iban"` (o botão copia este texto sem espaços) e `class="gift__mbway"` |
| Data limite do RSVP | `public/index.html`, `[DATA LIMITE]` |
| Link Maps da igreja | `public/index.html`, secção "29 de maio" (`href` da Igreja Paroquial de Cambra) |
| Link Maps da Eira dos Aidos | `public/index.html`, secção "29 de maio" |
| Domínio na pré-visualização | `public/index.html`, meta tags `og:image` e `og:url` |
| Imagem de pré-visualização (já está) | `img/og-capa.jpg` (1200×630). O WhatsApp só a mostra se o `og:image` apontar para o domínio real |
| Fotos | em `public/img/fotos/` (versões leves em `.webp`); para trocar, substitui o ficheiro com o mesmo nome |

## Notas

- O site tem `noindex, nofollow` (meta tag e `public/_headers`) para não aparecer no Google.
