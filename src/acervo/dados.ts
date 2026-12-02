// Busca, filtros e formatação sobre a exportação do acervo. Tudo roda no
// navegador: o acervo público inteiro cabe em poucos megabytes.
// Só importa tipos, para os testes rodarem direto no Node (acervo/dados.test.ts).
import type { ConfigAcervo, Faceta } from './config';
import type { Exportacao, Registro, Valor } from './formato';

export function semAcento(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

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

export interface Indice {
  dados: Exportacao;
  porIdno: Map<string, Registro>;
  texto: Map<string, string>;
  facetas: Map<string, Map<string, string[]>>;
}

export function indexar(dados: Exportacao, cfg: ConfigAcervo): Indice {
  const porIdno = new Map(dados.registros.map((r) => [r.idno, r]));
  const texto = new Map<string, string>();
  const facetas = new Map<string, Map<string, string[]>>(cfg.facetas.map((f) => [f.id, new Map()]));
  for (const r of dados.registros) {
    const partes = [r.titulo, ...Object.keys(r.campos).flatMap((c) => valoresDe(r, c))];
    for (const l of r.ligacoes) partes.push(porIdno.get(l.para)?.titulo ?? '');
    texto.set(r.idno, semAcento(partes.join(' ')));
    for (const f of cfg.facetas) facetas.get(f.id)!.set(r.idno, valoresDaFaceta(r, f, porIdno, cfg));
  }
  return { dados, porIdno, texto, facetas };
}

function valoresDaFaceta(r: Registro, f: Faceta, porIdno: Map<string, Registro>, cfg: ConfigAcervo): string[] {
  const valores = new Set<string>();
  for (const caminho of f.campos ?? []) valoresDe(r, caminho).forEach((v) => valores.add(v));
  if (f.ligacao) {
    for (const l of r.ligacoes) {
      const alvo = porIdno.get(l.para);
      if (l.codigo === f.ligacao && alvo) valores.add(alvo.titulo);
    }
  }
  if (f.decada) decadasDe(r, cfg).forEach((v) => valores.add(v));
  return [...valores];
}

export interface Pedido {
  termo: string;
  tipo: string | null;
  filtros: Record<string, string[]>;
}

function termosDe(pedido: Pedido): string[] {
  return semAcento(pedido.termo).split(/\s+/).filter(Boolean);
}

function passa(indice: Indice, r: Registro, pedido: Pedido, termos: string[], ignorarFaceta?: string): boolean {
  if (pedido.tipo && r.tipo !== pedido.tipo) return false;
  if (termos.length) {
    const texto = indice.texto.get(r.idno) ?? '';
    if (!termos.every((t) => texto.includes(t))) return false;
  }
  for (const [faceta, escolhidos] of Object.entries(pedido.filtros)) {
    if (faceta === ignorarFaceta || !escolhidos.length) continue;
    const valores = indice.facetas.get(faceta)?.get(r.idno) ?? [];
    if (!escolhidos.some((v) => valores.includes(v))) return false;
  }
  return true;
}

export function buscar(indice: Indice, pedido: Pedido, ordemTipos: string[]): Registro[] {
  const ordem = (t: string) => {
    const i = ordemTipos.indexOf(t);
    return i < 0 ? ordemTipos.length : i;
  };
  const termos = termosDe(pedido);
  return indice.dados.registros
    .filter((r) => passa(indice, r, pedido, termos))
    .sort((a, b) => ordem(a.tipo) - ordem(b.tipo) || a.titulo.localeCompare(b.titulo, 'pt-BR'));
}

// Contagem por valor de uma faceta, sobre o que os OUTROS filtros deixam passar:
// marcar "Rio de Janeiro" não zera as outras cidades.
export function contarFaceta(indice: Indice, pedido: Pedido, faceta: string): [string, number][] {
  const contagem = new Map<string, number>();
  const termos = termosDe(pedido);
  for (const r of indice.dados.registros) {
    if (!passa(indice, r, pedido, termos, faceta)) continue;
    for (const v of indice.facetas.get(faceta)?.get(r.idno) ?? []) contagem.set(v, (contagem.get(v) ?? 0) + 1);
  }
  return [...contagem.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'));
}

export function contarTipos(indice: Indice, pedido: Pedido): Map<string, number> {
  const contagem = new Map<string, number>();
  const termos = termosDe(pedido);
  for (const r of indice.dados.registros) {
    if (passa(indice, r, { ...pedido, tipo: null }, termos)) contagem.set(r.tipo, (contagem.get(r.tipo) ?? 0) + 1);
  }
  return contagem;
}
