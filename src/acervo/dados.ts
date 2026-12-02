// Busca, filtros e formatação sobre a exportação do acervo. Tudo roda no
// navegador: o acervo público inteiro cabe em poucos megabytes.
// Os módulos locais vão com .ts, para os testes rodarem direto no Node.
import { criarBusca, procurar, type Achado, type Busca } from './busca.ts';
import type { ConfigAcervo, Faceta } from './config';
import type { Exportacao, Registro, Valor } from './formato';

export { semAcento } from './busca.ts';
export type { Achado } from './busca.ts';

// Endereço do registro dentro de /<idioma>/acervo/: jfb.fonte.404 -> fonte/404.
export function caminhoDe(idno: string, cfg: Pick<ConfigAcervo, 'prefixoIdno'>): string {
  const semPrefixo = idno.startsWith(cfg.prefixoIdno) ? idno.slice(cfg.prefixoIdno.length) : idno;
  return semPrefixo.split('.').map(encodeURIComponent).join('/');
}

export function idnoDe(caminho: string, cfg: Pick<ConfigAcervo, 'prefixoIdno'>): string {
  const partes = caminho.split('/').filter(Boolean).map(decodeURIComponent);
  return cfg.prefixoIdno + partes.join('.');
}

// Valores de "campo" ou de "campo.subcampo" (num campo composto), como texto.
export function valoresDe(registro: Registro, caminho: string): string[] {
  const [campo, sub] = caminho.split('.');
  const valores = registro.campos[campo] ?? [];
  return valores
    .map((v) => (typeof v === 'string' ? (sub ? '' : v) : sub ? (v[sub] ?? '') : Object.values(v).join(', ')))
    .filter((v) => v !== '');
}

export interface ValorFormatado {
  texto: string;
  link?: string;
}

// Um valor como aparece na ficha: endereço numa linha, link clicável, e os
// demais compostos como "Rótulo: valor; Rótulo: valor".
export function formatarValor(campo: string, valor: Valor, rotulos: Exportacao['campos']): ValorFormatado {
  if (typeof valor === 'string') return { texto: valor };
  if (campo === 'link' && valor.link_url) return { texto: valor.link_rotulo || valor.link_url, link: valor.link_url };
  if (campo === 'endereco') return { texto: Object.values(valor).join(', ') };
  return {
    texto: Object.entries(valor)
      .map(([sub, v]) => `${rotulos[sub]?.rotulo ?? sub}: ${v}`)
      .join('; '),
  };
}

export function decadasDe(registro: Registro, cfg: Pick<ConfigAcervo, 'datas'>): string[] {
  const decadas = new Set<string>();
  for (const caminho of cfg.datas) {
    for (const valor of valoresDe(registro, caminho)) {
      const ano = valor.match(/\b(1[5-9]\d{2}|20\d{2})\b/);
      if (ano) {
        const inicio = Math.floor(Number(ano[1]) / 10) * 10;
        decadas.add(`${inicio}–${inicio + 9}`);
      }
    }
  }
  return [...decadas];
}

// O que a configuração deixa aparecer para um tipo de registro (ver CONFIG.exibir).
export function camposVisiveis(cfg: Pick<ConfigAcervo, 'exibir'>, tipo: string): Set<string> {
  return new Set((cfg.exibir[tipo] ?? []).filter((i): i is string => typeof i === 'string'));
}

export function ligacoesVisiveis(cfg: Pick<ConfigAcervo, 'exibir'>, tipo: string): Set<string> {
  return new Set((cfg.exibir[tipo] ?? []).flatMap((i) => (typeof i === 'object' && 'ligacao' in i ? [i.ligacao] : [])));
}

// "campo" ou "campo.subcampo" visível neste tipo.
export function visivel(cfg: Pick<ConfigAcervo, 'exibir'>, tipo: string, caminho: string): boolean {
  return camposVisiveis(cfg, tipo).has(caminho.split('.')[0]);
}

export interface Indice {
  dados: Exportacao;
  porIdno: Map<string, Registro>;
  busca: Busca;
  facetas: Map<string, Map<string, string[]>>;
}

// Títulos dos registros ligados que a ficha mostra.
export function titulosLigados(r: Registro, porIdno: Map<string, Registro>, cfg: Pick<ConfigAcervo, 'exibir'>): string[] {
  const codigos = ligacoesVisiveis(cfg, r.tipo);
  return [
    ...new Set(
      r.ligacoes
        .filter((l) => codigos.has(l.codigo))
        .map((l) => porIdno.get(l.para)?.titulo)
        .filter((t): t is string => !!t),
    ),
  ];
}

