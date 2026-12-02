// Busca de texto do acervo, com MiniSearch: relevância (o título pesa mais que os
// demais campos), tolerância a erro de digitação, busca pelo começo da palavra
// enquanto se digita, plural do português e "você quis dizer".
import MiniSearch, { type SearchResult } from 'minisearch';
import type { Registro } from './formato';

// Palavras que não ajudam a achar nada, em português e francês (os dois idiomas do acervo).
const VAZIAS = new Set(
  'a o as os e de da do das dos em no na nos nas um uma para por com ao aos à le la les l d du des et en un une au aux sur'.split(' '),
);

export function semAcento(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// Radical leve: tira o plural mais comum do português, para "jornais" achar
// "jornal" e "livrarias" achar "livraria". Vale igual no índice e na busca, então
// um corte imperfeito ("paris" vira "pari") não impede o encontro.
export function radical(termo: string): string {
  const t = termo;
  if (t.length <= 3) return t;
  if (/(oe|ae)s$/.test(t)) return `${t.slice(0, -3)}ao`; // edições -> edicao
  if (t.endsWith('ais')) return `${t.slice(0, -3)}al`; // jornais -> jornal
  if (t.endsWith('eis') && t.length > 4) return `${t.slice(0, -3)}el`; // papéis -> papel
  if (t.endsWith('ois')) return `${t.slice(0, -3)}ol`; // anzóis -> anzol
  if (t.endsWith('ns')) return `${t.slice(0, -2)}m`; // homens -> homem
  if (/(r|z)es$/.test(t)) return t.slice(0, -2); // editores -> editor
  if (t.endsWith('s') && !t.endsWith('ss')) return t.slice(0, -1); // revistas -> revista
  return t;
}

export function processar(termo: string): string | null {
  const t = semAcento(termo);
  if (t.length < 2 || VAZIAS.has(t)) return null;
  return radical(t);
}

const separar = (texto: string) => texto.split(/[\s\p{P}\p{S}]+/u).filter(Boolean);

export interface DocumentoBusca {
  id: string;
  titulo: string;
  campos: string;
  ligados: string;
}

export interface Busca {
  motor: MiniSearch<DocumentoBusca>;
  // Para cada termo processado, a forma mais comum no acervo ("garnier" -> "Garnier"),
  // para sugerir uma correção com a grafia de verdade.
  formas: Map<string, string>;
}

export function criarBusca(documentos: DocumentoBusca[]): Busca {
  const motor = new MiniSearch<DocumentoBusca>({
    fields: ['titulo', 'campos', 'ligados'],
    tokenize: separar,
    processTerm: processar,
    searchOptions: {
      boost: { titulo: 3, campos: 1, ligados: 0.5 },
      combineWith: 'AND',
      prefix: (termo) => termo.length >= 2,
      fuzzy: (termo) => (termo.length > 3 ? 0.2 : false),
      maxFuzzy: 2,
    },
  });
  motor.addAll(documentos);
  const contagem = new Map<string, Map<string, number>>();
  for (const d of documentos) {
    for (const palavra of separar(`${d.titulo} ${d.campos}`)) {
      const termo = processar(palavra);
      if (!termo) continue;
      const formas = contagem.get(termo) ?? new Map<string, number>();
      formas.set(palavra, (formas.get(palavra) ?? 0) + 1);
      contagem.set(termo, formas);
    }
  }
  const formas = new Map([...contagem].map(([t, f]) => [t, [...f].sort((a, b) => b[1] - a[1])[0][0]]));
  return { motor, formas };
}

export interface Achado {
  pontuacao: number;
  // Termos do acervo que casaram com a busca (já processados), para destacar.
  termos: string[];
}

export function procurar(busca: Busca, texto: string): Map<string, Achado> {
  const resultados: SearchResult[] = busca.motor.search(texto);
  return new Map(resultados.map((r) => [String(r.id), { pontuacao: r.score, termos: r.terms }]));
}

// Quando um termo digitado não existe no acervo e só casou por aproximação,
// propõe a busca com a grafia que existe: "garnie" -> "Garnier".
export function voceQuisDizer(busca: Busca, texto: string, achados: Map<string, Achado>): string | null {
  const digitados = separar(texto)
    .map(processar)
    .filter((t): t is string => !!t);
  if (!digitados.length) return null;
  const encontrados = new Set([...achados.values()].flatMap((a) => a.termos));
  const exatos = digitados.every((t) => [...encontrados].some((e) => e.startsWith(t)));
  if (exatos && achados.size) return null;
  const [melhor] = busca.motor.autoSuggest(texto, { fuzzy: 0.3, prefix: false });
  if (!melhor) return null;
  const sugestao = melhor.terms.map((t) => busca.formas.get(t) ?? t).join(' ');
  return semAcento(sugestao) === semAcento(texto.trim()) ? null : sugestao;
}

export interface Pedaco {
  texto: string;
  marcado: boolean;
}

// Divide um texto em pedaços, marcando as palavras que casaram com a busca.
export function destacar(texto: string, termos: string[]): Pedaco[] {
  if (!termos.length) return [{ texto, marcado: false }];
  const pedacos: Pedaco[] = [];
  for (const parte of texto.split(/([\p{L}\p{N}]+)/u)) {
    if (!parte) continue;
    const termo = /[\p{L}\p{N}]/u.test(parte) ? processar(parte) : null;
    // os termos do resultado já são palavras inteiras do acervo, processadas
    const marcado = !!termo && termos.includes(termo);
    const ultimo = pedacos[pedacos.length - 1];
    if (ultimo && ultimo.marcado === marcado) ultimo.texto += parte;
    else pedacos.push({ texto: parte, marcado });
  }
  return pedacos;
}

export interface Trecho {
  rotulo: string;
  pedacos: Pedaco[];
}

// O trecho de um campo onde a busca casou, para mostrar no resultado quando o
// termo não está no título: "Descrição: …representante da Livraria Garnier…".
export function trechoDe(
  registro: Registro,
  termos: string[],
  rotulos: Record<string, { rotulo: string }>,
  ligados: string[],
  ocultos: string[],
): Trecho | null {
  const casa = (texto: string) => destacar(texto, termos).some((p) => p.marcado);
  if (!termos.length || casa(registro.titulo)) return null;
  const candidatos: [string, string][] = [];
  for (const [campo, valores] of Object.entries(registro.campos)) {
    if (ocultos.includes(campo)) continue;
    for (const v of valores) candidatos.push([rotulos[campo]?.rotulo ?? campo, typeof v === 'string' ? v : Object.values(v).join(', ')]);
  }
  for (const titulo of ligados) candidatos.push(['Ligado a', titulo]);
  const achado = candidatos.find(([, texto]) => casa(texto));
  if (!achado) return null;
  const [rotulo, texto] = achado;
  // Corta em volta da primeira palavra marcada, para caber numa linha.
  const pedacos = destacar(texto, termos);
  const inicio = pedacos.findIndex((p) => p.marcado);
  const antes = pedacos.slice(0, inicio).map((p) => p.texto).join('');
  const trecho: Pedaco[] = [];
  if (antes) trecho.push({ texto: antes.length > 60 ? `…${antes.slice(-60).replace(/^\S*\s/, '')}` : antes, marcado: false });
  let tamanho = 0;
  for (const p of pedacos.slice(inicio)) {
    if (tamanho + p.texto.length > 120) {
      trecho.push({ texto: p.marcado ? '…' : `${p.texto.slice(0, 120 - tamanho).replace(/\s\S*$/, '')}…`, marcado: false });
      break;
    }
    trecho.push(p);
    tamanho += p.texto.length;
  }
  return { rotulo, pedacos: trecho };
}
