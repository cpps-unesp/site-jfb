import { getMenu } from 'emdash';
import { textos, type Idioma } from './i18n';
import { ehExterno, urlSegura, type ItemMenu } from './conteudo';

// Navegação em grupos, para quem chega: o projeto, o banco de dados, as publicações,
// as notícias e as exposições. Cada página do site pertence a uma seção, e cada seção
// tem uma cor (os campos de cor do site.css: data-cor="verde", "anil"...), a mesma na
// porta de entrada da página inicial, no cabeçalho da página e no menu.

export type Cor = 'zarcao' | 'anil' | 'ameixa' | 'ocre' | 'verde' | 'tinta';

export type Grupo = {
  id: string;
  rotulo: string;
  // Grupo sem itens é um link direto (Notícias, Exposições).
  url: string;
  itens: ItemMenu[];
  externo: boolean;
};

// Seção de cada caminho (o que vem depois de /<idioma>/): define a cor, o grupo ativo
// no menu e a trilha. O que não está aqui fica sem seção.
const SECOES: Record<string, { grupo: string; cor: Cor }> = {
  apresentacao: { grupo: 'projeto', cor: 'zarcao' },
  creditos: { grupo: 'projeto', cor: 'zarcao' },
  pesquisadores: { grupo: 'projeto', cor: 'ocre' },
  'banco-de-dados': { grupo: 'banco', cor: 'anil' },
  acervo: { grupo: 'banco', cor: 'anil' },
  publicacoes: { grupo: 'publicacoes', cor: 'ameixa' },
  verbetes: { grupo: 'publicacoes', cor: 'ameixa' },
  'tabelas-de-jornais-franceses': { grupo: 'publicacoes', cor: 'ameixa' },
  noticias: { grupo: 'noticias', cor: 'tinta' },
  exposicoes: { grupo: 'exposicoes', cor: 'verde' },
};

export function secaoDe(caminho: string): { grupo: string; cor: Cor } | null {
  return SECOES[caminho] ?? null;
}

export function gruposPadrao(lang: Idioma): Grupo[] {
  const t = textos(lang);
  const u = (caminho: string) => `/${lang}/${caminho}`;
  const item = (rotulo: string, caminho: string): ItemMenu => ({ rotulo, url: u(caminho), externo: false });
  return [
    {
      id: 'projeto',
      rotulo: t.oProjeto,
      url: u('apresentacao'),
      externo: false,
      itens: [item(t.apresentacao, 'apresentacao'), item(t.equipe, 'pesquisadores'), item(t.creditos, 'creditos')],
    },
    {
      id: 'banco',
      rotulo: t.bancoDeDados,
      url: u('banco-de-dados'),
      externo: false,
      itens: [
        item(t.sobreOBanco, 'banco-de-dados'),
        item(t.consultarAcervo, 'acervo'),
        item(t.redeDeCirculacao, 'acervo/rede'),
        item(t.panoramaDoBanco, 'acervo/panorama'),
      ],
    },
    {
      id: 'publicacoes',
      rotulo: t.publicacoes,
      url: u('publicacoes'),
      externo: false,
      itens: [item(t.publicacoes, 'publicacoes'), item(t.verbetes, 'verbetes'), item(t.tabelas, 'tabelas-de-jornais-franceses')],
    },
    { id: 'noticias', rotulo: t.noticias, url: u('noticias'), externo: false, itens: [] },
    { id: 'exposicoes', rotulo: t.exposicoes, url: u('exposicoes'), externo: false, itens: [] },
  ];
}

// O menu "principal" do EmDash manda quando tem grupos (itens com filhos): assim a
// equipe pode reorganizar a navegação pelo admin. Enquanto ele for uma lista simples,
// valem os grupos acima, que levam às mesmas páginas.
export async function getNavegacao(lang: Idioma): Promise<Grupo[]> {
  try {
    const menu = await getMenu('principal', { locale: lang });
    if (menu && menu.items.some((i) => i.children.length > 0)) {
      return menu.items.flatMap((i, n) => {
        const url = urlSegura(i.url);
        const itens = i.children
          .map((f) => ({ rotulo: f.label, url: urlSegura(f.url), externo: ehExterno(urlSegura(f.url)) }))
          .filter((f) => f.url);
        if (!url && !itens.length) return [];
        return [{ id: `menu-${n}`, rotulo: i.label, url: url || itens[0].url, externo: ehExterno(url), itens }];
      });
    }
  } catch {
    // Sem o menu no banco: ficam os grupos padrão.
  }
  return gruposPadrao(lang);
}

// Itens da mesma seção, para o "Nesta seção" das páginas internas.
export function irmaos(grupos: Grupo[], url: string): Grupo | null {
  const limpo = (u: string) => u.replace(/\/$/, '');
  return grupos.find((g) => g.itens.length > 1 && g.itens.some((i) => limpo(i.url) === limpo(url))) ?? null;
}
