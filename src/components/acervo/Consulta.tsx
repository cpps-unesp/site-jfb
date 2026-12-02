import { useEffect, useMemo, useState } from 'react';
import { CONFIG } from '../../acervo/config';
import { destacar, trechoDe, voceQuisDizer, type Pedaco } from '../../acervo/busca';
import { buscar, consultar, contarFaceta, contarTipos, titulosLigados, visivel, type Indice, type Ordem, type Pedido } from '../../acervo/dados';
import { Selo, Vistas, enderecoDe, lembrarConsulta, resumoDe } from './comum';

const POR_VEZ = 50;
const VALORES_VISIVEIS = 8;
const ORDENS: [Ordem, string][] = [
  ['relevancia', 'Relevância'],
  ['titulo', 'Título (A–Z)'],
  ['tipo', 'Tipo de registro'],
];

function Marcado({ pedacos }: { pedacos: Pedaco[] }) {
  return (
    <>
      {pedacos.map((p, i) => (p.marcado ? <mark key={i}>{p.texto}</mark> : <span key={i}>{p.texto}</span>))}
    </>
  );
}

// O pedido fica no endereço (?q=garnier&tipo=fonte&cidade=Paris), para a busca
// sobreviver ao "voltar" da ficha e poder ser compartilhada.
function lerPedido(): Pedido {
  const p = new URLSearchParams(window.location.search);
  const filtros: Record<string, string[]> = {};
  for (const f of CONFIG.facetas) filtros[f.id] = p.getAll(f.id);
  return { termo: p.get('q') ?? '', tipo: p.get('tipo'), filtros };
}

function lerOrdem(): Ordem | null {
  const o = new URLSearchParams(window.location.search).get('ordem');
  return ORDENS.some(([id]) => id === o) ? (o as Ordem) : null;
}

function gravarPedido(pedido: Pedido, ordem: Ordem | null) {
  const p = new URLSearchParams();
  if (pedido.termo) p.set('q', pedido.termo);
  if (ordem) p.set('ordem', ordem);
  if (pedido.tipo) p.set('tipo', pedido.tipo);
  for (const [faceta, valores] of Object.entries(pedido.filtros)) valores.forEach((v) => p.append(faceta, v));
  const busca = p.toString();
  window.history.replaceState(null, '', busca ? `?${busca}` : window.location.pathname);
  lembrarConsulta(window.location.pathname + window.location.search);
}

