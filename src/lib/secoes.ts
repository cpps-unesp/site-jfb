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

// O começo da abertura, frase a frase, até passar do mínimo: na página inicial entra
// só o começo da Apresentação, sem os avisos ("Acesse aqui...") que vêm depois. Corta
// os próprios blocos, e não o texto: o itálico do título do projeto e os links ficam.
type Trecho = { text?: string };
type BlocoRico = Bloco & { children?: Trecho[] };

const FIM_DE_FRASE = /[.!?](?=\s+[A-ZÀ-Ý]|\s*$)/g;

// Os blocos do CMS são de vários tipos (texto, imagem, tabela...): aqui só o de texto
// interessa, lido pelos campos que todos os blocos de texto têm.
export function aberturaCurta<B extends { _type: string }>(blocos: B[], minimo = 200): B[] {
  const saida: B[] = [];
  let lidos = 0;
  for (const original of blocos) {
    const b = original as unknown as BlocoRico;
    if (b._type !== 'block' || !textoDe(b)) continue;
    const completo = (b.children ?? []).map((c) => c.text ?? '').join('');
    let corte = -1;
    for (const m of completo.matchAll(FIM_DE_FRASE)) {
      const fim = (m.index ?? 0) + 1;
      if (lidos + fim >= minimo) {
        corte = fim;
        break;
      }
    }
    if (corte < 0) {
      saida.push(original);
      lidos += completo.length + 1;
      continue;
    }
    // Mantém os trechos (spans) até o fim da frase; o último é cortado ali.
    const filhos: Trecho[] = [];
    let pos = 0;
    for (const c of b.children ?? []) {
      const texto = c.text ?? '';
      if (pos + texto.length <= corte) filhos.push(c);
      else {
        if (corte > pos) filhos.push({ ...c, text: texto.slice(0, corte - pos) });
        break;
      }
      pos += texto.length;
    }
    saida.push({ ...original, children: filhos });
    break;
  }
  return saida;
}

// Texto corrido do começo da abertura (descrição para buscadores e testes).
export function primeirasFrases<B extends { _type: string }>(blocos: B[], minimo = 200): string {
  return aberturaCurta(blocos, minimo).map((b) => textoDe(b as unknown as Bloco)).join(' ').replace(/\s+/g, ' ').trim();
}

// Links internos para notícias que não existem no CMS (a Apresentação ainda aponta
// para duas que não vieram do site antigo) viram texto, em vez de levar a uma página
// de erro. O texto fica; só o link sai.
type MarcaLink = { _key: string; _type: string; href?: string };
type BlocoComLinks = { _type: string; markDefs?: MarcaLink[]; children?: { text?: string; marks?: string[] }[] };

const LINK_DE_NOTICIA = /^\/(?:pt|en|fr)\/noticias\/([^/?#]+)\/?$/;

export function semLinksQuebrados<B extends { _type: string }>(blocos: B[], noticias: Set<string>): B[] {
  return blocos.map((original) => {
    const b = original as unknown as BlocoComLinks;
    const mortos = new Set(
      (b.markDefs ?? [])
        .filter((m) => {
          const slug = m._type === 'link' ? LINK_DE_NOTICIA.exec(m.href ?? '')?.[1] : undefined;
          return slug !== undefined && !noticias.has(slug);
        })
        .map((m) => m._key),
    );
    if (!mortos.size) return original;
    return {
      ...original,
      markDefs: (b.markDefs ?? []).filter((m) => !mortos.has(m._key)),
      children: (b.children ?? []).map((c) => (c.marks?.some((k) => mortos.has(k)) ? { ...c, marks: c.marks.filter((k) => !mortos.has(k)) } : c)),
    };
  });
}