export function indexar(dados: Exportacao, cfg: ConfigAcervo): Indice {
  const porIdno = new Map(dados.registros.map((r) => [r.idno, r]));
  const facetas = new Map<string, Map<string, string[]>>(cfg.facetas.map((f) => [f.id, new Map()]));
  for (const r of dados.registros) {
    for (const f of cfg.facetas) facetas.get(f.id)!.set(r.idno, valoresDaFaceta(r, f, porIdno, cfg));
  }
  const busca = criarBusca(
    dados.registros.map((r) => ({
      id: r.idno,
      titulo: r.titulo,
      campos: Object.keys(r.campos)
        .filter((c) => !cfg.ocultos.includes(c) && visivel(cfg, r.tipo, c))
        .flatMap((c) => valoresDe(r, c))
        .join(' · '),
      ligados: titulosLigados(r, porIdno, cfg).join(' · '),
    })),
  );
  return { dados, porIdno, busca, facetas };
}

function valoresDaFaceta(r: Registro, f: Faceta, porIdno: Map<string, Registro>, cfg: ConfigAcervo): string[] {
  // Filtros só com o que a ficha mostra: um campo escondido não vira filtro.
  const valores = new Set<string>();
  for (const caminho of f.campos ?? []) if (visivel(cfg, r.tipo, caminho)) valoresDe(r, caminho).forEach((v) => valores.add(v));
  if (f.ligacao && ligacoesVisiveis(cfg, r.tipo).has(f.ligacao)) {
    for (const l of r.ligacoes) {
      const alvo = porIdno.get(l.para);
      if (l.codigo === f.ligacao && alvo && (!f.alvo || alvo.tipo === f.alvo)) valores.add(alvo.titulo);
    }
  }
  if (f.decada) decadasDe(r, { datas: cfg.datas.filter((c) => visivel(cfg, r.tipo, c)) }).forEach((v) => valores.add(v));
  return [...valores];
}

export interface Pedido {
  termo: string;
  tipo: string | null;
  filtros: Record<string, string[]>;
}

export type Ordem = 'relevancia' | 'titulo' | 'tipo';

// Registros que casam com o texto digitado, com a pontuação; null sem texto.
// Calcule uma vez por busca e passe aos filtros e às contagens.
export function consultar(indice: Indice, termo: string): Map<string, Achado> | null {
  return termo.trim() ? procurar(indice.busca, termo) : null;
}

function passa(indice: Indice, r: Registro, pedido: Pedido, achados: Map<string, Achado> | null, ignorarFaceta?: string): boolean {
  if (pedido.tipo && r.tipo !== pedido.tipo) return false;
  if (achados && !achados.has(r.idno)) return false;
  for (const [faceta, escolhidos] of Object.entries(pedido.filtros)) {
    if (faceta === ignorarFaceta || !escolhidos.length) continue;
    const valores = indice.facetas.get(faceta)?.get(r.idno) ?? [];
    if (!escolhidos.some((v) => valores.includes(v))) return false;
  }
  return true;
}

export function buscar(
  indice: Indice,
  pedido: Pedido,
  achados: Map<string, Achado> | null,
  ordemTipos: string[],
  ordem: Ordem = 'relevancia',
): Registro[] {
  const posicao = (t: string) => {
    const i = ordemTipos.indexOf(t);
    return i < 0 ? ordemTipos.length : i;
  };
  const porTitulo = (a: Registro, b: Registro) => a.titulo.localeCompare(b.titulo, 'pt-BR');
  const comparar =
    ordem === 'relevancia' && achados
      ? (a: Registro, b: Registro) => (achados.get(b.idno)?.pontuacao ?? 0) - (achados.get(a.idno)?.pontuacao ?? 0) || porTitulo(a, b)
      : ordem === 'titulo'
        ? porTitulo
        : (a: Registro, b: Registro) => posicao(a.tipo) - posicao(b.tipo) || porTitulo(a, b);
  return indice.dados.registros.filter((r) => passa(indice, r, pedido, achados)).sort(comparar);
}

// Contagem por valor de uma faceta, sobre o que os OUTROS filtros deixam passar:
// marcar "Rio de Janeiro" não zera as outras cidades.
export function contarFaceta(indice: Indice, pedido: Pedido, achados: Map<string, Achado> | null, faceta: string): [string, number][] {
  const contagem = new Map<string, number>();
  for (const r of indice.dados.registros) {
    if (!passa(indice, r, pedido, achados, faceta)) continue;
    for (const v of indice.facetas.get(faceta)?.get(r.idno) ?? []) contagem.set(v, (contagem.get(v) ?? 0) + 1);
  }
  return [...contagem.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'));
}

export function contarTipos(indice: Indice, pedido: Pedido, achados: Map<string, Achado> | null): Map<string, number> {
  const contagem = new Map<string, number>();
  for (const r of indice.dados.registros) {
    if (passa(indice, r, { ...pedido, tipo: null }, achados)) contagem.set(r.tipo, (contagem.get(r.tipo) ?? 0) + 1);
  }
  return contagem;
}
