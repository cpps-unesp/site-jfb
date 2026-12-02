// Leitura das fontes para a Rede e o Panorama: cada fonte com seu tipo, cidade,
// ano (do volume do suporte em que foi achada) e os registros que ela cita,
// que a mediaram e que a guardam. Só importa tipos (ver dados.ts).
import type { ConfigAcervo } from './config';
import type { Indice } from './dados';

export interface FonteAnalise {
  idno: string;
  titulo: string;
  tipo: string;
  cidade: string;
  ano: number | null;
  citados: string[];
  mediadores: string[];
  acervos: string[];
}

const primeiroAno = (texto: string): number | null => {
  const m = texto.match(/\b(1[5-9]\d{2}|20\d{2})\b/);
  return m ? Number(m[1]) : null;
};

export function fontesDe(indice: Indice, cfg: Pick<ConfigAcervo, 'analise'>): FonteAnalise[] {
  const a = cfg.analise;
  const ligados = (ligacoes: { para: string; codigo: string }[], codigo: string) => [
    ...new Set(ligacoes.filter((l) => l.codigo === codigo && indice.porIdno.has(l.para)).map((l) => l.para)),
  ];
  return indice.dados.registros
    .filter((r) => r.tipo === a.tipoFonte)
    .map((r) => {
      let ano: number | null = null;
      for (const idno of ligados(r.ligacoes, a.suporte)) {
        for (const v of indice.porIdno.get(idno)?.campos[a.campoAnoSuporte] ?? []) {
          const achado = typeof v === 'string' ? primeiroAno(v) : null;
          if (achado && (ano === null || achado < ano)) ano = achado;
        }
      }
      const primeiro = (campo: string) => {
        const v = r.campos[campo]?.[0];
        return typeof v === 'string' ? v : '';
      };
      return {
        idno: r.idno,
        titulo: r.titulo,
        tipo: primeiro(a.campoTipo),
        cidade: primeiro(a.campoCidade),
        ano,
        citados: ligados(r.ligacoes, a.citado),
        mediadores: ligados(r.ligacoes, a.mediador),
        acervos: ligados(r.ligacoes, a.acervo),
      };
    });
}

export interface No {
  idno: string;
  papel: 'periodico' | 'mediador' | 'ambos';
  fontes: Set<string>;
  vizinhos: Map<string, number>;
}

export interface Aresta {
  mediador: string;
  periodico: string;
  fontes: string[];
}

// Rede de circulação: um mediador e um periódico se ligam quando a mesma fonte
// registra os dois; o peso é o número de fontes em comum.
export function montarRede(fontes: FonteAnalise[], pesoMinimo: number): { nos: No[]; arestas: Aresta[] } {
  const pares = new Map<string, Aresta>();
  for (const f of fontes) {
    for (const m of f.mediadores) {
      for (const p of f.citados) {
        if (m === p) continue;
        const chave = `${m}|${p}`;
        const aresta = pares.get(chave) ?? { mediador: m, periodico: p, fontes: [] };
        aresta.fontes.push(f.idno);
        pares.set(chave, aresta);
      }
    }
  }
  const arestas = [...pares.values()].filter((a) => a.fontes.length >= pesoMinimo);
  const nos = new Map<string, No>();
  const no = (idno: string, papel: 'periodico' | 'mediador') => {
    const atual = nos.get(idno);
    if (!atual) {
      const novo: No = { idno, papel, fontes: new Set(), vizinhos: new Map() };
      nos.set(idno, novo);
      return novo;
    }
    if (atual.papel !== papel) atual.papel = 'ambos';
    return atual;
  };
  for (const a of arestas) {
    const m = no(a.mediador, 'mediador');
    const p = no(a.periodico, 'periodico');
    a.fontes.forEach((f) => {
      m.fontes.add(f);
      p.fontes.add(f);
    });
    m.vizinhos.set(a.periodico, a.fontes.length);
    p.vizinhos.set(a.mediador, a.fontes.length);
  }
  return { nos: [...nos.values()], arestas };
}
