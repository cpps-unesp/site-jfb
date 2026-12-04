// Divide um texto do CMS (Portable Text) pelos títulos de nível 2. A Apresentação
// traz, depois do parágrafo de abertura, as listas "Últimas Notícias" e "Últimas
// Publicações" escritas à mão no site antigo: a página inicial mostra a abertura
// numa seção e as listas em outras, sem copiar o texto para outro lugar.

type Bloco = { _type: string; style?: string; children?: { text?: string }[] };

export type Secao<B> = { titulo: string; blocos: B[] };

const textoDe = (b: Bloco) => (b.children ?? []).map((c) => c.text ?? '').join('').trim();

export function dividirPorTitulos<B extends Bloco>(blocos: B[]): { abertura: B[]; secoes: Secao<B>[] } {
  const abertura: B[] = [];
  const secoes: Secao<B>[] = [];
  for (const b of blocos) {
    if (b._type === 'block' && b.style === 'h2') secoes.push({ titulo: textoDe(b), blocos: [] });
    else if (secoes.length) secoes[secoes.length - 1].blocos.push(b);
    else abertura.push(b);
  }
  return { abertura, secoes };
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// A seção cujo título contém uma das palavras (sem acento e sem caixa): "notícias"
// acha "Últimas Notícias", "News" e "Actualités" se a lista vier com as três.
export function secaoPorPalavra<B>(secoes: Secao<B>[], palavras: string[]): Secao<B> | null {
  const alvo = palavras.map(semAcento);
  return secoes.find((s) => alvo.some((p) => semAcento(s.titulo).includes(p))) ?? null;
}

// Só os parágrafos com texto: a lista de publicações termina com links de idioma
// soltos ("english français") que não são item da lista.
export function itensDaLista<B extends Bloco>(blocos: B[], minimo = 20): B[] {
  return blocos.filter((b) => b._type === 'block' && textoDe(b).length >= minimo);
}

// Texto corrido da abertura, frase a frase, até passar do mínimo: na página inicial
// entra só o começo da Apresentação, sem os avisos ("Acesse aqui...") que vêm depois.
export function primeirasFrases<B extends Bloco>(blocos: B[], minimo = 200): string {
  const texto = blocos
    .filter((b) => b._type === 'block')
    .map(textoDe)
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ');
  const frases = texto.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý])/);
  let saida = '';
  for (const f of frases) {
    saida = saida ? `${saida} ${f}` : f;
    if (saida.length >= minimo) break;
  }
  return saida;
}
