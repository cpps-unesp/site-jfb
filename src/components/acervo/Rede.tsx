import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationLinkDatum, type SimulationNodeDatum } from 'd3-force';
import { select } from 'd3-selection';
import { zoom as criarZoom, zoomIdentity, type ZoomBehavior } from 'd3-zoom';
import { useEffect, useMemo, useRef, useState } from 'react';
import { fontesDe, montarRede, type No } from '../../acervo/analise';
import { CONFIG } from '../../acervo/config';
import type { Indice } from '../../acervo/dados';
import type { Registro } from '../../acervo/formato';
import { Vistas, enderecoDe, useDica } from './comum';

// Rede de circulação: mediadores ligados aos periódicos que aparecem nas mesmas
// fontes. O desenho é calculado uma vez (d3-force) e o React só pinta o resultado.

const LARG = 1000;
const ALT = 720;
const COR = { periodico: 'var(--serie-periodico)', mediador: 'var(--serie-mediador)', ambos: 'var(--serie-ambos)' } as const;
const PAPEL = { periodico: 'Periódico citado', mediador: 'Mediador', ambos: 'Periódico e mediador' } as const;
const fmt = (n: number) => n.toLocaleString('pt-BR');
const encurtar = (t: string) => (t.length > 34 ? `${t.slice(0, 32)}…` : t);

interface Ponto extends SimulationNodeDatum, No {
  registro: Registro;
}
interface Linha extends SimulationLinkDatum<Ponto> {
  peso: number;
  fontes: string[];
}

const raio = (p: Ponto) => Math.min(22, 2 + 1.9 * Math.sqrt(p.fontes.size));

function lerParametros() {
  const p = new URLSearchParams(window.location.search);
  return { recorte: p.get('recorte') ?? 'todas', peso: Number(p.get('peso')) || 1, no: p.get('no') };
}

