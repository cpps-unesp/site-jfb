# Deploy

O site roda inteiro na Cloudflare, como um **Worker**, com a mesma arquitetura do site do CPPS (ver `docs/deploy-e-redirects.md` no repositório `cpps-unesp/site-cpps`).

| Recurso | Nome | Binding | Para quê |
|---|---|---|---|
| Worker | `jfb-site` | — | Páginas, admin (`/_emdash/admin`) e MCP |
| Banco D1 | `jfb-site` (região ENAM) | `DB` | Conteúdo, usuários e traduções |
| Bucket R2 | `jfb-site-media` | `MEDIA` | Imagens e arquivos enviados pelo admin |
| KV (criado pelo adapter) | — | `SESSION` | Sessões do admin |
| Images (criado pelo adapter) | — | `IMAGES` | Redimensiona as imagens |
| Cron (a cada minuto) | — | — | Publicação agendada e manutenção do EmDash |
| Arquivos estáticos | — | `ASSETS` | CSS, fonte, logos e os PDFs de `public/arquivos/` |

## Antes de começar: conta da Cloudflare

Os limites do plano gratuito são por conta: 5 crons, 10 bancos D1, 10 ms de CPU por requisição. A conta do CPPS já tem o site do CPPS e o ambiente de teste dele, e há outros sites de grupos a caminho (TransfoPress, FoMerco). Decida em qual conta o JFB fica e se vale o Workers Paid (US$ 5/mês por conta).

## Primeira publicação

Num terminal com o repositório, logado na conta escolhida (`npx wrangler login`):

1. Crie o banco e copie o `database_id` para o `wrangler.jsonc`, com commit (não é segredo):
   ```bash
   npx wrangler d1 create jfb-site --location enam
   ```
2. Confira se `seed/seed.json` aponta para uma versão do repositório que já está no GitHub: as imagens do conteúdo migrado são baixadas de lá pelo jsDelivr. Para fixar num commit, troque `REF_PADRAO` em `seed/gerar-seed.py` pelo SHA, rode `python3 seed/gerar-seed.py` e faça commit dos dois.
3. Faça o build e publique **trancado**, com um endereço que o navegador recusa, para ninguém criar o administrador antes de você. Na primeira vez, o Wrangler cria o bucket e o KV.
   ```bash
   npm run build
   npx wrangler deploy --var EMDASH_SITE_URL:https://jfb-site.invalid
   ```
4. Abra uma página do endereço workers.dev e espere: o primeiro acesso aplica as migrações do banco.
5. Destranque com `npx wrangler deploy` (sem o `--var`) e conclua logo a configuração em `https://jfb-site.<subdomínio>.workers.dev/_emdash/admin`: título, **Sample content** (importa páginas, notícias, verbetes, pesquisadores, exposição, destaques, aparência e menu de `seed/seed.json`), conta e passkey. Use uma passkey **sincronizada** (gerenciador de senhas do Google ou da Apple), não uma presa a um aparelho.
6. Confira se nenhuma imagem ficou para trás: se um download falha, o EmDash grava o campo vazio sem avisar. Compare a Mídia do admin com o número de arquivos em `seed/midia/` e veja os destaques sem imagem (eles não aparecem no site):
   ```bash
   find seed/midia -type f | wc -l
   npx wrangler d1 execute jfb-site --remote --command "SELECT slug FROM ec_destaques WHERE imagem IS NULL OR imagem = ''"
   ```
7. Gere a chave de criptografia, guarde uma cópia num cofre de senhas e cadastre:
   ```bash
   npx emdash secrets generate
   npx wrangler secret put EMDASH_ENCRYPTION_KEY
   ```
8. Convide pelo menos mais um administrador (Usuários → Convidar). No plano gratuito o site não manda e-mail: copie o link do convite e envie à pessoa.

## Domínio jfb.franca.unesp.br

O domínio é da Unesp, e hoje aponta para o servidor Drupal dentro da unespNET (A 200.145.119.87). O esquema é o mesmo do `cpps.franca.unesp.br` e do TransfoPress (guia completo em `docs/dominio-unesp.md` do repositório `cpps-unesp/site-transfopress`):

