# Apoio de IA: MCP e skills

Este guia explica como usar um assistente de IA (Claude, Codex, Cursor, Copilot e outros) para trabalhar com o site do JFB: o que dá para fazer, o que configurar uma vez e como pedir no dia a dia. Segue o padrão dos sites dos grupos, cuja referência é o guia do site do CPPS ([cpps-unesp/site-cpps](https://github.com/cpps-unesp/site-cpps), `docs/mcp-e-skills.md`). O que o site oferece a agentes de quem o visita (llms.txt, busca no navegador, regras para robôs) está em [agentes-no-site.md](agentes-no-site.md).

## O que isso possibilita

| Peça | Para quem | O que permite | Precisa de login? |
|---|---|---|---|
| **MCP da documentação** (`emdash-docs`) | Quem mexe no código ou tem dúvida sobre o EmDash | O assistente pesquisa a documentação atual do EmDash antes de responder | Não |
| **MCP do site** (`jfb-site`) | Quem edita conteúdo | O assistente lê e edita o conteúdo do site no ar (itens, mídia, menus, taxonomias, revisões e, para administradores, o modelo de conteúdo) | Sim, com a passkey do admin |
| **Skills de agente** (`emdash:*`) | Quem mexe no código | Instruções oficiais do EmDash: modelo de conteúdo e seed, consultas, Portable Text, CLI, plugins, atualização de versão | Não |

Exemplos: "cria um rascunho de notícia com este texto e esta imagem", "lista os itens que ainda não têm tradução", "troca a imagem de destaque deste item", "como faço uma consulta paginada no EmDash?".

O assistente faz o que a pessoa faria no admin, com o mesmo papel dela, e não substitui a conferência humana (ver [Cuidados](#cuidados)).

## O que fazer uma vez

| Onde | MCP da documentação | MCP do site | Skills |
|---|---|---|---|
| **Claude Code**, dentro da pasta do repositório | Já vem no `.mcp.json` | Já vem no `.mcp.json` | Já vêm no `.claude/settings.json` |
| **Claude (claude.ai, app de desktop ou celular)** | Conector personalizado | Conector personalizado | Não se aplica |
| **Codex, Cursor, VS Code e outros** | Configurar no cliente | Configurar no cliente, se aceitar MCP por HTTP com OAuth | `npx skills add emdash-cms/skills` |

**Claude Code.** Abra a pasta do repositório (`claude`), aceite os servidores do `.mcp.json` e o marketplace `emdash-cms/skills`, rode `/mcp`, escolha `jfb-site` e entre com a passkey no navegador, aprovando só as permissões necessárias (a tela vem com todas marcadas). Confira com `/mcp` e `/plugin`.

**Claude no navegador ou no app** (quem só edita conteúdo). Em Configurações → Conectores → Adicionar conector personalizado: `EmDash docs` com `https://docs.emdashcms.com/mcp` (uma vez, vale para todos os sites) e `Site do JFB` com `https://jfb.franca.unesp.br/_emdash/api/mcp`. Ao conectar, o Claude abre o admin para a passkey. Em planos de organização, pode ser preciso que um dono adicione o conector.

**Outros assistentes.** Codex: `codex mcp add emdash-docs --url https://docs.emdashcms.com/mcp` e `codex plugin add emdash@emdash`. VS Code: `.vscode/mcp.json` com `"servers": { "emdash-docs": { "type": "http", "url": "https://docs.emdashcms.com/mcp" } }`. Qualquer um com skills: `npx skills add emdash-cms/skills` (não faça commit do `.agents/` nem do `skills-lock.json` gerados).

Sessões do Claude Code na nuvem podem não alcançar o site por causa da política de rede do ambiente. Nelas, a documentação e as skills funcionam; para editar conteúdo use o Claude Code local ou o claude.ai com o conector.

## Endereços do MCP do site

| Ambiente | Endereço |
|---|---|
| Produção | `https://jfb.franca.unesp.br/_emdash/api/mcp` |
| Produção, endereço antigo (até ser desligado) | `https://jfb-site.cpps-franca.workers.dev/_emdash/api/mcp` |
| Local (`npm run dev`) | `http://localhost:4321/_emdash/api/mcp` |

O login vale para o endereço em que foi feito: se o domínio mudar, troque o endereço no `.mcp.json` e nos conectores e entre de novo.

## Como usar no dia a dia

- Peça em português, como pediria a uma pessoa, dizendo a coleção e o idioma quando importar (pt, en ou fr).
- Peça **rascunho** e confira no admin (`/_emdash/admin`) antes de publicar.
- Em lote, peça antes a lista do que vai mudar.
- Para dúvidas técnicas, peça a fonte ("consulta a documentação do EmDash e me mostra o link").

## Cuidados

- **O MCP do site grava direto no banco de produção**, como o admin. Cada pessoa age com o papel que tem (um Contributor continua só criando rascunhos).
- **Antes de edições em lote**, anote o ponto de restauração do banco: `npx wrangler d1 time-travel info jfb-site`.
- **Mudar o modelo de conteúdo** pelo MCP altera só aquele banco. Para valer nos outros ambientes, leve a mudança para o seed, por PR.
- **Não ponha segredo nem dado pessoal em perguntas à documentação:** elas vão para os servidores do EmDash.
- **Token de API** (cliente sem OAuth ou automação): só administrador cria, no admin, Configurações → API Tokens. Para conteúdo bastam `content:read`, `content:write`, `media:read`, `media:write` e `schema:read` (só leitura, para o agente conhecer os campos de cada coleção); nunca `admin`, `schema:write`, `settings:manage` nem `transfer:*`. Dê validade ao token (sem validade ele não expira), guarde-o num cofre de senhas e nunca num arquivo do repositório.
- **Para desligar o MCP do site:** `mcp: false` na integração `emdash()` do `astro.config.mjs`.

## Referência: o que vem no repositório

| Arquivo | O que faz |
|---|---|
| `.mcp.json` | Registra `emdash-docs` e `jfb-site` para o Claude Code |
| `.claude/settings.json` | Registra o marketplace `emdash-cms/skills` e ativa o plugin `emdash` |
| `AGENTS.md` (e `CLAUDE.md`, que o importa) | Regras deste repositório para qualquer assistente |
| `docs/mcp-e-skills.md` | Este guia |
| `docs/agentes-no-site.md` | O que o site oferece a agentes de visitantes |

As ferramentas do MCP do site e as skills estão descritas em [docs.emdashcms.com/reference/mcp-server](https://docs.emdashcms.com/reference/mcp-server/) e [docs.emdashcms.com/agent-skills](https://docs.emdashcms.com/agent-skills/). Para pegar skills novas no Claude Code: `/plugin marketplace update emdash`.