export default function Rede({ indice, base }: { indice: Indice; base: string }) {
  const inicial = useMemo(lerParametros, []);
  const [recorte, setRecorte] = useState(inicial.recorte);
  const [peso, setPeso] = useState(inicial.peso);
  const [selecionado, setSelecionado] = useState<string | null>(inicial.no);
  const svgRef = useRef<SVGSVGElement>(null);
  const camadaRef = useRef<SVGGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const dica = useDica();

  const fontes = useMemo(() => fontesDe(indice, CONFIG), [indice]);
  const fontesDoRecorte = useMemo(() => {
    const r = CONFIG.analise.recortes.find((x) => x.id === recorte);
    return fontes.filter((f) => (!r?.tipos || r.tipos.includes(f.tipo)) && !r?.exceto?.includes(f.tipo));
  }, [fontes, recorte]);

  // Calcula as posições de uma vez, sem animação: a rede aparece pronta.
  const rede = useMemo(() => {
    const { nos, arestas } = montarRede(fontesDoRecorte, peso);
    const pontos: Ponto[] = nos.map((n) => ({ ...n, registro: indice.porIdno.get(n.idno)! }));
    const porId = new Map(pontos.map((p) => [p.idno, p]));
    const linhas: Linha[] = arestas.map((a) => ({ source: a.mediador, target: a.periodico, peso: a.fontes.length, fontes: a.fontes }));
    const sim = forceSimulation<Ponto>(pontos)
      .force(
        'link',
        forceLink<Ponto, Linha>(linhas)
          .id((d) => d.idno)
          .distance((l) => 26 + 30 / l.peso)
          .strength((l) => Math.min(1, 0.25 + 0.15 * l.peso)),
      )
      .force('carga', forceManyBody<Ponto>().strength((d) => -12 - 9 * Math.sqrt(d.fontes.size)).distanceMax(320))
      .force('colisao', forceCollide<Ponto>().radius((d) => raio(d) + 1.5))
      .force('x', forceX<Ponto>(LARG / 2).strength(0.045))
      .force('y', forceY<Ponto>(ALT / 2).strength(0.06))
      .stop();
    const passos = Math.ceil(Math.log(sim.alphaMin()) / Math.log(1 - sim.alphaDecay()));
    for (let i = 0; i < passos; i++) sim.tick();
    return { pontos, porId, linhas };
  }, [fontesDoRecorte, peso, indice]);

  const sel = selecionado ? (rede.porId.get(selecionado) ?? null) : null;

  useEffect(() => {
    const p = new URLSearchParams();
    if (recorte !== 'todas') p.set('recorte', recorte);
    if (peso > 1) p.set('peso', String(peso));
    if (sel) p.set('no', sel.idno);
    const busca = p.toString();
    window.history.replaceState(null, '', busca ? `?${busca}` : window.location.pathname);
  }, [recorte, peso, sel]);

  // Zoom e arrasto direto no SVG, sem passar pelo React a cada movimento.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const z = criarZoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 8])
      .on('zoom', (ev) => camadaRef.current?.setAttribute('transform', ev.transform.toString()));
    zoomRef.current = z;
    select(svg).call(z);
    return () => {
      select(svg).on('.zoom', null);
    };
  }, []);

  const enquadrar = () => {
    const svg = svgRef.current;
    const z = zoomRef.current;
    if (!svg || !z || !rede.pontos.length) return;
    const xs = rede.pontos.map((p) => p.x ?? 0);
    const ys = rede.pontos.map((p) => p.y ?? 0);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const k = Math.min(4, 0.95 * Math.min(LARG / (x1 - x0 + 80), ALT / (y1 - y0 + 80)));
    select(svg).call(z.transform, zoomIdentity.translate(LARG / 2, ALT / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2));
  };
  useEffect(enquadrar, [rede]);

  const escalar = (fator: number) => {
    if (svgRef.current && zoomRef.current) select(svgRef.current).call(zoomRef.current.scaleBy, fator);
  };

  const vizinhos = sel ? sel.vizinhos : null;
  const destaques = sel
    ? [...sel.vizinhos.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 24)
        .map(([id]) => rede.porId.get(id)!)
    : [...rede.pontos].sort((a, b) => b.fontes.size - a.fontes.size).slice(0, 12);
  const procurar = (texto: string) => {
    const alvo = texto.trim().toLowerCase();
    if (!alvo) return;
    const achado =
      rede.pontos.find((p) => p.registro.titulo.toLowerCase() === alvo) ?? rede.pontos.find((p) => p.registro.titulo.toLowerCase().includes(alvo));
    if (achado) setSelecionado(achado.idno);
  };

  return (
    <section className="acervo">
      <Vistas base={base} atual="rede" />
      <header className="cabeca">
        <h1>Quem fez circular os periódicos</h1>
        <p className="meta">
          Cada ponto é um registro do banco. Uma linha liga um mediador (livraria, biblioteca, agente) a um periódico quando os dois
          aparecem na mesma fonte. Quanto maior o ponto, em mais fontes ele aparece. Clique num ponto para ver as fontes de cada
          ligação.
        </p>
      </header>

      <div className="acervo-recorte">
        <label>
          Procurar periódico ou mediador
          <input type="search" list="acervo-rede-nomes" placeholder="Ex.: Garnier" onChange={(e) => procurar(e.target.value)} />
          <datalist id="acervo-rede-nomes">
            {rede.pontos.map((p) => (
              <option key={p.idno} value={p.registro.titulo} />
            ))}
          </datalist>
        </label>
        <label>
          Fontes consideradas
          <select value={recorte} onChange={(e) => setRecorte(e.target.value)}>
            {CONFIG.analise.recortes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.rotulo}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ligação a partir de
          <select value={peso} onChange={(e) => setPeso(Number(e.target.value))}>
            {[1, 2, 3].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? 'fonte' : 'fontes'} em comum
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="acervo-legenda">
        {(['periodico', 'mediador', 'ambos'] as const).map((p) => (
          <span key={p}>
            <i style={{ background: COR[p], borderRadius: '50%' }} />
            {PAPEL[p]}
          </span>
        ))}
        <span>Tamanho do ponto: número de fontes</span>
      </div>

      <div className="acervo-rede">
        <div className="quadro">
          <svg ref={svgRef} viewBox={`0 0 ${LARG} ${ALT}`} role="img" aria-label="Rede de mediadores e periódicos" onClick={() => setSelecionado(null)}>
            <g ref={camadaRef}>
              <g>
                {rede.linhas.map((l, i) => {
                  const a = l.source as Ponto;
                  const b = l.target as Ponto;
                  const ligada = sel && (a === sel || b === sel);
                  return (
                    <line
                      key={i}
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={ligada ? 'var(--texto)' : 'var(--serie-aresta)'}
                      strokeOpacity={!sel ? 0.35 : ligada ? 0.75 : 0.05}
                      strokeWidth={Math.min(4, 0.6 + 0.5 * l.peso)}
                    />
                  );
                })}
              </g>
              <g>
                {rede.pontos.map((p) => {
                  const linhas = [PAPEL[p.papel], `${fmt(p.fontes.size)} fontes · ${fmt(p.vizinhos.size)} ligações`];
                  return (
                    <g
                      key={p.idno}
                      transform={`translate(${p.x},${p.y})`}
                      opacity={!vizinhos || p === sel || vizinhos.has(p.idno) ? 1 : 0.12}
                      style={{ cursor: 'pointer' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelecionado(p.idno);
                      }}
                      onPointerEnter={(e) => dica.mostrar(e, p.registro.titulo, linhas)}
                      onPointerMove={(e) => dica.mostrar(e, p.registro.titulo, linhas)}
                      onPointerLeave={dica.esconder}
                    >
                      <circle r={Math.max(raio(p) + 4, 9)} fill="transparent" />
                      <circle r={raio(p)} fill={COR[p.papel]} stroke={p === sel ? 'var(--texto)' : 'var(--painel)'} strokeWidth={2} />
                    </g>
                  );
                })}
              </g>
              <g className="rotulos" style={{ pointerEvents: 'none' }}>
                {[...destaques, ...(sel ? [sel] : [])].map((p) => (
                  <text key={p.idno} x={(p.x ?? 0) + raio(p) + 4} y={(p.y ?? 0) + 4} className={p === sel ? 'escolhido' : undefined}>
                    {p === sel ? p.registro.titulo : encurtar(p.registro.titulo)}
                  </text>
                ))}
              </g>
            </g>
          </svg>
          <div className="contagem">
            {fmt(rede.pontos.length)} registros · {fmt(rede.linhas.length)} ligações · {fmt(fontesDoRecorte.length)} fontes
          </div>
          <div className="zoom">
            <button type="button" aria-label="Aproximar" onClick={() => escalar(1.5)}>
              +
            </button>
            <button type="button" aria-label="Afastar" onClick={() => escalar(1 / 1.5)}>
              −
            </button>
            <button type="button" onClick={enquadrar}>
              Enquadrar
            </button>
          </div>
        </div>
        <aside className="lateral" aria-live="polite">
          {sel ? (
            <Escolhido ponto={sel} rede={rede} indice={indice} base={base} escolher={setSelecionado} />
          ) : (
            <Inicial pontos={rede.pontos} escolher={setSelecionado} />
          )}
        </aside>
      </div>

      <details className="acervo-tabela">
        <summary>Ver as {fmt(rede.linhas.length)} ligações como tabela</summary>
        <table>
          <thead>
            <tr>
              <th>Mediador</th>
              <th>Periódico</th>
              <th>Fontes em comum</th>
            </tr>
          </thead>
          <tbody>
            {[...rede.linhas]
              .sort((a, b) => b.peso - a.peso)
              .map((l, i) => (
                <tr key={i}>
                  <td>{(l.source as Ponto).registro.titulo}</td>
                  <td>{(l.target as Ponto).registro.titulo}</td>
                  <td className="n">{l.peso}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
      {dica.elemento}
    </section>
  );
}

function Inicial({ pontos, escolher }: { pontos: Ponto[]; escolher: (id: string) => void }) {
  const lista = (papel: 'mediador' | 'periodico') =>
    pontos
      .filter((p) => p.papel === papel || p.papel === 'ambos')
      .sort((a, b) => b.fontes.size - a.fontes.size)
      .slice(0, 8);
  return (
    <>
      <h2>Como ler</h2>
      <p>Clique num ponto, ou num nome abaixo, para ver com quem ele se liga e as fontes que sustentam cada ligação.</p>
      {(['mediador', 'periodico'] as const).map((papel) => (
        <div key={papel}>
          <h3>{papel === 'mediador' ? 'Mediadores em mais fontes' : 'Periódicos em mais fontes'}</h3>
          <ol className="lista">
            {lista(papel).map((p) => (
              <li key={p.idno}>
                <button type="button" onClick={() => escolher(p.idno)}>
                  {p.registro.titulo}
                </button>
                <span className="n">{fmt(p.fontes.size)} fontes</span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </>
  );
}

function Escolhido({
  ponto,
  rede,
  indice,
  base,
  escolher,
}: {
  ponto: Ponto;
  rede: { porId: Map<string, Ponto> };
  indice: Indice;
  base: string;
  escolher: (id: string | null) => void;
}) {
  const vizinhos = [...ponto.vizinhos.entries()].sort((a, b) => b[1] - a[1]);
  const fontes = [...ponto.fontes].map((id) => indice.porIdno.get(id)!).sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
  return (
    <>
      <button type="button" className="acervo-link" onClick={() => escolher(null)}>
        ← Visão geral
      </button>
      <h2>{ponto.registro.titulo}</h2>
      <p className="papel">
        <i style={{ background: COR[ponto.papel] }} />
        {PAPEL[ponto.papel]} · <a href={enderecoDe(base, ponto.registro)}>ver a ficha</a>
      </p>
      <h3>
        Ligado a {vizinhos.length} {ponto.papel === 'periodico' ? 'mediadores' : ponto.papel === 'mediador' ? 'periódicos' : 'registros'}
      </h3>
      <ol className="lista">
        {vizinhos.slice(0, 20).map(([id, n]) => (
          <li key={id}>
            <button type="button" onClick={() => escolher(id)}>
              {rede.porId.get(id)?.registro.titulo}
            </button>
            <span className="n">
              {n} {n === 1 ? 'fonte' : 'fontes'}
            </span>
          </li>
        ))}
      </ol>
      {vizinhos.length > 20 && <p className="n">e mais {vizinhos.length - 20}, na tabela abaixo da rede</p>}
      <h3>
        Aparece em {fontes.length} {fontes.length === 1 ? 'fonte' : 'fontes'}
      </h3>
      <ul className="lista">
        {fontes.slice(0, 30).map((f) => (
          <li key={f.idno}>
            <a href={enderecoDe(base, f)}>{f.titulo}</a>
          </li>
        ))}
      </ul>
      {fontes.length > 30 && <p className="n">e mais {fontes.length - 30} fontes</p>}
    </>
  );
}