1. **Na zona `cppsunesp.org` da Cloudflare** (nada muda no ar enquanto a TI não mexer no DNS):
   - registro `jfb-site`, cópia do registro principal de `proxy.cppsunesp.org` (em 03/12/2026, CNAME para `site-cpps.pages.dev`), com proxy ligado, mais os seis CAA de `proxy` (`issue` e `issuewild` para `letsencrypt.org`, `pki.goog; cansignhttpexchanges=yes` e `ssl.com`);
   - custom hostname para `novo-jfb.franca.unesp.br` (teste) e para `jfb.franca.unesp.br`, com validação HTTP;
   - rotas `novo-jfb.franca.unesp.br/*` e `jfb.franca.unesp.br/*` para o Worker `jfb-site`, criadas no painel em **Workers Routes da zona** `cppsunesp.org` (pela página do Worker o painel recusa). Elas **não** vão para o `wrangler.jsonc`: no wrangler 4, com `routes` no arquivo o deploy substitui todas as rotas do Worker e, sem `workers_dev` explícito, desliga o workers.dev, onde estão as passkeys do admin. Por isso o arquivo tem `"workers_dev": true` e nenhuma rota.
   - a zona precisa de uma Fallback Origin para os custom hostnames: `fallback.cppsunesp.org` (AAAA `100::`, com proxy), já criada.
2. **Na TI da Unesp Franca:** primeiro o CNAME de teste `novo-jfb.franca.unesp.br` → `jfb-site.cppsunesp.org`; depois de conferido, a troca do registro A de `jfb.franca.unesp.br` por CNAME para `jfb-site.cppsunesp.org`. Não é preciso TXT: com o CNAME no lugar, o certificado sai por HTTP em alguns minutos.
3. **Depois da troca definitiva:** no admin, Settings → General → **Change domain** → `jfb.franca.unesp.br` (com rota, a verificação automática falha: use **Use … anyway**). Cada pessoa, ainda logada no workers.dev, usa **Continue on jfb.franca.unesp.br** e cria uma passkey no domínio. Quando todos entrarem pelo domínio: apague no painel a rota e o custom hostname de teste, e troque para `"workers_dev": false` no `wrangler.jsonc`.

Como as rotas ficam fora do `wrangler.jsonc`, o deploy continua só com **Workers Scripts: Edit** na conta. Criar registros, custom hostnames e rotas pela API pede, na zona `cppsunesp.org`, **DNS: Edit**, **SSL and Certificates: Edit** e **Workers Routes: Edit**; nenhum token da ipprivm01 tem as duas últimas (03/12/2026).

Os caminhos do site antigo (`/apresentacao`, `/noticias/<nome>`, `/node/<número>`, `/publicacoes/verbetes`) já são redirecionados no site novo, pela lista em `src/lib/redirecionamentos.json`.

## Prévias e o banco fechado

Os endereços de prévia (`<versão>-jfb-site...workers.dev` e os apelidos de `wrangler versions upload --preview-alias`) estão desligados no `wrangler.jsonc` (`"preview_urls": false`): cada versão guarda os seus arquivos, e as anteriores a 16/12/2026 entregariam o banco a qualquer um (ver "Quem vê o banco" em `docs/acervo.md`). Para voltar a ter prévias, ponha antes o Cloudflare Access na frente delas (painel do Worker → Settings → Domains & Routes → Preview URLs) e só depois troque para `true`.

## Deploys seguintes (Workers Builds)

No painel: Workers & Pages → `jfb-site` → Settings → Builds → conectar `cpps-unesp/site-jfb`:

- **Build command:** `npm run build`
- **Deploy command:** `npx wrangler deploy`
- **Production branch:** `main`
- **Builds de outras branches: desligados.** Um preview usaria o mesmo banco da produção.
- Enquanto o site estiver só no workers.dev, defina a variável de build `EMDASH_SITE_URL` com esse endereço, para as imagens serem otimizadas.

Deploys não mexem no conteúdo. Mudar `seed/seed.json` não altera um banco que já existe: um campo ou coleção nova no site no ar é criado pelo admin (Content types) ou pelo MCP, e levado também para o `seed/gerar-seed.py`, como no guia [Evolving a Deployed Site](https://docs.emdashcms.com/deployment/schema-evolution/).

## Atualizar o EmDash

Numa branch, rode `npx upgrade-emdash@latest` e leia o `.emdash/UPGRADE.md` que ele gera. As migrações do banco rodam sozinhas no primeiro acesso e só andam para frente: antes, anote o ponto de restauração (`npx wrangler d1 time-travel info jfb-site`).
