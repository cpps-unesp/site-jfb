import { getEmDashCollection, getEmDashEntry, getMenu } from 'emdash';
import type { EditProxy, ImageValue, PortableTextBlock } from 'emdash';
import { IDIOMA_PADRAO, textos, type Idioma } from './i18n';

// Conteúdo editável no EmDash (/_emdash/admin). Os modelos estão em
// seed/seed.json (gerado por seed/gerar-seed.py). Cada função devolve objetos
// simples e já validados para os componentes; um campo vazio ou inválido vira o
// valor padrão, para o site nunca quebrar por causa do que foi digitado no admin.

type Dados = Record<string, unknown>;
type Entrada = { id: string; data: Dados; edit: EditProxy };

const str = (v: unknown, padrao = ''): string => (typeof v === 'string' ? v.trim() : padrao);
const num = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v)
    ? v
    : typeof v === 'string' && v.trim() && Number.isFinite(Number(v))
      ? Number(v)
      : null;
const blocos = (v: unknown): PortableTextBlock[] => (Array.isArray(v) ? (v as PortableTextBlock[]) : []);

function temImagem(valor: unknown): valor is ImageValue {
  return !!valor && typeof valor === 'object' && !!((valor as ImageValue).id || (valor as ImageValue).src);
}

function grupo(entrada: Entrada): string {
  return str(entrada.data.translationGroup) || str(entrada.data.id) || entrada.id;
}

// Só ganha anotação de edição o que está no idioma da página: um item mostrado
// em pt numa página en/fr (falta tradução) fica sem, para ninguém sobrescrever o
// português a partir dela.
function edicao(entrada: Entrada | null | undefined, lang: Idioma): EditProxy | undefined {
  return entrada && str(entrada.data.locale, lang) === lang ? entrada.edit : undefined;
}

