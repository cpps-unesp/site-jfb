// Testes da busca e da formatação do acervo: node --test acervo/
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ConfigAcervo } from '../src/acervo/config.ts';
import { buscar, caminhoDe, contarFaceta, decadasDe, formatarValor, idnoDe, indexar, semAcento, valoresDe } from '../src/acervo/dados.ts';
import type { Exportacao, Registro } from '../src/acervo/formato.ts';

const cfg: ConfigAcervo = {
  nome: 'Teste',
  dados: '',
  imagens: '',
  prefixoIdno: 'jfb.',
  tipos: [
    { id: 'fonte', plural: 'Fontes', cor: 'vinho' },
    { id: 'organizacao', plural: 'Organizações', cor: 'lilas' },
  ],
  facetas: [
    { id: 'cidade', rotulo: 'Cidade', campos: ['cidade', 'endereco.end_cidade'] },
    { id: 'decada', rotulo: 'Década', decada: true },
    { id: 'acervo', rotulo: 'Acervo', ligacao: 'acervo' },
  ],
  resumo: [],
  distintivo: [],
  datas: ['data_volume', 'registro_anual.ra_ano'],
  ocultos: [],
  citacao: '',
  analise: {
    tipoFonte: 'fonte',
    campoTipo: 'tipo_fonte',
    campoCidade: 'cidade',
    citado: 'cita',
    mediador: 'mediador',
    acervo: 'acervo',
    suporte: 'suporte',
    campoAnoSuporte: 'data_volume',
    recortes: [],
  },
};

const registro = (idno: string, tipo: string, titulo: string, campos: Registro['campos'], ligacoes: Registro['ligacoes'] = []): Registro => ({
  idno,
  tipo,
  titulo,
  campos,
  ligacoes,
  imagens: [],
});

const dados: Exportacao = {
  formato: 'acervo-ca/1',
  gerado_em: '2026-12-02T00:00:00Z',
  banco: 'Teste',
  tipos: { fonte: { tabela: 'ca_objects', rotulo: 'Fonte' }, organizacao: { tabela: 'ca_entities', rotulo: 'Organização' } },
  campos: { link_url: { rotulo: 'Endereço' }, ra_ano: { rotulo: 'Ano' }, ra_valor: { rotulo: 'Valor' } },
  conjuntos: [],
  registros: [
    registro('jfb.fonte.1', 'fonte', 'Propaganda da Livraria Garnier', { cidade: ['Rio de Janeiro'], data_volume: ['1904'] }, [
      { para: 'jfb.acervo.9', tipo: 'está no acervo', codigo: 'acervo' },
    ]),
    registro('jfb.fonte.2', 'fonte', 'Anúncio do Courrier', { cidade: ['São Paulo'], data_volume: ['1911'] }),
    registro('jfb.entidade.3', 'organizacao', 'Le Courrier du Brésil', {
      endereco: [{ end_logradouro: 'Rua do Ouvidor', end_cidade: 'Rio de Janeiro' }],
      registro_anual: [{ ra_ano: '1868', ra_valor: '16000' }],
    }),
    registro('jfb.acervo.9', 'acervo', 'FBN', {}),
  ],
};

test('busca ignora acento e caixa', () => {
  assert.equal(semAcento('Brésil ÉCHO'), 'bresil echo');
  const indice = indexar(dados, cfg);
  const achados = buscar(indice, { termo: 'bresil', tipo: null, filtros: {} }, ['fonte', 'organizacao']);
  assert.deepEqual(achados.map((r) => r.idno), ['jfb.entidade.3']);
});

test('busca acha pelo título de um registro ligado', () => {
  const indice = indexar(dados, cfg);
  const achados = buscar(indice, { termo: 'fbn', tipo: 'fonte', filtros: {} }, []);
  assert.deepEqual(achados.map((r) => r.idno), ['jfb.fonte.1']);
});

test('endereço do registro vai e volta', () => {
  assert.equal(caminhoDe('jfb.fonte.404', cfg), 'fonte/404');
  assert.equal(idnoDe('fonte/404/', cfg), 'jfb.fonte.404');
});

