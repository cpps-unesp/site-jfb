import { useEffect, useRef, useState, type RefObject } from 'react';
import { CONFIG } from '../../acervo/config';
import { caminhoDe, ligacoesVisiveis, valoresDe, visivel } from '../../acervo/dados';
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
    if (!visivel(CONFIG, registro.tipo, campo)) continue;
    const [primeiro] = valoresDe(registro, campo);
    if (primeiro && !partes.includes(primeiro)) partes.push(primeiro);
  }
  const acervos = registro.ligacoes
    .filter((l) => l.codigo === 'acervo' && ligacoesVisiveis(CONFIG, registro.tipo).has('acervo'))
    .map((l) => porIdno.get(l.para)?.titulo)
    .filter((t): t is string => !!t && registro.tipo !== 'acervo');
  if (acervos.length) partes.push(`acervo ${[...new Set(acervos)].join(', ')}`);
  return partes.join(' · ');
}

// Navegação entre as três formas de ler o acervo.
export function Vistas({ base, atual }: { base: string; atual: 'consulta' | 'rede' | 'panorama' }) {
  const vistas = [
    ['consulta', 'Consulta', base],
    ['rede', 'Rede de circulação', `${base}/rede`],
    ['panorama', 'Panorama', `${base}/panorama`],
  ] as const;
  return (
    <nav className="acervo-vistas" aria-label="Formas de ler o acervo">
      {vistas.map(([id, rotulo, href]) => (
        <a key={id} href={href} aria-current={id === atual ? 'page' : undefined}>
          {rotulo}
        </a>
      ))}
    </nav>
  );
}

// Largura de um elemento, para os gráficos em SVG acompanharem a tela.
export function useLargura<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T | null>(null);
  const [largura, setLargura] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new ResizeObserver(([e]) => setLargura(Math.round(e.contentRect.width)));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return [ref, largura];
}

export interface Dica {
  titulo: string;
  linhas: string[];
  x: number;
  y: number;
}

// Caixa de detalhe ao passar o mouse (ou focar pelo teclado) numa marca do gráfico.
export function useDica() {
  const [dica, setDica] = useState<Dica | null>(null);
  const mostrar = (ev: { clientX?: number; clientY?: number; currentTarget: Element }, titulo: string, linhas: string[]) => {
    const caixa = ev.currentTarget.getBoundingClientRect();
    setDica({ titulo, linhas, x: ev.clientX ?? caixa.right, y: ev.clientY ?? caixa.top });
  };
  const esconder = () => setDica(null);
  const elemento = dica ? (
    <div
      className="acervo-dica"
      role="status"
      style={{ left: Math.min(dica.x + 14, window.innerWidth - 300), top: Math.min(dica.y + 14, window.innerHeight - 120) }}
    >
      <strong>{dica.titulo}</strong>
      {dica.linhas.map((l, i) => (
        <div key={i}>{l}</div>
      ))}
    </div>
  ) : null;
  return { mostrar, esconder, elemento };
}

// A última consulta (com busca, filtros e ordem), para o "Voltar à consulta" da ficha
// devolver a pessoa ao mesmo ponto, mesmo depois de passar por várias fichas.
// Guardada só nesta aba; sem armazenamento (navegação privada), volta à consulta vazia.
const CHAVE_CONSULTA = 'acervo:ultima-consulta';

export function lembrarConsulta(endereco: string) {
  try {
    window.sessionStorage.setItem(CHAVE_CONSULTA, endereco);
  } catch {
    // sem armazenamento: o botão volta para a consulta sem filtros
  }
}

export function ultimaConsulta(base: string): string {
  try {
    const salvo = window.sessionStorage.getItem(CHAVE_CONSULTA);
    if (salvo && (salvo === base || salvo.startsWith(`${base}?`))) return salvo;
  } catch {
    // idem
  }
  return base;
}
