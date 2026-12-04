import { textos, type Idioma } from './i18n';
import type { ItemMenu } from './conteudo';

// Menu do topo da proposta "Uma história em capítulos": cinco portas, com o banco
// de dados logo depois da apresentação. Verbetes e exposições ficam dentro de
// Publicações; Créditos e Tabelas, dentro de Apresentação. Se a equipe criar um
// menu "topo" no EmDash, ele manda no topo (navegacaoDoMenu); o menu "principal"
// continua editável e vira o mapa do site no rodapé, com todas as páginas.
export type ItemNav = { rotulo: string; url: string; secao: string; grupo: string[]; externo?: boolean };

const GRUPOS: Record<string, string[]> = {
  apresentacao: ['creditos', 'tabelas-de-jornais-franceses'],
  'banco-de-dados': ['acervo'],
  publicacoes: ['verbetes', 'exposicoes'],
};

export function navegacao(lang: Idioma): ItemNav[] {
  const t = textos(lang);
  const itens: [string, string][] = [
    [t.apresentacao, 'apresentacao'],
    [t.bancoDeDados, 'banco-de-dados'],
    [t.pesquisadores, 'pesquisadores'],
    [t.noticias, 'noticias'],
    [t.publicacoes, 'publicacoes'],
  ];
  return itens.map(([rotulo, secao]) => ({ rotulo, url: `/${lang}/${secao}`, secao, grupo: GRUPOS[secao] ?? [] }));
}

// O menu "topo" do EmDash no mesmo formato: a seção é o caminho depois do idioma
// (/pt/noticias -> noticias), e os grupos são os mesmos do menu padrão.
export function navegacaoDoMenu(itens: ItemMenu[]): ItemNav[] {
  return itens.map((item) => {
    const secao = item.externo ? '' : (item.url.match(/^\/[a-z]{2}\/([^/?#]+)\/?(?:[?#].*)?$/)?.[1] ?? '');
    return { rotulo: item.rotulo, url: item.url, secao, grupo: GRUPOS[secao] ?? [], externo: item.externo };
  });
}

// aria-current: "page" na própria página do item; "true" numa página que ele agrupa.
export function atual(item: ItemNav, secao: string, caminho: string): 'page' | 'true' | undefined {
  if (!secao || !item.secao) return undefined;
  if (secao === item.secao) return caminho.replace(/\/$/, '').endsWith(`/${item.secao}`) ? 'page' : 'true';
  return item.grupo.includes(secao) ? 'true' : undefined;
}

// As páginas de uma mesma porta (Apresentação, Créditos, Tabelas; Publicações,
// Verbetes, Exposições), para a navegação "nesta seção" das páginas internas.
// O banco de dados fica de fora: o acervo tem navegação própria.
export function secaoDe(slug: string): string[] | null {
  for (const [secao, grupo] of Object.entries(GRUPOS)) {
    if (secao === 'banco-de-dados') continue;
    if (secao === slug || grupo.includes(slug)) return [secao, ...grupo];
  }
  return null;
}

// Os capítulos da página inicial, na ordem da leitura. O id é a âncora (#projeto).
// O número de cada um sai de um contador do CSS: se um capítulo não aparece (os
// periódicos dependem do resumo do banco), os seguintes não pulam um número.
export type Capitulo = { id: string; titulo: string; curto: string };

export function capitulos(lang: Idioma): Capitulo[] {
  const t = textos(lang);
  const lista: [string, string][] = [
    ['projeto', t.capProjeto],
    ['periodicos', t.capPeriodicos],
    ['banco', t.capBanco],
    ['equipe', t.capEquipe],
    ['noticias', t.capNoticias],
    ['publicacoes', t.capPublicacoes],
  ];
  return lista.map(([id, titulo]) => ({ id, titulo, curto: t.capCurtos[id] ?? titulo }));
}
