import type { APIRoute } from 'astro';
import { textos } from '../lib/i18n';
import { listarItens } from '../lib/conteudo';
import { LISTAS, tituloLista } from '../lib/rota';

// Índice do site para assistentes de IA (formato https://llmstxt.org): o que é
// o site, onde está cada parte e como buscar. Só repete títulos e endereços que
// já estão nas páginas (regra do site: nada além do que o site antigo mostrava).
// O banco de dados (/acervo) fica de fora enquanto for restrito aos administradores.
// Em português, a língua principal; /en/ e /fr/ têm os mesmos endereços.
// Ver docs/agentes-no-site.md.

const limpo = (s: string) => s.replace(/[[\]]/g, '').replace(/\s+/g, ' ').trim();
const linha = (titulo: string, caminho: string, site: URL, nota = '') =>
  `- [${limpo(titulo)}](${new URL(caminho, site)})${nota ? `: ${limpo(nota)}` : ''}`;

export const GET: APIRoute = async ({ site, cookies, locals }) => {
  const base = site!;
  // No modo de edição o EmDash devolve também títulos de rascunhos: nada de cache compartilhado.
  const logado = Boolean(locals.user) || cookies.get('emdash-edit-mode')?.value === 'true';
  const t = textos('pt');
  const [paginas, ...listas] = await Promise.all([
    listarItens('paginas', 'pt'),
    ...LISTAS.map((lista) => listarItens(lista, 'pt')),
  ]);

  const partes = [
    `# ${t.nomeCompleto} (JFB)`,
    '',
    `> ${t.descricaoSite}`,
    '',
    'Site em português (/pt/), inglês (/en/) e francês (/fr/): troque o prefixo do idioma em qualquer endereço abaixo.',
    `- Busca no conteúdo publicado (JSON): ${new URL('/_emdash/api/search?q=TERMO&locale=pt', base)}`,
    `- Mapa completo do site: ${new URL('/sitemap.xml', base)}`,
    '',
    '## Páginas',
    linha('Início', '/pt/', base),
    ...paginas.map((p) => linha(p.titulo, `/pt/${encodeURIComponent(p.slug)}`, base)),
    ...LISTAS.flatMap((lista, i) => [
      '',
      `## ${tituloLista(lista, 'pt')}`,
      linha(tituloLista(lista, 'pt'), `/pt/${lista}`, base),
      ...listas[i].map((item) => linha(item.titulo, `/pt/${lista}/${encodeURIComponent(item.slug)}`, base, item.data.slice(0, 10))),
    ]),
    '',
  ];

  return new Response(partes.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': logado ? 'private, no-store' : 'public, max-age=3600' },
  });
};
