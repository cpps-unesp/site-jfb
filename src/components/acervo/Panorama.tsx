import { useEffect, useMemo, useState } from 'react';
import { fontesDe, type FonteAnalise } from '../../acervo/analise';
import { CONFIG } from '../../acervo/config';
import type { Indice } from '../../acervo/dados';
import { Vistas, enderecoDe, rotuloTipo, useDica, useLargura } from './comum';

// Panorama: o conjunto das fontes em números e no tempo. Clicar numa barra filtra
// todos os gráficos; o recorte fica no endereço.

interface Recorte {
  tipo: string;
  cidade: string;
  de: string;
  ate: string;
}
type Filtro = keyof Recorte | 'periodo';

const CHAVES: (keyof Recorte)[] = ['tipo', 'cidade', 'de', 'ate'];
const fmt = (n: number) => n.toLocaleString('pt-BR');

function lerRecorte(): Recorte {
  const p = new URLSearchParams(window.location.search);
  return { tipo: p.get('tipo') ?? '', cidade: p.get('cidade') ?? '', de: p.get('de') ?? '', ate: p.get('ate') ?? '' };
}

function passa(f: FonteAnalise, r: Recorte, ignorar?: Filtro): boolean {
  if (ignorar !== 'tipo' && r.tipo && f.tipo !== r.tipo) return false;
  if (ignorar !== 'cidade' && r.cidade && f.cidade !== r.cidade) return false;
  if (ignorar !== 'periodo' && (r.de || r.ate)) {
    if (!f.ano) return false;
    if (r.de && f.ano < Number(r.de)) return false;
    if (r.ate && f.ano > Number(r.ate) + 9) return false;
  }
  return true;
}

