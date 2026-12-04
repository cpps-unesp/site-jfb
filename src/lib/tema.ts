// Escolhas do desenho que não cabem no CSS: a cor da barra do navegador em cada
// modo e as fontes carregadas antes da primeira pintura. Cada proposta de design
// (branches design/*) ajusta este arquivo e o public/static/css/site.css.
// Proposta "Acervo vivo": Schibsted Grotesk (títulos, números, interface) e
// Newsreader (textos longos), ambas com licença aberta (SIL OFL).
export const TEMA = {
  nome: 'acervo-vivo',
  corBarraClara: '#f4f2ec',
  corBarraEscura: '#0d1117',
  fontes: ['/static/fonts/schibsted-grotesk-latin-normal.woff2', '/static/fonts/newsreader-latin-normal.woff2'],
};
