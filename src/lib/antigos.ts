// Endereço novo para um endereço do site antigo em Drupal, ou null.
// Páginas, notícias e verbetes vêm de redirecionamentos.json (migracao/drupal_para_seed.py);
// as fichas do Banco JFB, de redirecionamentos-banco.json (migracao/banco_antigos.py),
// pelo número do nó (/node/435) ou pelo endereço amigável (/fonte/catalogo-...).

export interface MapaBanco {
  destinos: Record<string, string>;
  aliases: Record<string, string>;
}

export function destinoAntigo(caminho: string, site: Record<string, string>, banco: MapaBanco): string | null {
  const semBarra = caminho.replace(/\/+$/, '').replace(/^\//, '');
  let chave = semBarra;
  try {
    chave = decodeURIComponent(semBarra);
  } catch {
    // endereço malformado: segue sem decodificar
  }
  if (site[chave]) return site[chave];
  const no = chave.match(/^node\/(\d+)$/)?.[1] ?? banco.aliases[chave];
  const destino = no ? banco.destinos[no] : undefined;
  return destino ? `/pt/acervo/${destino}` : null;
}
