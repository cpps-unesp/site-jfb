import { useEffect, useState, type MouseEvent } from 'react';
import { CONFIG, type ItemFicha } from '../../acervo/config';
import { formatarValor, valoresDe, type Indice } from '../../acervo/dados';
import type { Registro } from '../../acervo/formato';
import { Selo, enderecoDe, rotuloTipo, ultimaConsulta } from './comum';

const LIGADOS_VISIVEIS = 30;

const distintivoDe = (r: Registro) => CONFIG.distintivo.map((c) => valoresDe(r, c)[0]).find(Boolean) ?? '';
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

// Ficha de um registro: só o que CONFIG.exibir lista para o tipo, na ordem dele
// (a mesma do site antigo). As imagens vêm no alto.
export default function Ficha({ indice, registro, base }: { indice: Indice; registro: Registro; base: string }) {
  const { dados, porIdno } = indice;
  const [abertos, setAbertos] = useState<Record<string, boolean>>({});
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    document.title = `${registro.titulo} · Jornais Franceses no Brasil`;
  }, [registro]);

  // Registros ligados por um código de relação, com o rótulo visto deste lado.
  const ligados = (codigo: string) => {
    const ligacoes = registro.ligacoes.filter((l) => l.codigo === codigo);
    const alvos = [...new Set(ligacoes.map((l) => porIdno.get(l.para)).filter((r): r is Registro => !!r))];
    return { rotulo: maiuscula(ligacoes[0]?.tipo ?? codigo), alvos: alvos.sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR')) };
  };

  const linha = (item: ItemFicha) => {
    if (typeof item === 'string') {
      if (item === 'subtitulo' || CONFIG.ocultos.includes(item)) return null;
      const valores = registro.campos[item];
      if (!valores?.length) return null;
      return (
        <div key={item}>
          <dt>{dados.campos[item]?.rotulo ?? item}</dt>
          {valores.map((v, i) => {
            const f = formatarValor(item, v, dados.campos);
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
      );
    }
    if ('arquivos' in item) {
      if (!registro.arquivos?.length) return null;
      return (
        <div key="arquivos">
          <dt>Arquivos</dt>
          {registro.arquivos.map((a, i) => {
            // A carga do JFB não guardou o nome original do arquivo: vale o título do registro.
            const extensao = a.arquivo.split('.').pop()?.toUpperCase() ?? '';
            const nome = a.nome || `${registro.titulo}${registro.arquivos!.length > 1 ? ` ${i + 1}` : ''} (${extensao})`;
            return (
              <dd key={a.arquivo}>
                <a href={CONFIG.imagens + a.arquivo} download>
                  {nome}
                </a>
              </dd>
            );
          })}
        </div>
      );
    }
    const { rotulo, alvos } = ligados(item.ligacao);
    if (!alvos.length) return null;
    const aberto = abertos[item.ligacao] || alvos.length <= LIGADOS_VISIVEIS;
    return (
      <div key={`ligacao-${item.ligacao}`}>
        <dt>{rotulo}</dt>
        <dd>
          <ul className="acervo-ligados">
            {(aberto ? alvos : alvos.slice(0, LIGADOS_VISIVEIS)).map((alvo) => (
              <li key={alvo.idno}>
                <a href={enderecoDe(base, alvo)}>{alvo.titulo}</a>
                <small>{[rotuloTipo(dados, alvo.tipo), distintivoDe(alvo)].filter(Boolean).join(' · ')}</small>
              </li>
            ))}
          </ul>
          {!aberto && (
            <button type="button" className="acervo-link" onClick={() => setAbertos((a) => ({ ...a, [item.ligacao]: true }))}>
              Ver todos ({alvos.length})
            </button>
          )}
        </dd>
      </div>
    );
  };

  const endereco = new URL(enderecoDe(base, registro), window.location.origin).toString();
  const referencia = `${registro.titulo}. ${rotuloTipo(dados, registro.tipo)}. ${CONFIG.citacao}. Disponível em: ${endereco}. Acesso em: ${new Date().toLocaleDateString('pt-BR')}.`;
  const copiar = () => {
    navigator.clipboard.writeText(referencia).then(
      () => setCopiado(true),
      (e: unknown) => console.error('acervo: não copiou a referência', e),
    );
  };
  // Volta à última consulta desta aba, com a busca e os filtros. Quando a página
  // anterior é essa mesma consulta, usa o "voltar" do navegador, que guarda a rolagem.
  // Antes, qualquer página do acervo como anterior (outra ficha, a Rede) ou uma aba
  // nova sem histórico fazia o botão ir para o lugar errado ou não fazer nada.
  const consulta = ultimaConsulta(base);
  const voltar = (e: MouseEvent) => {
    if (window.history.length > 1 && document.referrer === window.location.origin + consulta) {
      e.preventDefault();
      window.history.back();
    }
  };

  const mostraSubtitulo = (CONFIG.exibir[registro.tipo] ?? []).includes('subtitulo');

  return (
    <article className="acervo-ficha">
      <a className="acervo-voltar" href={consulta} onClick={voltar}>
        ← Voltar à consulta
      </a>
      <header className="cabeca">
        <Selo dados={dados} tipo={registro.tipo} />
        <h1>{registro.titulo}</h1>
        {mostraSubtitulo &&
          registro.campos.subtitulo?.map((s) => (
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

      <dl className="acervo-dados">{(CONFIG.exibir[registro.tipo] ?? []).map(linha)}</dl>

      {CONFIG.mostrarCitacao && (
        <section className="acervo-citar">
          <h2>Como citar</h2>
          <p>{referencia}</p>
          <button type="button" className="acervo-mais" onClick={copiar}>
            {copiado ? 'Referência copiada' : 'Copiar referência'}
          </button>
        </section>
      )}
    </article>
  );
}
