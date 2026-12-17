# O que o site oferece a agentes de IA de visitantes

Além do MCP para quem edita ([mcp-e-skills.md](mcp-e-skills.md)), o site tem três coisas para assistentes de IA de quem o visita ou pesquisa nele. Nenhuma mostra informação nova: só repetem, em formato de máquina, o que já está nas páginas.

## `/llms.txt`

Índice em texto (https://jfb.franca.unesp.br/llms.txt), no formato [llmstxt.org](https://llmstxt.org): o que é o site, as seções, os itens publicados e como buscar. É montado pelo Worker a cada acesso, a partir do conteúdo publicado no EmDash, por `src/pages/llms.txt.ts` (navegadores e proxies podem guardar a resposta por 1 hora; para quem está logado no admin, a resposta é `private, no-store`, porque no modo de edição o EmDash devolve também títulos de rascunhos). O EmDash não gera esse arquivo sozinho. O `<head>` de cada página aponta para ele (`<link rel="alternate" type="text/plain">`).

## Busca para agentes no navegador (WebMCP)

O layout base inclui o componente `WebMcpSearch` do EmDash. Em navegadores com WebMCP, ele registra a ferramenta `search_site`, só de leitura, que agentes rodando no navegador do visitante usam em vez de raspar as páginas. A ferramenta chama a busca pública do EmDash (`/_emdash/api/search`, só itens publicados) apenas quando o agente a usa: a página ganha só um script pequeno (cerca de 2 KB) e nenhuma consulta ao banco. Em navegadores sem WebMCP, não faz nada. O WebMCP ainda é experimental e pode mudar.

Aqui a busca cobre páginas, notícias, verbetes, pesquisadores e exposições. Ela procura no português, o idioma principal, que tem todos os itens (o site mostra o português quando falta tradução), e leva ao endereço no idioma da página aberta. O banco de dados (`/acervo`) não entra: ele não está no EmDash e, por enquanto, só administradores o veem.

## Regras para robôs

O `public/robots.txt` é estático (servido sem acionar o Worker) e libera tudo menos `/_emdash/`, com exceção da busca pública (`Allow: /_emdash/api/search`), que o `/llms.txt` anuncia. Por ser estático, ele **prevalece** sobre o robots.txt do EmDash: os campos de Configurações → SEO do admin sobre robots.txt (o texto personalizado e, nas versões que a têm, a opção de não permitir treinamento de IA) não têm efeito aqui. Qualquer regra sobre treino de IA tem de ir neste arquivo, por PR. O robots.txt é um pedido, não um bloqueio.

## O que não está ligado (e por quê)

- **AI Search** (plugin `@emdash-cms/plugin-ai-search`): busca com IA da Cloudflare, com índice próprio. Exige ligar o AI Search na conta: binding `AI_SEARCH` no Worker (recomendado) ou ID da conta e token com AI Search Edit e Run; a chave `EMDASH_ENCRYPTION_KEY` só é necessária se o token for guardado pelo admin. Fica para quando alguém decidir que a busca do site precisa disso.
- **Markdown for Agents** da Cloudflare (entrega as páginas em Markdown a quem pede `Accept: text/markdown`): só nos planos Pro em diante ou em SSL for SaaS, e a documentação não garante que valha para respostas geradas por Worker. Verificar antes de contar com isso.
