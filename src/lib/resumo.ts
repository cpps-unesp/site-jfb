// Números do banco para a página inicial (public/static/acervo/resumo.json, gerado
// por acervo/preparar.py) e as contas que a página faz com eles. O arquivo é lido
// no navegador: se falhar, os blocos que dependem dele ficam escondidos.
import { CONFIG } from '../acervo/config.ts';

export interface ImagemResumo {
  arquivo: string;
  miniatura: string;
  largura: number;
  altura: number;
}

export interface Periodico {
  idno: string;
  titulo: string;
  papel: string;
  fontes: number;
  imagem: ImagemResumo | null;
  datas?: string;
  cidade?: string;
  pais?: string;
}

export interface Contagem {
  valor: string;
  total: number;
}

export interface Resumo {
  registros: number;
  relacoes: number;
  com_imagem: number;
  por_tipo: Record<string, { total: number; rotulo: string }>;
  mais_citados: Periodico[];
  periodicos_com_imagem: Periodico[];
  periodicos: {
    total: number;
    citados: number;
    por_papel: Record<string, number>;
    por_pais: Contagem[];
    por_cidade: (Contagem & { pais: string })[];
  };
  fontes_no_tempo: {
    por_decada: { decada: number; total: number; por_tipo: Record<string, number> }[];
    sem_ano: number;
    primeiro_ano: number | null;
    ultimo_ano: number | null;
  };
  tipos_de_fonte: Contagem[];
  cidades_das_fontes: Contagem[];
  livrarias: { idno: string; titulo: string; fontes: number }[];
  acervos: { idno: string; titulo: string; nome: string; fontes: number }[];
}

// Um arquivo de outra versão do preparar.py pode vir sem os campos novos.
export function ehResumo(v: unknown): v is Resumo {
  const r = v as Resumo;
  return (
    !!r &&
    typeof r.registros === 'number' &&
    Array.isArray(r.periodicos_com_imagem) &&
    !!r.periodicos &&
    !!r.fontes_no_tempo &&
    Array.isArray(r.fontes_no_tempo.por_decada) &&
    Array.isArray(r.tipos_de_fonte)
  );
}

// As fontes no gráfico da capa vêm em quatro grupos, os mesmos recortes da Rede
// (CONFIG.analise.recortes): a imprensa francesa feita no Brasil, o comércio
// (propaganda e catálogos de livraria), os catálogos de biblioteca e o resto.
export const CATEGORIAS = ['imprensa', 'comercio', 'biblioteca', 'outros'] as const;
export type Categoria = (typeof CATEGORIAS)[number];

const TIPOS_DA_CATEGORIA: Record<Exclude<Categoria, 'outros'>, string[]> = {
  imprensa: CONFIG.analise.recortes.find((r) => r.id === 'imprensa')?.tipos ?? [],
  comercio: CONFIG.analise.recortes.find((r) => r.id === 'comercio')?.tipos ?? [],
  biblioteca: CONFIG.analise.recortes.find((r) => r.id === 'biblioteca')?.tipos ?? [],
};

export function tiposDa(c: Categoria): string[] {
  return c === 'outros' ? [] : TIPOS_DA_CATEGORIA[c];
}

export function categoriaDe(tipoFonte: string): Categoria {
  for (const c of ['imprensa', 'comercio', 'biblioteca'] as const) if (TIPOS_DA_CATEGORIA[c].includes(tipoFonte)) return c;
  return 'outros';
}

// Fontes de cada grupo, com ou sem ano: o número que a consulta filtrada pelo grupo
// (?tipo=fonte&papel=...) mostra. "Outros" é o resto, inclusive as fontes sem tipo.
export function totaisDaLegenda(r: Resumo): Record<Categoria, number> {
  const totais: Record<Categoria, number> = { imprensa: 0, comercio: 0, biblioteca: 0, outros: 0 };
  for (const c of r.tipos_de_fonte) {
    const cat = categoriaDe(c.valor);
    if (cat !== 'outros') totais[cat] += c.total;
  }
  const todas = r.por_tipo.fonte?.total ?? 0;
  totais.outros = Math.max(0, todas - totais.imprensa - totais.comercio - totais.biblioteca);
  return totais;
}

export interface ColunaTempo {
  decada: number;
  total: number;
  porCategoria: Record<Categoria, number>;
}

// Uma coluna por década, da primeira à última, com as décadas vazias no meio
// (o vazio também é informação).
export function colunasDoTempo(r: Resumo): ColunaTempo[] {
  const lista = r.fontes_no_tempo.por_decada;
  if (!lista.length) return [];
  const porDecada = new Map(lista.map((d) => [d.decada, d]));
  const colunas: ColunaTempo[] = [];
  for (let d = lista[0].decada; d <= lista[lista.length - 1].decada; d += 10) {
    const porCategoria: Record<Categoria, number> = { imprensa: 0, comercio: 0, biblioteca: 0, outros: 0 };
    for (const [tipo, n] of Object.entries(porDecada.get(d)?.por_tipo ?? {})) porCategoria[categoriaDe(tipo)] += n;
    colunas.push({ decada: d, total: porDecada.get(d)?.total ?? 0, porCategoria });
  }
  return colunas;
}

export function pico(colunas: ColunaTempo[]): ColunaTempo | null {
  return colunas.reduce<ColunaTempo | null>((m, c) => (!m || c.total > m.total ? c : m), null);
}

// Endereço da ficha: jfb.entidade.2317 -> /pt/acervo/entidade/2317.
export function fichaDe(lang: string, idno: string): string {
  const semPrefixo = idno.startsWith(CONFIG.prefixoIdno) ? idno.slice(CONFIG.prefixoIdno.length) : idno;
  return `/${lang}/acervo/${semPrefixo.split('.').map(encodeURIComponent).join('/')}`;
}

// Consulta filtrada: [['tipo', 'fonte'], ['papel', 'Propaganda']] -> /pt/acervo?tipo=fonte&papel=Propaganda.
export function consultaDe(lang: string, filtros: [string, string][]): string {
  const p = new URLSearchParams();
  for (const [k, v] of filtros) p.append(k, v);
  return `/${lang}/acervo?${p.toString()}`;
}

export function imagemDe(arquivo: string): string {
  return `${CONFIG.imagens}${encodeURIComponent(arquivo)}`;
}

// Largura de uma barra em %, com um mínimo visível para valores pequenos.
export function proporcao(n: number, maximo: number, minimo = 1.5): number {
  if (maximo <= 0 || n <= 0) return 0;
  return Math.max(minimo, Math.round((n / maximo) * 1000) / 10);
}