// Links digitados no admin: só do próprio site, https ou mailto.
export function urlSegura(url: unknown): string {
  const u = str(url);
  return /^(\/(?!\/)|https:\/\/|mailto:|#)/i.test(u) ? u : '';
}

export function ehExterno(url: string): boolean {
  return /^https?:/i.test(url);
}

// Lista a coleção no idioma pedido; o que ainda não foi traduzido aparece em pt.
async function listar(colecao: string, lang: Idioma, orderBy: Record<string, 'asc' | 'desc'>, limite = 1000): Promise<Entrada[]> {
  const filtro = { locale: IDIOMA_PADRAO, orderBy, limit: limite };
  const padrao = await getEmDashCollection<string, Dados>(colecao, filtro as never);
  if (padrao.error) throw padrao.error;
  const base = padrao.entries as unknown as Entrada[];
  if (lang === IDIOMA_PADRAO) return base;

  const traduzidas = await getEmDashCollection<string, Dados>(colecao, { ...filtro, locale: lang } as never);
  if (traduzidas.error) throw traduzidas.error;
  const porGrupo = new Map((traduzidas.entries as unknown as Entrada[]).map((e) => [grupo(e), e]));
  return base.map((e) => porGrupo.get(grupo(e)) ?? e);
}

// getEmDashEntry já cai para pt quando falta a tradução.
async function buscar(colecao: string, slug: string, lang: Idioma): Promise<Entrada | null> {
  const { entry, error } = await getEmDashEntry<string, Dados>(colecao, slug, { locale: lang } as never);
  if (error) throw error;
  return (entry as unknown as Entrada | null) ?? null;
}

// ---------- Aparência ----------

export type Aparencia = {
  nome: string;
  chamada: string;
  email: string;
  endereco: string;
  edit?: EditProxy;
};

export async function getAparencia(lang: Idioma): Promise<Aparencia> {
  const t = textos(lang);
  const padrao: Aparencia = { nome: t.nomeCompleto, chamada: t.descricaoSite, email: '', endereco: '' };
  let e: Entrada | null = null;
  try {
    e = await buscar('aparencia', 'site', lang);
  } catch {
    // Coleção ainda não criada neste banco: fica o padrão.
  }
  if (!e) return padrao;
  const d = e.data;
  return {
    nome: str(d.title) || padrao.nome,
    chamada: str(d.chamada) || padrao.chamada,
    email: /^[^\s@<>"]+@[^\s@<>"]+$/.test(str(d.contato_email)) ? str(d.contato_email) : '',
    endereco: str(d.contato_endereco),
    edit: edicao(e, lang),
  };
}

// ---------- Menu ----------

export type ItemMenu = { rotulo: string; url: string; externo: boolean };

export function menuPadrao(lang: Idioma): ItemMenu[] {
  const t = textos(lang);
  const itens: [string, string][] = [
    [t.apresentacao, 'apresentacao'],
    [t.publicacoes, 'publicacoes'],
    [t.verbetes, 'verbetes'],
    [t.noticias, 'noticias'],
    [t.exposicoes, 'exposicoes'],
    [t.pesquisadores, 'pesquisadores'],
    [t.bancoDeDados, 'banco-de-dados'],
    [t.creditos, 'creditos'],
  ];
  return itens.map(([rotulo, caminho]) => ({ rotulo, url: `/${lang}/${caminho}`, externo: false }));
}

async function lerMenu(nome: string, lang: Idioma): Promise<ItemMenu[] | null> {
  try {
    const menu = await getMenu(nome, { locale: lang });
    if (menu && menu.items.length > 0) {
      const itens = menu.items
        .map((item) => {
          const url = urlSegura(item.url);
          return { rotulo: item.label, url, externo: ehExterno(url) };
        })
        .filter((item) => item.url);
      return itens.length ? itens : null;
    }
  } catch {
    // Sem o menu no banco: quem chamou usa o padrão.
  }
  return null;
}

export async function getMenuPrincipal(lang: Idioma): Promise<ItemMenu[]> {
  return (await lerMenu('principal', lang)) ?? menuPadrao(lang);
}

// O menu do topo, se a equipe criar um menu "topo" no EmDash; sem ele, o topo usa
// as cinco portas de src/lib/navegacao.ts e o menu "principal" vira o mapa do site.
export async function getMenuTopo(lang: Idioma): Promise<ItemMenu[] | null> {
  return lerMenu('topo', lang);
}

// ---------- Itens (páginas, notícias, verbetes, pesquisadores, exposições) ----------

export const COLECOES = ['paginas', 'noticias', 'verbetes', 'pesquisadores', 'exposicoes'] as const;
export type Colecao = (typeof COLECOES)[number];

export type Item = {
  slug: string;
  titulo: string;
  subtitulo: string;
  autor: string;
  data: string;
  resumo: string;
  imagem: ImageValue | null;
  conteudo: PortableTextBlock[];
  ordem: number;
  edit?: EditProxy;
};

function montar(e: Entrada, lang: Idioma): Item {
  const d = e.data;
  return {
    slug: str(d.slug) || e.id,
    titulo: str(d.title),
    subtitulo: str(d.subtitulo),
    autor: str(d.autor),
    data: str(d.data),
    resumo: str(d.resumo),
    imagem: temImagem(d.imagem) ? d.imagem : temImagem(d.foto) ? d.foto : null,
    conteudo: blocos(d.conteudo),
    ordem: num(d.ordem) ?? 0,
    edit: edicao(e, lang),
  };
}

const ORDEM: Record<Colecao, Record<string, 'asc' | 'desc'>> = {
  paginas: { title: 'asc' },
  noticias: { data: 'desc' },
  verbetes: { data: 'desc' },
  pesquisadores: { ordem: 'asc' },
  exposicoes: { data: 'desc' },
};

// limite: só os primeiros na ordem da coleção (as notícias mais recentes da página inicial).
export async function listarItens(colecao: Colecao, lang: Idioma, limite?: number): Promise<Item[]> {
  const itens = (await listar(colecao, lang, ORDEM[colecao], limite)).map((e) => montar(e, lang));
  // Pesquisadores: pela ordem e, no empate, pelo nome.
  if (colecao === 'pesquisadores') {
    itens.sort((a, b) => a.ordem - b.ordem || a.titulo.localeCompare(b.titulo, 'pt-BR'));
  }
  return itens;
}

export async function getItem(colecao: Colecao, slug: string, lang: Idioma): Promise<Item | null> {
  const e = await buscar(colecao, slug, lang);
  return e ? montar(e, lang) : null;
}

// ---------- Destaques da página inicial ----------

export type Destaque = { titulo: string; imagem: ImageValue; link: string; edit?: EditProxy };

export async function getDestaques(lang: Idioma): Promise<Destaque[]> {
  try {
    const itens = await listar('destaques', lang, { ordem: 'asc' });
    return itens.flatMap((e) =>
      temImagem(e.data.imagem)
        ? [{ titulo: str(e.data.title), imagem: e.data.imagem, link: urlSegura(e.data.link), edit: edicao(e, lang) }]
        : []
    );
  } catch {
    return [];
  }
}

// Primeiro parágrafo de texto, para resumos e meta description.
export function resumoDe(item: Item, max = 220): string {
  if (item.resumo) return item.resumo;
  for (const b of item.conteudo) {
    const filhos = (b as { children?: { text?: string }[] }).children;
    if (b._type !== 'block' || !Array.isArray(filhos)) continue;
    const texto = filhos.map((c) => c.text ?? '').join('').replace(/\s+/g, ' ').trim();
    if (texto.length > 20) return texto.length > max ? `${texto.slice(0, max).replace(/\s\S*$/, '')}…` : texto;
  }
  return '';
}

// ---------- Partes de um texto ----------

type Filho = { _type?: string; text?: string; marks?: string[] };
const filhosDe = (b: PortableTextBlock): Filho[] => {
  const filhos = (b as { children?: Filho[] }).children;
  return b._type === 'block' && Array.isArray(filhos) ? filhos : [];
};
const textoDe = (b: PortableTextBlock): string => filhosDe(b).map((c) => c.text ?? '').join('');

export type Secao = { titulo: string; blocos: PortableTextBlock[] };

// O texto dividido nos intertítulos (h2): a primeira parte vem sem título. A
// Apresentação traz, depois da abertura, as "Últimas Notícias" e as "Últimas
// Publicações" escritas à mão; a página inicial mostra cada parte no seu capítulo.
export function secoesDe(item: Item): Secao[] {
  const secoes: Secao[] = [{ titulo: '', blocos: [] }];
  for (const b of item.conteudo) {
    if (b._type === 'block' && (b as { style?: string }).style === 'h2') secoes.push({ titulo: textoDe(b).trim(), blocos: [] });
    else secoes[secoes.length - 1].blocos.push(b);
  }
  return secoes.filter((s) => s.titulo || s.blocos.length);
}

// A parte cujo intertítulo casa com o padrão (em qualquer idioma), sem os parágrafos vazios.
export function secaoChamada(item: Item | null, padrao: RegExp): Secao | null {
  const secao = item ? secoesDe(item).find((s) => padrao.test(s.titulo)) : undefined;
  if (!secao) return null;
  const blocos = secao.blocos.filter((b) => b._type !== 'block' || textoDe(b).trim().length > 0);
  return blocos.length ? { ...secao, blocos } : null;
}

export type Trecho = { texto: string; italico: boolean };

// A primeira frase do primeiro parágrafo, com o itálico (títulos de obra) preservado.
// Na Apresentação, ela é a frase que resume o projeto; o resto do parágrafo é aviso.
export function primeiraFrase(item: Item | null): Trecho[] {
  const bloco = item?.conteudo.find((b) => textoDe(b).trim().length > 20);
  if (!bloco) return [];
  const inteiro = textoDe(bloco);
  const fim = inteiro.search(/[.!?](?=\s+[A-ZÀ-ÖØ-Þ])/);
  const corte = fim < 0 ? inteiro.length : fim + 1;
  const trechos: Trecho[] = [];
  let pos = 0;
  for (const c of filhosDe(bloco)) {
    const texto = c.text ?? '';
    const parte = texto.slice(0, Math.max(0, corte - pos));
    if (parte) trechos.push({ texto: parte, italico: (c.marks ?? []).includes('em') });
    pos += texto.length;
    if (pos >= corte) break;
  }
  return trechos;
}

// Âncora de um intertítulo ("Últimas Notícias" -> "ultimas-noticias"), a mesma no
// sumário da página e no id do h2 (src/components/narrativa/Intertitulo.astro).
export function ancoraDe(texto: string): string {
  return (
    texto
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'secao'
  );
}

// Texto corrido de um bloco, para comparar a abertura com o primeiro parágrafo.
export function textoDoBloco(b: PortableTextBlock): string {
  return textoDe(b);
}

// A primeira imagem do texto (bloco de imagem ou galeria), para servir de capa a um
// item que não tem imagem própria, como a exposição, feita só de uma galeria.
// Mesma leitura do EmDash (resolveImageMedia): url, src ou a chave do arquivo.
export function primeiraImagem(item: Item): { src: string; largura?: number; altura?: number } | null {
  const ler = (img: unknown) => {
    const r = (img && typeof img === 'object' ? img : {}) as Record<string, unknown>;
    const asset = (r.asset && typeof r.asset === 'object' ? r.asset : {}) as Record<string, unknown>;
    const meta = (asset.meta && typeof asset.meta === 'object' ? asset.meta : {}) as Record<string, unknown>;
    const chave = str(meta.storageKey);
    const src = urlSegura(str(asset.url) || str(asset.src) || (chave ? `/_emdash/api/media/file/${chave}` : ''));
    if (!src) return null;
    const largura = num(r.width) ?? num(asset.width) ?? undefined;
    const altura = num(r.height) ?? num(asset.height) ?? undefined;
    return { src, largura, altura };
  };
  for (const b of item.conteudo) {
    const bloco = b as { _type?: string; images?: unknown[] };
    const achada = bloco._type === 'image' ? ler(bloco) : bloco._type === 'gallery' && Array.isArray(bloco.images) ? ler(bloco.images[0]) : null;
    if (achada) return achada;
  }
  return null;
}
