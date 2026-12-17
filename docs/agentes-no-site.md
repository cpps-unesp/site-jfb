# O que o site oferece a agentes de IA de visitantes

Além do MCP para quem edita ([mcp-e-skills.md](mcp-e-skills.md)), o site tem três coisas para assistentes de IA de quem o visita ou pesquisa nele. Nenhuma mostra informação nova: só repetem, em formato de máquina, o que já está nas páginas.

## `/llms.txt`

Índice em texto (https://jfb.franca.unesp.br/llms.txt), no formato [llmstxt.org](https://llmstxt.org): o que é o site, as seções, os itens publicados e como buscar. É montado a cada acesso a partir do conteúdo publicado no EmDash (cache de 1 hora), por `src/pages/llms.txt.ts`. O EmDash não gera esse arquivo sozinho. O `<head>` de cada página aponta para ele (`<link rel="alternate" type="text/plain">`).

## Busca para agentes no navegador (WebMCP)

O layout base inclui o componente `WebMcpSearch` do EmDash. Em navegadores com WebMCP, ele registra a ferramenta `search_site`, só de leitura, que agentes rodando no navegador do visitante usam em vez de raspar as páginas. A ferramenta chama a busca pública do EmDash (`/_emdash/api/search`, só itens publicados) apenas quando o agente a usa: não acrescenta consulta ao banco nem peso às páginas. Em navegadores sem WebMCP, não faz nada. O WebMCP ainda é experimental e pode mudar.

Aqui a busca cobre páginas, notícias, verbetes, pesquisadores e exposições e responde no idioma da página aberta. O banco de dados (`/acervo`) não entra: ele não está no EmDash e, por enquanto, só administradores o veem.

## Regras para robôs

O `public/robots.txt` é estático (servido sem acionar o Worker) e libera tudo menos `/_emdash/`. Por ser estático, ele **prevalece** sobre o robots.txt do EmDash, então a opção **Configurações → SEO → Disallow AI training** do admin não tem efeito aqui: qualquer regra sobre treino de IA tem de ir neste arquivo, por PR. O robots.txt é um pedido, não um bloqueio.

## O que não está ligado (e por quê)

- **AI Search** (plugin `@emdash-cms/plugin-ai-search`): busca com IA da Cloudflare, com índice próprio. Exige um recurso novo na conta (namespace AI Search ou token com permissões AI Search Edit e Run) e a chave `EMDASH_ENCRYPTION_KEY`. Fica para quando alguém decidir que a busca do site precisa disso.
- **Markdown for Agents** da Cloudflare (entrega as páginas em Markdown a quem pede `Accept: text/markdown`): só nos planos Pro em diante ou em SSL for SaaS, e a documentação não garante que valha para respostas geradas por Worker. Verificar antes de contar com isso.
