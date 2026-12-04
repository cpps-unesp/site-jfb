// Testes da página inicial e da navegação: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { linkAtivo } from '../src/lib/navegacao.ts';
import { aberturaCurta, dividirPorTitulos, itensDaLista, primeirasFrases, secaoPorPalavra, semLinksQuebrados } from '../src/lib/secoes.ts';
import { categoriaDe, colunasDoTempo, consultaDe, ehResumo, fichaDe, pico, proporcao, totaisDaLegenda, type Resumo } from '../src/lib/resumo.ts';

test('o link ativo é o de endereço mais longo que contém a página', () => {
  const urls = ['/pt/acervo', '/pt/acervo/rede', '/pt/acervo/panorama', '/pt/noticias', '/pt/banco-de-dados'];
  assert.equal(linkAtivo('/pt/acervo', urls), '/pt/acervo');
  assert.equal(linkAtivo('/pt/acervo/', urls), '/pt/acervo');
  assert.equal(linkAtivo('/pt/acervo/fonte/435', urls), '/pt/acervo');
  assert.equal(linkAtivo('/pt/acervo/rede', urls), '/pt/acervo/rede');
  assert.equal(linkAtivo('/pt/noticias/lancamento-de-livro', urls), '/pt/noticias');
  assert.equal(linkAtivo('/pt/', urls), null);
  // prefixo de palavra não conta: /pt/acervo-antigo não é /pt/acervo
  assert.equal(linkAtivo('/pt/acervo-antigo', urls), null);
});

const bloco = (style: string, texto: string) => ({ _type: 'block', style, children: [{ text: texto }] });

test('a Apresentação se divide em abertura e listas pelos títulos de nível 2', () => {
  const blocos = [
    bloco('normal', 'O projeto As transferências culturais na imprensa...'),
    bloco('h2', 'Últimas Notícias'),
    bloco('normal', 'Programação completa da XXV Semana de História da Unesp'),
    bloco('h2', 'Últimas Publicações'),
    bloco('normal', 'Artigo: Les acteurs de la presse francophone au Brésil'),
    bloco('normal', 'english français'),
  ];
  const { abertura, secoes } = dividirPorTitulos(blocos);
  assert.equal(abertura.length, 1);
  assert.deepEqual(
    secoes.map((s) => [s.titulo, s.blocos.length]),
    [
      ['Últimas Notícias', 1],
      ['Últimas Publicações', 2],
    ],
  );
  assert.equal(secaoPorPalavra(secoes, ['publicacoes', 'publications'])?.titulo, 'Últimas Publicações');
  assert.equal(secaoPorPalavra(secoes, ['noticias', 'news', 'actualites'])?.titulo, 'Últimas Notícias');
  assert.equal(secaoPorPalavra(secoes, ['agenda']), null);
  // os links de idioma soltos no fim da lista não são item
  assert.equal(itensDaLista(secoes[1].blocos).length, 1);
});

test('a abertura na página inicial para no fim da frase que passa do mínimo', () => {
  const longa = `O projeto ${'x'.repeat(200)} e do jornalismo brasileiro.`;
  const blocos = [bloco('normal', `${longa} Acesse aqui o Banco de Dados (em breve). Acesse as Publicações.`)];
  assert.equal(primeirasFrases(blocos), longa);
  assert.equal(primeirasFrases([bloco('normal', 'Curta. Outra frase.')]), 'Curta. Outra frase.');
  assert.equal(primeirasFrases([]), '');
});

test('a abertura curta guarda o itálico do título e corta o último trecho no fim da frase', () => {
  const span = (text: string, marks: string[] = []) => ({ _type: 'span', text, marks });
  const b = {
    _type: 'block',
    style: 'normal',
    markDefs: [],
    children: [span('O projeto '), span('As transferências culturais na imprensa ', ['em']), span(`- ${'x'.repeat(200)} brasileiro. Acesse aqui o Banco de Dados (em breve).`)],
  };
  const outro = { _type: 'block', style: 'normal', markDefs: [], children: [span('Outro parágrafo.')] };
  const [r, ...resto] = aberturaCurta([b, outro]);
  assert.equal(resto.length, 0);
  assert.equal(r.children.length, 3);
  assert.deepEqual(r.children[1].marks, ['em']);
  assert.ok(r.children[2].text.endsWith('brasileiro.'));
  // o bloco original não muda
  assert.ok(b.children[2].text.endsWith('(em breve).'));
});

