import { CONFIG } from '../../acervo/config';
import { caminhoDe, valoresDe } from '../../acervo/dados';
import type { Exportacao, Registro } from '../../acervo/formato';

export function rotuloTipo(dados: Exportacao, tipo: string): string {
  return dados.tipos[tipo]?.rotulo ?? tipo;
}

export function Selo({ dados, tipo }: { dados: Exportacao; tipo: string }) {
  const cor = CONFIG.tipos.find((t) => t.id === tipo)?.cor ?? 'cinza';
  return <span className={`acervo-selo acervo-selo-${cor}`}>{rotuloTipo(dados, tipo)}</span>;
}

export function enderecoDe(base: string, registro: Registro): string {
  return `${base}/${caminhoDe(registro.idno, CONFIG)}`;
}

// Linha curta sob o título nos resultados: tipo, cidade, datas e acervo.
export function resumoDe(registro: Registro, porIdno: Map<string, Registro>): string {
  const partes: string[] = [];
  for (const campo of CONFIG.resumo) {
    const [primeiro] = valoresDe(registro, campo);
    if (primeiro && !partes.includes(primeiro)) partes.push(primeiro);
  }
  const acervos = registro.ligacoes
    .filter((l) => l.codigo === 'acervo')
    .map((l) => porIdno.get(l.para)?.titulo)
    .filter((t): t is string => !!t && registro.tipo !== 'acervo');
  if (acervos.length) partes.push(`acervo ${[...new Set(acervos)].join(', ')}`);
  return partes.join(' · ');
}