export default function Consulta({ indice, base }: { indice: Indice; base: string }) {
  const [pedido, setPedido] = useState<Pedido>(lerPedido);
  // Sem escolha, a ordem é por relevância quando há texto e por tipo quando não há.
  const [ordemEscolhida, setOrdem] = useState<Ordem | null>(lerOrdem);
  const [mostrar, setMostrar] = useState(POR_VEZ);
  const [abertas, setAbertas] = useState<Record<string, boolean>>({});
  const { dados, porIdno } = indice;

  useEffect(() => {
    gravarPedido(pedido, ordemEscolhida);
    setMostrar(POR_VEZ);
  }, [pedido, ordemEscolhida]);

  const achados = useMemo(() => consultar(indice, pedido.termo), [indice, pedido.termo]);
  const ordem: Ordem = ordemEscolhida ?? (achados ? 'relevancia' : 'tipo');
  const sugestao = useMemo(
    () => (achados ? voceQuisDizer(indice.busca, pedido.termo, achados) : null),
    [indice, pedido.termo, achados],
  );
  const resultados = useMemo(
    () => buscar(indice, pedido, achados, CONFIG.tipos.map((t) => t.id), ordem),
    [indice, pedido, achados, ordem],
  );
  const porTipo = useMemo(() => contarTipos(indice, pedido, achados), [indice, pedido, achados]);
  const facetas = useMemo(
    () => CONFIG.facetas.map((f) => ({ ...f, valores: contarFaceta(indice, pedido, achados, f.id) })).filter((f) => f.valores.length > 1),
    [indice, pedido, achados],
  );
  const algumFiltro = Object.values(pedido.filtros).some((v) => v.length);
  const total = [...porTipo.values()].reduce((a, b) => a + b, 0);

  const alternar = (faceta: string, valor: string) =>
    setPedido((p) => {
      const atual = p.filtros[faceta] ?? [];
      const novo = atual.includes(valor) ? atual.filter((v) => v !== valor) : [...atual, valor];
      return { ...p, filtros: { ...p.filtros, [faceta]: novo } };
    });
  const limpar = () => setPedido((p) => ({ ...p, filtros: Object.fromEntries(CONFIG.facetas.map((f) => [f.id, []])) }));

  return (
    <section className="acervo">
      <Vistas base={base} atual="consulta" />
      <header className="cabeca">
        <h1>{CONFIG.nome}</h1>
        <p className="meta">
          {dados.registros.length.toLocaleString('pt-BR')} registros públicos, exportados do CollectiveAccess em{' '}
          {new Date(dados.gerado_em).toLocaleDateString('pt-BR')}.
        </p>
      </header>

      <form className="acervo-busca" role="search" onSubmit={(e) => e.preventDefault()}>
        <input
          type="search"
          value={pedido.termo}
          onChange={(e) => setPedido((p) => ({ ...p, termo: e.target.value }))}
          placeholder="Buscar periódico, pessoa, livraria, cidade…"
          aria-label="Buscar no acervo"
          autoComplete="off"
        />
      </form>
      {sugestao && (
        <p className="acervo-sugestao">
          Você quis dizer{' '}
          <button type="button" className="acervo-link" onClick={() => setPedido((p) => ({ ...p, termo: sugestao }))}>
            {sugestao}
          </button>
          ?
        </p>
      )}

      <div className="acervo-abas" role="group" aria-label="Tipo de registro">
        <button type="button" aria-pressed={!pedido.tipo} onClick={() => setPedido((p) => ({ ...p, tipo: null }))}>
          Tudo <span className="n">{total}</span>
        </button>
        {CONFIG.tipos
          .filter((t) => porTipo.get(t.id))
          .map((t) => (
            <button
              type="button"
              key={t.id}
              aria-pressed={pedido.tipo === t.id}
              onClick={() => setPedido((p) => ({ ...p, tipo: p.tipo === t.id ? null : t.id }))}
            >
              {t.plural} <span className="n">{porTipo.get(t.id)}</span>
            </button>
          ))}
      </div>

      <div className="acervo-grade">
        <aside className="acervo-filtros" aria-label="Filtros">
          {facetas.map((f) => {
            const escolhidos = pedido.filtros[f.id] ?? [];
            const aberta = abertas[f.id];
            // Os escolhidos ficam à vista mesmo fora dos primeiros da lista.
            const visiveis = aberta
              ? f.valores
              : f.valores.filter(([v], i) => i < VALORES_VISIVEIS || escolhidos.includes(v));
            return (
              <fieldset key={f.id}>
                <legend>{f.rotulo}</legend>
                {visiveis.map(([valor, n]) => (
                  <label key={valor}>
                    <input type="checkbox" checked={escolhidos.includes(valor)} onChange={() => alternar(f.id, valor)} />
                    <span>{valor}</span>
                    <span className="n">{n}</span>
                  </label>
                ))}
                {f.valores.length > VALORES_VISIVEIS && (
                  <button type="button" className="acervo-link" onClick={() => setAbertas((a) => ({ ...a, [f.id]: !aberta }))}>
                    {aberta ? 'Mostrar menos' : `Ver todos (${f.valores.length})`}
                  </button>
                )}
              </fieldset>
            );
          })}
          {algumFiltro && (
            <button type="button" className="acervo-link" onClick={limpar}>
              Limpar filtros
            </button>
          )}
        </aside>

        <section aria-live="polite">
          <div className="acervo-contagem">
            <p className="meta">
              {resultados.length.toLocaleString('pt-BR')} {resultados.length === 1 ? 'registro' : 'registros'}
            </p>
            <label>
              Ordenar por{' '}
              <select value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)}>
                {ORDENS.filter(([id]) => id !== 'relevancia' || achados).map(([id, rotulo]) => (
                  <option key={id} value={id}>
                    {rotulo}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {resultados.length === 0 ? (
            <p className="acervo-aviso">Nada encontrado. Tente outra palavra ou limpe os filtros.</p>
          ) : (
            <ul className="acervo-resultados">
              {resultados.slice(0, mostrar).map((r) => {
                const imagem = r.imagens[0];
                const termos = achados?.get(r.idno)?.termos ?? [];
                const trecho = termos.length ? trechoDe(r, termos, dados.campos, titulosLigados(r, porIdno, CONFIG), [...CONFIG.ocultos, ...Object.keys(r.campos).filter((c) => !visivel(CONFIG, r.tipo, c))]) : null;
                return (
                  <li key={r.idno}>
                    {imagem ? (
                      <img src={CONFIG.imagens + (imagem.miniatura ?? imagem.arquivo)} alt="" loading="lazy" width={72} height={72} />
                    ) : (
                      <span className="acervo-sem-imagem" aria-hidden="true" />
                    )}
                    <div>
                      <a className="acervo-nome" href={enderecoDe(base, r)}>
                        <Marcado pedacos={destacar(r.titulo, termos)} />
                      </a>
                      <Selo dados={dados} tipo={r.tipo} />
                      <p>{resumoDe(r, porIdno)}</p>
                      {trecho && (
                        <p className="acervo-trecho">
                          <span className="rotulo">{trecho.rotulo}:</span> <Marcado pedacos={trecho.pedacos} />
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {resultados.length > mostrar && (
            <button type="button" className="acervo-mais" onClick={() => setMostrar((m) => m + POR_VEZ)}>
              Mostrar mais ({(resultados.length - mostrar).toLocaleString('pt-BR')} restantes)
            </button>
          )}
        </section>
      </div>
    </section>
  );
}
