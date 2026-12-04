// Texto público que explica o banco de dados, dividido para o esquema "Como o banco
// se organiza" (página inicial e página Sobre o banco). Só em português por
// enquanto: em en e fr aparece em português, como o conteúdo ainda não traduzido.
// Os rótulos das ligações são os da exportação do CollectiveAccess.

export const TEXTO_BANCO = {
  abertura: 'O banco reúne quatro tipos de registro.',
  fonte:
    'Fontes são os documentos em que os periódicos franceses aparecem: catálogos de bibliotecas e de livrarias, propagandas, almanaques, listas de jornais e os próprios jornais franceses publicados no Brasil.',
  suporte:
    'Suportes são as publicações em que essas fontes foram encontradas, como o volume de um almanaque ou o número de um jornal; é deles que vem a data de cada fonte.',
  entidade:
    'Entidades são pessoas e organizações: os próprios periódicos, as livrarias, as editoras, as tipografias, as bibliotecas, os jornalistas e os livreiros.',
  acervo: 'Acervos são as instituições que guardam o material pesquisado.',
  ligacoes:
    'Cada fonte diz quais periódicos ela cita, quem foi o mediador (quem fez o periódico chegar ao leitor, como uma livraria ou um agente), quem foi o produtor e em qual suporte ela foi achada; fontes, suportes e entidades indicam também o acervo onde estão guardados. As ligações valem nos dois sentidos.',
  // Quem faz a ligação: a frase "A fonte foi achada no suporte" lida em ordem, para
  // que no celular (numa coluna só) e no leitor de tela a seta não pareça sair do
  // cartão de cima.
  sujeitoFonte: 'A fonte',
  sujeitoAcervo: 'Cada fonte, suporte ou entidade',
  // Rótulos das ligações, como a exportação os escreve.
  achadaNoSuporte: 'foi achada no suporte',
  citaOPeriodico: 'cita o periódico',
  teveComoMediador: 'teve como mediador',
  teveComoProdutor: 'teve como produtor',
  estaNoAcervo: 'está no acervo',
};
