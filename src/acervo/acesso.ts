// Quem vê o banco de dados enquanto ele não abre ao público.
//
// Com ABERTO = false, a consulta, as fichas, a Rede, o Panorama e os arquivos de
// public/static/acervo/ só aparecem para quem entrou no admin do EmDash
// (/_emdash/admin) como administrador. As páginas conferem isso pelo
// `Astro.locals.user`; os arquivos passam pelo src/worker.ts, que pergunta a
// CAMINHO_ACESSO antes de entregar cada um. Para abrir o banco a todos, troque
// ABERTO para true e publique.
export const ABERTO = false;

// Nível do papel "admin" no EmDash (Role.ADMIN em @emdash-cms/auth).
const PAPEL_ADMIN = 50;

export const CAMINHO_ACESSO = '/acervo-acesso';
const PREFIXO_ARQUIVOS = '/static/acervo/';

interface Usuario {
  role: number;
  disabled?: boolean | null;
}

export function podeVerAcervo(usuario: Usuario | null | undefined, aberto = ABERTO): boolean {
  if (aberto) return true;
  return !!usuario && !usuario.disabled && usuario.role >= PAPEL_ADMIN;
}

export function ehArquivoDoAcervo(caminho: string): boolean {
  return caminho.startsWith(PREFIXO_ARQUIVOS);
}