test('link para notícia que não existe no CMS vira texto; os outros ficam', () => {
  const b = {
    _type: 'block',
    style: 'normal',
    markDefs: [
      { _type: 'link', _key: 'a', href: '/pt/noticias/nao-existe' },
      { _type: 'link', _key: 'b', href: '/pt/noticias/lancamento-de-livro' },
      { _type: 'link', _key: 'c', href: 'https://www.even3.com.br/' },
    ],
    children: [
      { _type: 'span', text: 'morta', marks: ['a', 'em'] },
      { _type: 'span', text: 'viva', marks: ['b'] },
      { _type: 'span', text: 'fora', marks: ['c'] },
    ],
  };
  const [r] = semLinksQuebrados([b], new Set(['lancamento-de-livro']));
  assert.deepEqual(r.markDefs.map((m) => m._key), ['b', 'c']);
  assert.deepEqual(r.children.map((c) => c.marks), [['em'], ['b'], ['c']]);
});

test('sem títulos, tudo é abertura', () => {
  const { abertura, secoes } = dividirPorTitulos([bloco('normal', 'só um parágrafo')]);
  assert.equal(abertura.length, 1);
  assert.equal(secoes.length, 0);
});

const resumo = {
  registros: 10,
  relacoes: 5,
  com_imagem: 1,
  por_tipo: {},
  mais_citados: [],
  periodicos_com_imagem: [],
  periodicos: { total: 0, citados: 0, por_papel: {}, por_pais: [], por_cidade: [] },
  fontes_no_tempo: {
    por_decada: [
      { decada: 1850, total: 3, por_tipo: { Propaganda: 1, 'Jornal Francês Publicado no Brasil': 2 } },
      { decada: 1870, total: 4, por_tipo: { 'Catálogo - Biblioteca': 3, Anais: 1 } },
    ],
    sem_ano: 1,
    primeiro_ano: 1851,
    ultimo_ano: 1872,
  },
  tipos_de_fonte: [],
  cidades_das_fontes: [],
  livrarias: [],
  acervos: [],
} satisfies Resumo;

test('o gráfico da capa tem uma coluna por década, com as vazias no meio', () => {
  assert.ok(ehResumo(resumo));
  assert.equal(ehResumo({ registros: 1 }), false);
  const colunas = colunasDoTempo(resumo);
  assert.deepEqual(
    colunas.map((c) => [c.decada, c.total]),
    [
      [1850, 3],
      [1860, 0],
      [1870, 4],
    ],
  );
  assert.deepEqual(colunas[0].porCategoria, { imprensa: 2, comercio: 1, biblioteca: 0, outros: 0 });
  assert.deepEqual(colunas[2].porCategoria, { imprensa: 0, comercio: 0, biblioteca: 3, outros: 1 });
  assert.equal(pico(colunas)?.decada, 1870);
});

test('os grupos de fonte seguem os recortes da Rede', () => {
  assert.equal(categoriaDe('Catálogo - Livraria'), 'comercio');
  assert.equal(categoriaDe('Jornal Francês Publicado no Brasil'), 'imprensa');
  assert.equal(categoriaDe('Revista'), 'outros');
});

test('endereços da ficha e da consulta filtrada', () => {
  assert.equal(fichaDe('pt', 'jfb.entidade.2317'), '/pt/acervo/entidade/2317');
  assert.equal(
    consultaDe('fr', [
      ['tipo', 'fonte'],
      ['papel', 'Catálogo - Biblioteca'],
    ]),
    '/fr/acervo?tipo=fonte&papel=Cat%C3%A1logo+-+Biblioteca',
  );
  assert.equal(proporcao(0, 10), 0);
  assert.equal(proporcao(1, 1000), 1.5);
  assert.equal(proporcao(5, 10), 50);
});

test('a legenda do gráfico mostra o que a consulta do grupo abre, com as fontes sem ano', () => {
  const r = {
    por_tipo: { fonte: { total: 10, rotulo: 'Fonte' } },
    tipos_de_fonte: [
      { valor: 'Catálogo - Biblioteca', total: 4 },
      { valor: 'Propaganda', total: 2 },
      { valor: 'Catálogo - Livraria', total: 1 },
      { valor: 'Revista', total: 1 },
    ],
  } as unknown as Resumo;
  // 10 fontes: 4 de biblioteca, 3 de comércio, nenhuma da imprensa e 3 no resto (1 revista e 2 sem tipo)
  assert.deepEqual(totaisDaLegenda(r), { imprensa: 0, comercio: 3, biblioteca: 4, outros: 3 });
});
