import { textos, type Idioma } from './i18n';

// Menu do topo da proposta "Uma história em capítulos": cinco portas, com o banco
// de dados logo depois da apresentação. Verbetes e exposições ficam dentro de
// Publicações, e Créditos no rodapé. O menu "principal" do EmDash continua
// editável e vira o mapa do site no rodapé, com todas as páginas.
export type ItemNav = { rotulo: string; url: string; secao: string; grupo: string[] };

export function navegacao(lang: Idioma): ItemNav[] {
  const t = textos(lang);
  const itens: [string, string, string[]][] = [
    [t.apresentacao, 'apresentacao', ['creditos', 'tabelas-de-jornais-franceses']],
    [t.bancoDeDados, 'banco-de-dados', ['acervo']],
    [t.pesquisadores, 'pesquisadores', []],
    [t.noticias, 'noticias', []],
    [t.publicacoes, 'publicacoes', ['verbetes', 'exposicoes']],
  ];
  return itens.map(([rotulo, secao, grupo]) => ({ rotulo, url: `/${lang}/${secao}`, secao, grupo }));
}

// aria-current: "page" na própria página do item; "true" numa página que ele agrupa.
export function atual(item: ItemNav, secao: string, caminho: string): 'page' | 'true' | undefined {
  if (!secao) return undefined;
  if (secao === item.secao) return caminho.replace(/\/$/, '').endsWith(`/${item.secao}`) ? 'page' : 'true';
  return item.grupo.includes(secao) ? 'true' : undefined;
}

// Os capítulos da página inicial, na ordem da leitura. O id é a âncora (#projeto).
export type Capitulo = { id: string; titulo: string; curto: string };

export function capitulos(lang: Idioma): Capitulo[] {
  const t = textos(lang);
  const lista: [string, string][] = [
    ['projeto', t.capProjeto],
    ['registro', t.capRegistro],
    ['banco', t.capBanco],
    ['periodicos', t.capPeriodicos],
    ['equipe', t.capEquipe],
    ['noticias', t.capNoticias],
    ['publicacoes', t.capPublicacoes],
  ];
  return lista.map(([id, titulo]) => ({ id, titulo, curto: t.capCurtos[id] ?? titulo }));
}
