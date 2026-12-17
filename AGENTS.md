# AGENTS.md

Regras para assistentes de IA (Claude Code, Codex, Cursor, Copilot e outros) neste repositório. Visão geral e mapa dos arquivos: [README.md](README.md).

## O projeto

- Site do projeto Jornais Franceses no Brasil (JFB) em **Astro + EmDash** no Cloudflare Workers (Worker `jfb-site`, D1 `DB`, R2 `MEDIA`), em pt (principal), en e fr. Endereço: https://jfb.franca.unesp.br.
- Conteúdo editável fica no EmDash (D1), não em arquivos. Modelos e conteúdo inicial: `seed/gerar-seed.py` → `seed/seed.json` (edite o script e rode `python3 seed/gerar-seed.py`; nunca edite o JSON à mão).
- O banco de dados do acervo (`/acervo`, ver [docs/acervo.md](docs/acervo.md)) é separado do EmDash e, por enquanto, só administradores o veem: não exponha nada dele em páginas públicas, `/llms.txt`, sitemap ou busca.

## Comandos

- `npm install`, `npm run dev` (http://localhost:4321; admin em `/_emdash/admin`, com atalho sem passkey mostrado no terminal).
- `npm run ci`: valida o seed, checa os tipos e faz o build. É o que o CI roda em todo PR: rode antes de propor mudança.

## Regras do responsável pelo site

1. **O site novo só mostra o que o site antigo mostrava.** Qualquer informação acrescentada precisa de justificativa de relevância no PR.
2. **Todo PR passa por revisão de um agente independente**, que não escreveu o código, antes de ser apresentado para merge.
3. **Merge, deploy e publicação só com o sim escrito do responsável** (rafael). Agente não faz `wrangler deploy` nem publica conteúdo por conta própria.
4. Nenhum segredo (tokens, chaves, senhas) no repositório nem em mensagens. As credenciais do servidor antigo ficam fora daqui.

## EmDash: documentação, MCP e skills

- **Consulte a documentação atual antes de responder sobre o EmDash**: servidor MCP `emdash-docs` (no `.mcp.json`) ou https://docs.emdashcms.com/llms.txt. A memória do modelo costuma estar desatualizada.
- **Skills oficiais** (`emdash:building-emdash-site`, `emdash:emdash-cli`, `emdash:upgrading-emdash`...) vêm pelo `.claude/settings.json`.
- **MCP do site** (`jfb-site`) grava direto na produção: peça rascunho, confira antes de publicar, e mudanças de modelo de conteúdo vão também para o seed por PR. Guia: [docs/mcp-e-skills.md](docs/mcp-e-skills.md).
- O que o site oferece a agentes de visitantes (`/llms.txt`, busca WebMCP, robots.txt): [docs/agentes-no-site.md](docs/agentes-no-site.md). Página, coleção ou seção nova entra também em `src/pages/llms.txt.ts`, `src/pages/sitemap.xml.ts` e no `WebMcpSearch` de `src/layouts/Base.astro` (coleções e `routeMap`).