test('valores de campo composto e de subcampo', () => {
  const r = dados.registros[2];
  assert.deepEqual(valoresDe(r, 'endereco.end_cidade'), ['Rio de Janeiro']);
  assert.deepEqual(valoresDe(r, 'endereco'), ['Rua do Ouvidor, Rio de Janeiro']);
  assert.deepEqual(valoresDe(dados.registros[0], 'cidade.sub'), []);
});

test('formatação: link clicável, endereço numa linha, demais com rótulo', () => {
  assert.deepEqual(formatarValor('link', { link_url: 'https://x.org', link_rotulo: '' }, dados.campos), { texto: 'https://x.org', link: 'https://x.org' });
  assert.equal(formatarValor('endereco', { a: 'Rua', b: 'Rio' }, dados.campos).texto, 'Rua, Rio');
  assert.equal(formatarValor('registro_anual', { ra_ano: '1868', ra_valor: '16000' }, dados.campos).texto, 'Ano: 1868; Valor: 16000');
});

test('década sai do primeiro ano de cada campo de data', () => {
  assert.deepEqual(decadasDe(dados.registros[2], cfg), ['1860–1869']);
  assert.deepEqual(decadasDe(dados.registros[3], cfg), []);
});

test('faceta conta sem o próprio filtro e respeita os outros', () => {
  const indice = indexar(dados, cfg);
  const pedido = { termo: '', tipo: null, filtros: { cidade: ['São Paulo'], decada: [], acervo: [] } };
  assert.deepEqual(contarFaceta(indice, pedido, 'cidade'), [['Rio de Janeiro', 2], ['São Paulo', 1]]);
  assert.deepEqual(contarFaceta(indice, pedido, 'decada'), [['1910–1919', 1]]);
  assert.deepEqual(contarFaceta(indice, { ...pedido, filtros: { cidade: [], decada: [], acervo: [] } }, 'acervo'), [['FBN', 1]]);
});

test('fonte ganha o ano do volume do suporte e a rede liga mediador a periódico', async () => {
  const { fontesDe, montarRede } = await import('../src/acervo/analise.ts');
  const comRede: Exportacao = {
    ...dados,
    registros: [
      registro('jfb.fonte.10', 'fonte', 'Propaganda', { tipo_fonte: ['Propaganda'] }, [
        { para: 'jfb.suporte.20', tipo: 'foi achada no suporte', codigo: 'suporte' },
        { para: 'jfb.entidade.30', tipo: 'teve como mediador', codigo: 'mediador' },
        { para: 'jfb.entidade.31', tipo: 'cita o periódico', codigo: 'cita' },
      ]),
      registro('jfb.fonte.11', 'fonte', 'Catálogo', {}, [
        { para: 'jfb.entidade.30', tipo: 'teve como mediador', codigo: 'mediador' },
        { para: 'jfb.entidade.31', tipo: 'cita o periódico', codigo: 'cita' },
        { para: 'jfb.entidade.99', tipo: 'cita o periódico', codigo: 'cita' },
      ]),
      registro('jfb.suporte.20', 'suporte', 'Almanaque', { data_volume: ['1905-1906'] }),
      registro('jfb.entidade.30', 'organizacao', 'Livraria Garnier', {}),
      registro('jfb.entidade.31', 'organizacao', "L'Illustration", {}),
    ],
  };
  const fontes = fontesDe(indexar(comRede, cfg), cfg);
  assert.equal(fontes[0].ano, 1905);
  assert.equal(fontes[1].ano, null);
  // a ligação para um registro que não veio na exportação é ignorada
  assert.deepEqual(fontes[1].citados, ['jfb.entidade.31']);
  const rede = montarRede(fontes, 2);
  assert.deepEqual(rede.arestas.map((a) => [a.mediador, a.periodico, a.fontes.length]), [['jfb.entidade.30', 'jfb.entidade.31', 2]]);
  assert.equal(montarRede(fontes, 3).nos.length, 0);
});