function contar(lista: FonteAnalise[], chave: (f: FonteAnalise) => string | string[]): [string, number][] {
  const m = new Map<string, number>();
  for (const f of lista) for (const k of ([] as string[]).concat(chave(f))) if (k) m.set(k, (m.get(k) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'));
}

export default function Panorama({ indice, base }: { indice: Indice; base: string }) {
  const { dados, porIdno } = indice;
  const fontes = useMemo(() => fontesDe(indice, CONFIG), [indice]);
  const [recorte, setRecorte] = useState<Recorte>(lerRecorte);
  const dica = useDica();
  const titulo = (idno: string) => porIdno.get(idno)?.titulo ?? idno;

  useEffect(() => {
    const p = new URLSearchParams();
    for (const k of CHAVES) if (recorte[k]) p.set(k, recorte[k]);
    const busca = p.toString();
    window.history.replaceState(null, '', busca ? `?${busca}` : window.location.pathname);
  }, [recorte]);

  const lista = useMemo(() => fontes.filter((f) => passa(f, recorte)), [fontes, recorte]);
  const decadas = useMemo(() => {
    const anos = fontes.map((f) => f.ano).filter((a): a is number => a !== null);
    if (!anos.length) return [];
    const inicio = Math.floor(Math.min(...anos) / 10) * 10;
    const fim = Math.floor(Math.max(...anos) / 10) * 10;
    return Array.from({ length: (fim - inicio) / 10 + 1 }, (_, i) => inicio + i * 10);
  }, [fontes]);
  const alternar = (k: keyof Recorte, v: string) => setRecorte((r) => ({ ...r, [k]: r[k] === v ? '' : v }));

  const anos = lista.map((f) => f.ano).filter((a): a is number => a !== null);
  const numeros: [string, string, string][] = [
    ['Fontes', fmt(lista.length), `de ${fmt(fontes.length)} no banco`],
    ['Periódicos citados', fmt(new Set(lista.flatMap((f) => f.citados)).size), 'nas fontes do recorte'],
    ['Mediadores', fmt(new Set(lista.flatMap((f) => f.mediadores)).size), 'livrarias, bibliotecas, pessoas'],
    ['Acervos', fmt(new Set(lista.flatMap((f) => f.acervos)).size), 'onde as fontes estão'],
    ['Anos das fontes', anos.length ? `${Math.min(...anos)}–${Math.max(...anos)}` : '—', `${fmt(anos.length)} fontes com ano`],
  ];

  const opcoes = (k: 'tipo' | 'cidade') => contar(fontes, (f) => f[k]);
  const algum = CHAVES.some((k) => recorte[k]);

  return (
    <section className="acervo">
      <Vistas base={base} atual="panorama" />
      <header className="cabeca">
        <h1>O que o banco conta, em números e no tempo</h1>
        <p className="meta">
          As {fmt(fontes.length)} fontes do banco: quando foram publicadas, quais periódicos citam, por quais mediadores e em que
          acervos estão. O ano de uma fonte é o do volume em que ela foi encontrada. Clique numa barra para filtrar.
        </p>
      </header>

      <div className="acervo-recorte">
        {(['tipo', 'cidade'] as const).map((k) => (
          <label key={k}>
            {k === 'tipo' ? 'Tipo de fonte' : 'Cidade'}
            <select value={recorte[k]} onChange={(e) => setRecorte((r) => ({ ...r, [k]: e.target.value }))}>
              <option value="">{k === 'tipo' ? 'Todos os tipos' : 'Todas as cidades'}</option>
              {opcoes(k).map(([v, n]) => (
                <option key={v} value={v}>{`${v} (${n})`}</option>
              ))}
            </select>
          </label>
        ))}
        {(['de', 'ate'] as const).map((k) => (
          <label key={k}>
            {k === 'de' ? 'De' : 'Até'}
            <select value={recorte[k]} onChange={(e) => setRecorte((r) => ({ ...r, [k]: e.target.value }))}>
              <option value="">{k === 'de' ? 'Início' : 'Fim'}</option>
              {decadas.map((d) => (
                <option key={d} value={String(d)}>
                  {k === 'de' ? d : d + 9}
                </option>
              ))}
            </select>
          </label>
        ))}
        {algum && (
          <button type="button" className="acervo-link" onClick={() => setRecorte({ tipo: '', cidade: '', de: '', ate: '' })}>
            Limpar filtros
          </button>
        )}
      </div>

      <div className="acervo-numeros" aria-label="Números do recorte">
        {numeros.map(([rotulo, valor, sub]) => (
          <div key={rotulo}>
            <div className="rot">{rotulo}</div>
            <div className="val">{valor}</div>
            <div className="sub">{sub}</div>
          </div>
        ))}
      </div>

      <div className="acervo-cartoes">
        <section className="acervo-cartao largo">
          <h2>Fontes por década</h2>
          <Decadas
            fontes={fontes.filter((f) => passa(f, recorte, 'periodo'))}
            decadas={decadas}
            recorte={recorte}
            escolher={(d) =>
              setRecorte((r) => (r.de === String(d) && r.ate === String(d) ? { ...r, de: '', ate: '' } : { ...r, de: String(d), ate: String(d) }))
            }
            dica={dica}
          />
        </section>

        <section className="acervo-cartao largo">
          <h2>Quando cada periódico aparece nas fontes</h2>
          <p className="sub">
            Os 15 periódicos citados em mais fontes do recorte. Cada ponto é um ano com pelo menos uma fonte que o cita; a faixa
            clara é o período gravado no cadastro do periódico.
          </p>
          <Periodicos lista={lista} indice={indice} base={base} dica={dica} />
        </section>

        <Barras
          titulo="Tipo de fonte"
          linhas={contar(fontes.filter((f) => passa(f, recorte, 'tipo')), (f) => f.tipo).map(([k, v]) => ({ k, v }))}
          cor="var(--serie-fonte)"
          ativo={recorte.tipo}
          clicar={(k) => alternar('tipo', k)}
        />
        <Barras
          titulo="Cidade da fonte"
          linhas={contar(fontes.filter((f) => passa(f, recorte, 'cidade')), (f) => f.cidade).map(([k, v]) => ({ k, v }))}
          cor="var(--serie-fonte)"
          ativo={recorte.cidade}
          clicar={(k) => alternar('cidade', k)}
        />
        <Barras
          titulo="Mediadores em mais fontes"
          linhas={contar(lista, (f) => f.mediadores)
            .slice(0, 10)
            .map(([k, v]) => ({ k: titulo(k), v, href: enderecoDe(base, porIdno.get(k)!) }))}
          cor="var(--serie-mediador)"
        />
        <Barras
          titulo="Onde estão as fontes"
          linhas={contar(lista, (f) => f.acervos)
            .slice(0, 10)
            .map(([k, v]) => ({ k: titulo(k), v, href: enderecoDe(base, porIdno.get(k)!) }))}
          cor="var(--serie-fonte)"
        />
        <Barras
          titulo="O banco por tipo de registro"
          linhas={CONFIG.tipos
            .map((t) => ({ k: rotuloTipo(dados, t.id), v: dados.registros.filter((r) => r.tipo === t.id).length }))
            .filter((l) => l.v)}
          cor="var(--serie-fonte)"
        />
      </div>
      {dica.elemento}
    </section>
  );
}

type UsoDica = ReturnType<typeof useDica>;

function Decadas({
  fontes,
  decadas,
  recorte,
  escolher,
  dica,
}: {
  fontes: FonteAnalise[];
  decadas: number[];
  recorte: Recorte;
  escolher: (d: number) => void;
  dica: UsoDica;
}) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const por = new Map(decadas.map((d) => [d, 0]));
  for (const f of fontes) if (f.ano) por.set(Math.floor(f.ano / 10) * 10, (por.get(Math.floor(f.ano / 10) * 10) ?? 0) + 1);
  const semAno = fontes.filter((f) => !f.ano).length;
  const W = Math.max(300, largura);
  const H = 210;
  const m = { l: 32, r: 6, t: 12, b: 26 };
  const max = Math.max(4, ...por.values());
  const passo = max <= 8 ? 2 : max <= 20 ? 5 : max <= 50 ? 10 : 20;
  const topo = Math.ceil(max / passo) * passo;
  const y = (v: number) => m.t + (H - m.t - m.b) * (1 - v / topo);
  const banda = (W - m.l - m.r) / Math.max(1, decadas.length);
  const larguraBarra = Math.min(26, banda * 0.6);
  const cada = Math.max(1, Math.ceil(44 / banda));
  const dentro = (d: number) => (!recorte.de || d >= Number(recorte.de)) && (!recorte.ate || d <= Number(recorte.ate));
  const marcas = Array.from({ length: topo / passo + 1 }, (_, i) => i * passo);

  return (
    <div ref={ref}>
      {semAno > 0 && (
        <p className="sub">
          {semAno === 1 ? '1 fonte do recorte não tem ano e fica' : `${fmt(semAno)} fontes do recorte não têm ano e ficam`} fora do gráfico.
        </p>
      )}
      {largura > 0 && (
        <svg viewBox={`0 0 ${W} ${H}`} height={H} role="img" aria-label="Fontes por década" className="acervo-grafico">
          {marcas.map((v) => (
            <g key={v}>
              <line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke={v === 0 ? 'var(--eixo)' : 'var(--grade)'} />
              <text x={m.l - 6} y={y(v) + 4} textAnchor="end" className="tick">
                {v}
              </text>
            </g>
          ))}
          {decadas.map((d, i) => {
            const n = por.get(d) ?? 0;
            const cx = m.l + banda * (i + 0.5);
            const x0 = cx - larguraBarra / 2;
            const y0 = y(n);
            const r = Math.min(4, y(0) - y0, larguraBarra / 2);
            const linhas = [`${fmt(n)} ${n === 1 ? 'fonte' : 'fontes'}`];
            return (
              <g
                key={d}
                tabIndex={0}
                role="button"
                aria-label={`Década de ${d}: ${n} fontes`}
                style={{ cursor: 'pointer' }}
                onClick={() => escolher(d)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), escolher(d))}
                onPointerEnter={(e) => dica.mostrar(e, `Década de ${d}`, linhas)}
                onPointerMove={(e) => dica.mostrar(e, `Década de ${d}`, linhas)}
                onPointerLeave={dica.esconder}
                onFocus={(e) => dica.mostrar(e, `Década de ${d}`, linhas)}
                onBlur={dica.esconder}
              >
                <rect x={cx - banda / 2} y={m.t} width={banda} height={H - m.t - m.b} fill="transparent" />
                {n > 0 && (
                  <path
                    d={`M${x0},${y(0)} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + larguraBarra - r} Q${x0 + larguraBarra},${y0} ${x0 + larguraBarra},${y0 + r} V${y(0)} Z`}
                    fill={(recorte.de || recorte.ate) && !dentro(d) ? 'var(--serie-apagada)' : 'var(--serie-fonte)'}
                  />
                )}
                {i % cada === 0 && (
                  <text x={cx} y={H - 8} textAnchor="middle" className="tick">
                    {d}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      <details className="acervo-tabela">
        <summary>Ver como tabela</summary>
        <table>
          <thead>
            <tr>
              <th>Década</th>
              <th>Fontes</th>
            </tr>
          </thead>
          <tbody>
            {decadas.map((d) => (
              <tr key={d}>
                <td>{`${d}–${d + 9}`}</td>
                <td className="n">{por.get(d) ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

function periodoDe(texto: string | undefined): [number, number] | null {
  const anos = (texto ?? '').match(/\b(1[5-9]\d{2}|20\d{2})\b/g)?.map(Number);
  return anos?.length ? [Math.min(...anos), Math.max(...anos)] : null;
}

function Periodicos({ lista, indice, base, dica }: { lista: FonteAnalise[]; indice: Indice; base: string; dica: UsoDica }) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const por = new Map<string, FonteAnalise[]>();
  for (const f of lista) for (const p of f.citados) por.set(p, [...(por.get(p) ?? []), f]);
  const top = [...por.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 15);
  const todosAnos = lista.map((f) => f.ano).filter((a): a is number => a !== null);
  if (!top.length || !todosAnos.length) return <p className="sub">Nenhuma fonte deste recorte cita periódicos.</p>;
  const inicio = Math.floor(Math.min(...todosAnos) / 10) * 10;
  const fim = Math.ceil((Math.max(...todosAnos) + 1) / 10) * 10;
  const W = Math.max(160, largura);
  const x = (a: number) => ((Math.min(fim, Math.max(inicio, a)) - inicio) / Math.max(1, fim - inicio)) * W;
  const passo = fim - inicio > 80 ? 20 : 10;
  const marcas = Array.from({ length: Math.floor((fim - inicio) / passo) + 1 }, (_, i) => inicio + i * passo);

  return (
    <div className="acervo-faixas">
      <div className="acervo-faixa eixo">
        <span />
        <div ref={ref}>
          {largura > 0 && (
            <svg viewBox={`0 0 ${W} 18`} height={18} aria-hidden="true">
              {marcas.map((a) => (
                <text key={a} x={x(a)} y={13} textAnchor={a === inicio ? 'start' : a === fim ? 'end' : 'middle'} className="tick">
                  {a}
                </text>
              ))}
            </svg>
          )}
        </div>
        <span className="valor">fontes</span>
      </div>
      {top.map(([idno, fs]) => {
        const r = indice.porIdno.get(idno)!;
        const periodo = periodoDe(r.campos.data_entidade?.[0] as string | undefined);
        const porAno = new Map<number, FonteAnalise[]>();
        for (const f of fs) if (f.ano) porAno.set(f.ano, [...(porAno.get(f.ano) ?? []), f]);
        return (
          <div className="acervo-faixa" key={idno}>
            <a className="nome" href={enderecoDe(base, r)} title={r.titulo}>
              {r.titulo}
            </a>
            {largura > 0 ? (
              <svg viewBox={`0 0 ${W} 22`} height={22} role="img" aria-label={`${r.titulo}: citado em ${fs.length} fontes`}>
                {marcas.map((a) => (
                  <line key={a} x1={x(a)} x2={x(a)} y1={0} y2={22} stroke="var(--grade)" />
                ))}
                {periodo && (
                  <rect x={x(periodo[0]) - 2} y={7} width={Math.max(4, x(periodo[1]) - x(periodo[0]) + 4)} height={8} rx={4} fill="var(--serie-periodo)" />
                )}
                {[...porAno.entries()].map(([ano, doAno]) => {
                  const linhas = [`${doAno.length} ${doAno.length === 1 ? 'fonte cita' : 'fontes citam'} neste ano`, ...doAno.slice(0, 5).map((f) => f.titulo)];
                  return (
                    <g
                      key={ano}
                      tabIndex={0}
                      onPointerEnter={(e) => dica.mostrar(e, `${r.titulo}, ${ano}`, linhas)}
                      onPointerMove={(e) => dica.mostrar(e, `${r.titulo}, ${ano}`, linhas)}
                      onPointerLeave={dica.esconder}
                      onFocus={(e) => dica.mostrar(e, `${r.titulo}, ${ano}`, linhas)}
                      onBlur={dica.esconder}
                    >
                      <circle cx={x(ano)} cy={11} r={11} fill="transparent" />
                      <circle cx={x(ano)} cy={11} r={doAno.length > 1 ? 5.5 : 4} fill="var(--serie-periodico)" stroke="var(--painel)" strokeWidth={2} />
                    </g>
                  );
                })}
              </svg>
            ) : (
              <span />
            )}
            <span className="valor">{fmt(fs.length)}</span>
          </div>
        );
      })}
      <div className="acervo-legenda">
        <span>
          <i style={{ background: 'var(--serie-periodico)', borderRadius: '50%' }} />
          Ano de uma fonte que cita o periódico
        </span>
        <span>
          <i style={{ background: 'var(--serie-periodo)' }} />
          Período no cadastro
        </span>
      </div>
    </div>
  );
}

function Barras({
  titulo,
  linhas,
  cor,
  ativo,
  clicar,
}: {
  titulo: string;
  linhas: { k: string; v: number; href?: string }[];
  cor: string;
  ativo?: string;
  clicar?: (k: string) => void;
}) {
  const max = Math.max(1, ...linhas.map((l) => l.v));
  return (
    <section className="acervo-cartao">
      <h2>{titulo}</h2>
      {clicar && <p className="sub">Clique para filtrar; clique de novo para soltar.</p>}
      {linhas.length === 0 && <p className="sub">Nada neste recorte.</p>}
      <div className="acervo-barras">
        {linhas.map((l) => {
          const preenchimento = (
            <>
              <span className="nome">{l.k}</span>
              <span className="trilho">
                <span className="cheio" style={{ width: `${(100 * l.v) / max}%`, background: ativo && ativo !== l.k ? 'var(--serie-apagada)' : cor }} />
              </span>
              <span className="valor">{fmt(l.v)}</span>
            </>
          );
          if (clicar)
            return (
              <button type="button" key={l.k} className="barra" aria-pressed={ativo === l.k} onClick={() => clicar(l.k)}>
                {preenchimento}
              </button>
            );
          if (l.href)
            return (
              <a key={l.k} className="barra" href={l.href}>
                {preenchimento}
              </a>
            );
          return (
            <div key={l.k} className="barra">
              {preenchimento}
            </div>
          );
        })}
      </div>
    </section>
  );
}
