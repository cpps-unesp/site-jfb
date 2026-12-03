// Escolhas do desenho que não cabem no CSS: a cor da barra do navegador em cada
// modo. Cada proposta de design (branches design/*) ajusta este arquivo e o
// public/static/css/site.css; a marcação (Base.astro) é a mesma nas três.
export const TEMA = {
  nome: 'gazeta',
  corBarraClara: '#f6f1e7',
  corBarraEscura: '#16130f',
  // Fontes carregadas antes da primeira pintura (as do título e do texto).
  fontes: ['/static/fonts/source-serif-4-latin-normal.woff2', '/static/fonts/playfair-display-latin-normal.woff2'],
};
