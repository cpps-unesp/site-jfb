import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { CONFIG } from '../../acervo/config';
import { formatarValor, valoresDe, type Indice } from '../../acervo/dados';
import type { Registro } from '../../acervo/formato';
import { Selo, enderecoDe, rotuloTipo } from './comum';

const LIGADOS_VISIVEIS = 30;

const distintivoDe = (r: Registro) => CONFIG.distintivo.map((c) => valoresDe(r, c)[0]).find(Boolean) ?? '';

// Ficha de um registro: campos, imagens, ligações agrupadas pelo tipo da relação
// (como o perfil do CollectiveAccess as nomeia) e a referência para citar.
export default function Ficha({ indice, registro, base }: { indice: Indice; registro: Registro; base: string }) {
  const { dados, porIdno } = indice;
  const [abertos, setAbertos] = useState<Record<string, boolean>>({});
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    document.title = `${registro.titulo} · Jornais Franceses no Brasil`;
  }, [registro]);

  const campos = Object.entries(registro.campos).filter(([c]) => !CONFIG.ocultos.includes(c) && c !== 'subtitulo');
  const grupos = useMemo(() => {
    const porTipo = new Map<string, Registro[]>();
    for (const l of registro.ligacoes) {
      const alvo = porIdno.get(l.para);
      if (!alvo) continue;
      const lista = porTipo.get(l.tipo) ?? [];
      if (!lista.includes(alvo)) lista.push(alvo);
      porTipo.set(l.tipo, lista);
    }
    return [...porTipo.entries()].map(([tipo, lista]) => [tipo, lista.sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'))] as const);
  }, [registro, porIdno]);

  const endereco = new URL(enderecoDe(base, registro), window.location.origin).toString();
  const referencia = `${registro.titulo}. ${rotuloTipo(dados, registro.tipo)}. ${CONFIG.citacao}. Disponível em: ${endereco}. Acesso em: ${new Date().toLocaleDateString('pt-BR')}.`;
  const copiar = () => {
    navigator.clipboard.writeText(referencia).then(
      () => setCopiado(true),
      (e: unknown) => console.error('acervo: não copiou a referência', e),
    );
  };
  const voltar = (e: MouseEvent) => {
    // Volta para a busca como ela estava, quando se chegou por ela.
    if (document.referrer.startsWith(window.location.origin + base)) {
      e.preventDefault();
      window.history.back();
    }
  };

  return (
    <article className="acervo-ficha">
      <a className="acervo-voltar" href={base} onClick={voltar}>
        ← Voltar à consulta
      </a>
      <header className="cabeca">
        <Selo dados={dados} tipo={registro.tipo} />
        <h1>{registro.titulo}</h1>
        {registro.campos.subtitulo?.map((s) => (
          <p className="sub" key={String(s)}>
            {String(s)}
          </p>
        ))}
      </header>

      {registro.imagens.length > 0 && (
        <div className="acervo-imagens">
          {registro.imagens.map((img) => (
            <figure key={img.arquivo}>
              <a href={CONFIG.imagens + img.arquivo}>
                <img
                  src={CONFIG.imagens + img.arquivo}
                  alt={img.legenda || registro.titulo}
                  width={img.largura || undefined}
                  height={img.altura || undefined}
                  loading="lazy"
                />
              </a>
              {img.legenda && img.legenda !== registro.titulo && <figcaption>{img.legenda}</figcaption>}
            </figure>
          ))}
        </div>
      )}

      {campos.length > 0 && (
        <dl className="acervo-dados">
          {campos.map(([campo, valores]) => (
            <div key={campo}>
              <dt>{dados.campos[campo]?.rotulo ?? campo}</dt>
              {valores.map((v, i) => {
                const f = formatarValor(campo, v, dados.campos);
                return (
                  <dd key={i}>
                    {f.link ? (
                      <a href={f.link} rel="noopener">
                        {f.texto}
                      </a>
                    ) : (
                      f.texto
                    )}
                  </dd>
                );
              })}
            </div>
          ))}
        </dl>
      )}

      {grupos.map(([tipo, lista]) => {
        const aberto = abertos[tipo] || lista.length <= LIGADOS_VISIVEIS;
        return (
          <section className="acervo-ligacoes" key={tipo}>
            <h2>
              {tipo[0].toUpperCase() + tipo.slice(1)} <span className="n">{lista.length}</span>
            </h2>
            <ul>
              {(aberto ? lista : lista.slice(0, LIGADOS_VISIVEIS)).map((alvo) => (
                <li key={alvo.idno}>
                  <a href={enderecoDe(base, alvo)}>{alvo.titulo}</a>
                  <small>{[rotuloTipo(dados, alvo.tipo), distintivoDe(alvo)].filter(Boolean).join(' · ')}</small>
                </li>
              ))}
            </ul>
            {!aberto && (
              <button type="button" className="acervo-link" onClick={() => setAbertos((a) => ({ ...a, [tipo]: true }))}>
                Ver todos ({lista.length})
              </button>
            )}
          </section>
        );
      })}

      <section className="acervo-citar">
        <h2>Como citar</h2>
        <p>{referencia}</p>
        <button type="button" className="acervo-mais" onClick={copiar}>
          {copiado ? 'Referência copiada' : 'Copiar referência'}
        </button>
      </section>
      <p className="meta">
        Registro {registro.idno} no CollectiveAccess · dados de {new Date(dados.gerado_em).toLocaleDateString('pt-BR')}
      </p>
    </article>
  );
}
