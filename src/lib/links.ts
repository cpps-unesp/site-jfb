import type { PortableTextBlock } from 'emdash';
import { listarItens } from './conteudo';
import { ehIdioma, type Idioma } from './i18n';
import { ehLista, type Lista } from './rota';

// Links internos do texto do CMS que levam a uma página que não existe: notícias
// do Transfopress que ficaram fora da curadoria, a página de livro do Drupal
// (/pt/livro/...). O texto fica, só sem o link, para ninguém cair num 404. A
// correção de verdade é no CMS; isto segura a página enquanto ela não vem.

type Marca = { _key?: string; _type?: string; href?: string };
type Filho = { marks?: string[] };
type Bloco = PortableTextBlock & { markDefs?: Marca[]; children?: Filho[] };

// /pt/noticias/<slug> -> a coleção e o slug; /pt/livro/<x> -> rota que não existe.
type Destino = { tipo: 'item'; lang: string; lista: Lista; slug: string } | { tipo: 'inexistente' } | null;

function destinoDe(href: string | undefined): Destino {
  const m = href?.match(/^\/([a-z]{2})\/([^/?#]+)\/([^/?#]+)\/?(?:[?#].*)?$/);
  if (!m || !ehIdioma(m[1])) return null;
  const [, lang, segmento, slug] = m;
  if (segmento === 'acervo') return null;
  if (ehLista(segmento)) {
    let s = slug;
    try {
      s = decodeURIComponent(slug);
    } catch {
      // slug malformado: compara como veio
    }
    return { tipo: 'item', lang, lista: segmento, slug: s };
  }
  // O site só tem /<idioma>/<lista>/<slug> e /<idioma>/acervo/...: o resto não existe.
  return { tipo: 'inexistente' };
}

// Os blocos sem os links que não levam a lugar nenhum. Consulta só as coleções
// que o texto cita, uma vez cada; "conhecidas" traz as que a página já listou
// (chave "pt/noticias": os slugs). As chaves dos links valem dentro do bloco.
export async function semLinksQuebrados(
  blocos: PortableTextBlock[],
  conhecidas: Record<string, Set<string>> = {},
): Promise<PortableTextBlock[]> {
  const porBloco = (blocos as Bloco[]).map((b) =>
    (Array.isArray(b.markDefs) ? b.markDefs : [])
      .filter((d) => d._type === 'link' && d._key)
      .map((d) => ({ chave: d._key as string, destino: destinoDe(d.href) }))
      .filter((d) => d.destino !== null),
  );
  if (!porBloco.some((l) => l.length)) return blocos;

  const precisa = new Map<string, { lang: string; lista: Lista }>();
  for (const { destino } of porBloco.flat()) if (destino?.tipo === 'item') precisa.set(`${destino.lang}/${destino.lista}`, destino);
  const existentes = new Map<string, Set<string> | null>(Object.entries(conhecidas));
  await Promise.all(
    [...precisa].filter(([chave]) => !existentes.has(chave)).map(async ([chave, { lang, lista }]) => {
      try {
        existentes.set(chave, new Set((await listarItens(lista, lang as Idioma)).map((i) => i.slug)));
      } catch (erro) {
        // Sem a lista não dá para saber: os links ficam como estão.
        console.error(`links: a lista ${chave} não carregou`, erro);
        existentes.set(chave, null);
      }
    }),
  );
  const quebrado = (destino: Destino): boolean => {
    if (!destino) return false;
    if (destino.tipo === 'inexistente') return true;
    const slugs = existentes.get(`${destino.lang}/${destino.lista}`);
    return !!slugs && !slugs.has(destino.slug);
  };

  return (blocos as Bloco[]).map((b, i) => {
    const tirar = new Set(porBloco[i].filter((l) => quebrado(l.destino)).map((l) => l.chave));
    if (!tirar.size) return b;
    return {
      ...b,
      markDefs: (b.markDefs ?? []).filter((d) => !(d._key && tirar.has(d._key))),
      children: (b.children ?? []).map((c) => (c.marks ? { ...c, marks: c.marks.filter((k) => !tirar.has(k)) } : c)),
    } as PortableTextBlock;
  });
}
