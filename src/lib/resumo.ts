import { CONFIG } from '../acervo/config';

// Resumo do banco para a página inicial e a página do banco (acervo/preparar.py), ao
// lado da exportação inteira. É lido no navegador: o Worker não carrega os dados.
export const RESUMO_URL = CONFIG.dados.replace(/[^/]+$/, 'resumo.json');
