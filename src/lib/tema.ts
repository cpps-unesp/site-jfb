// Escolhas do desenho que não cabem no CSS: a cor da barra do navegador em cada
// modo e as fontes carregadas antes da primeira pintura. Cada proposta de design
// (branches design/*) ajusta este arquivo e o public/static/css/site.css; a
// marcação (Base.astro) é a mesma nas três.
export const TEMA = {
  nome: 'base',
  corBarraClara: '#ffffff',
  corBarraEscura: '#0b0a0b',
  fontes: ['/static/fonts/josefin-sans-latin-wght-normal.woff2'],
};
