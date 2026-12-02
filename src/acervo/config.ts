// O que a interface do acervo mostra, e como, para o Banco JFB.
// Tudo o que muda de um acervo para outro está aqui, e não nos componentes:
// é este o objeto que a equipe poderá editar pelo painel do EmDash.

export interface Faceta {
  id: string;
  rotulo: string;
  // De onde vêm os valores: campos (com "campo.subcampo" para compostos),
  // os registros ligados por um código de relação, ou a década das datas.
  campos?: string[];
  ligacao?: string;
  decada?: boolean;
}

export interface ConfigAcervo {
  nome: string;
  // Onde ficam os dados exportados e as imagens, servidos como arquivos estáticos.
  dados: string;
  imagens: string;
  // Prefixo do idno que sai do endereço: jfb.fonte.404 -> /pt/acervo/fonte/404.
  prefixoIdno: string;
  tipos: { id: string; plural: string; cor: string }[];
  facetas: Faceta[];
  // Campos da linha de resumo nos resultados, na ordem; vale o primeiro valor de cada um.
  resumo: string[];
  // O que distingue registros de mesmo título nas listas de ligações (o volume de um almanaque).
  distintivo: string[];
  // Campos com datas, de onde sai a década (o primeiro ano de quatro dígitos).
  datas: string[];
  // Campos que não aparecem na ficha.
  ocultos: string[];
  citacao: string;
}

export const CONFIG: ConfigAcervo = {
  nome: 'Banco de Dados Jornais Franceses no Brasil',
  dados: '/static/acervo/dados.json',
  imagens: '/static/acervo/imagens/',
  prefixoIdno: 'jfb.',
  tipos: [
    { id: 'fonte', plural: 'Fontes', cor: 'vinho' },
    { id: 'suporte', plural: 'Suportes', cor: 'azul' },
    { id: 'organizacao', plural: 'Periódicos e organizações', cor: 'lilas' },
    { id: 'pessoa', plural: 'Pessoas', cor: 'cinza' },
    { id: 'acervo', plural: 'Acervos', cor: 'ocre' },
  ],
  facetas: [
    { id: 'papel', rotulo: 'Tipo', campos: ['tipo_fonte', 'tipo_entidade'] },
    { id: 'cidade', rotulo: 'Cidade', campos: ['cidade', 'endereco.end_cidade'] },
    { id: 'decada', rotulo: 'Década', decada: true },
    { id: 'idioma', rotulo: 'Idioma', campos: ['idioma'] },
    { id: 'periodicidade', rotulo: 'Periodicidade', campos: ['periodicidade', 'registro_anual.ra_periodicidade'] },
    { id: 'acervo', rotulo: 'Acervo', ligacao: 'acervo' },
  ],
  resumo: ['tipo_fonte', 'tipo_entidade', 'cidade', 'data_volume', 'data_publicacao', 'data_entidade'],
  distintivo: ['data_volume', 'volume', 'data_publicacao', 'cidade'],
  datas: ['data_volume', 'data_publicacao', 'data_entidade', 'registro_anual.ra_ano'],
  ocultos: ['nid_drupal'],
  citacao: 'Banco de Dados Jornais Franceses no Brasil. Unesp, Franca',
};
