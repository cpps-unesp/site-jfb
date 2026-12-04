import { textos, type Idioma } from './i18n.ts';

// Arquitetura do site: dois lados, o banco de dados (o que o projeto tem de único)
// e o projeto (apresentação, equipe, leituras, notícias). O cabeçalho, o menu do
// celular e o mapa do rodapé saem daqui.

export type LinkNav = { rotulo: string; url: string };
export type GrupoNav = { id: 'banco' | 'projeto'; rotulo: string; links: LinkNav[] };

export function navegacao(lang: Idioma): GrupoNav[] {
  const t = textos(lang);
  const u = (caminho: string) => `/${lang}/${caminho}`;
  return [
    {
      id: 'banco',
      rotulo: t.bancoDeDados,
      links: [
        { rotulo: t.consultar, url: u('acervo') },
        { rotulo: t.rede, url: u('acervo/rede') },
        { rotulo: t.panorama, url: u('acervo/panorama') },
        { rotulo: t.sobreBanco, url: u('banco-de-dados') },
      ],
    },
    {
      id: 'projeto',
      rotulo: t.projeto,
      links: [
        { rotulo: t.apresentacao, url: u('apresentacao') },
        { rotulo: t.pesquisadores, url: u('pesquisadores') },
        { rotulo: t.verbetes, url: u('verbetes') },
        { rotulo: t.exposicoes, url: u('exposicoes') },
        { rotulo: t.publicacoes, url: u('publicacoes') },
        { rotulo: t.noticias, url: u('noticias') },
      ],
    },
  ];
}

// O link ativo é o de endereço mais longo que contém a página: /pt/acervo/rede marca
// a Rede (e não a Consulta), /pt/acervo/fonte/435 marca a Consulta, uma notícia
// marca Notícias.
export function linkAtivo(caminho: string, urls: string[]): string | null {
  const limpo = caminho.replace(/\/+$/, '');
  let melhor: string | null = null;
  for (const url of urls) {
    if ((limpo === url || limpo.startsWith(`${url}/`)) && (!melhor || url.length > melhor.length)) melhor = url;
  }
  return melhor;
}

// Grupo da página, para o sobretítulo das páginas de texto e de lista.
export function grupoDe(caminho: string, grupos: GrupoNav[]): GrupoNav | null {
  const ativo = linkAtivo(caminho, grupos.flatMap((g) => g.links.map((l) => l.url)));
  return grupos.find((g) => g.links.some((l) => l.url === ativo)) ?? null;
}
