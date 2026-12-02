import { useEffect, useState } from 'react';
import { CONFIG } from '../../acervo/config';
import { idnoDe, indexar, type Indice } from '../../acervo/dados';
import type { Exportacao } from '../../acervo/formato';
import Consulta from './Consulta';
import Ficha from './Ficha';
import Panorama from './Panorama';
import Rede from './Rede';

interface Props {
  lang: string;
  // O que vem depois de /<idioma>/acervo/: vazio na consulta, "rede", "panorama"
  // ou o registro ("fonte/404") na ficha.
  caminho: string;
}

// Interface pública do acervo. Os dados vêm da exportação do CollectiveAccess,
// servida como arquivo estático: o site não consulta o banco.
export default function Acervo({ lang, caminho }: Props) {
  const [indice, setIndice] = useState<Indice | null>(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let ativo = true;
    fetch(CONFIG.dados)
      .then((resposta) => {
        if (!resposta.ok) throw new Error(`HTTP ${resposta.status} em ${CONFIG.dados}`);
        return resposta.json() as Promise<Exportacao>;
      })
      .then((dados) => {
        if (ativo) setIndice(indexar(dados, CONFIG));
      })
      .catch((e: unknown) => {
        console.error('acervo: os dados não carregaram', e);
        if (ativo) setErro(true);
      });
    return () => {
      ativo = false;
    };
  }, []);

  const base = `/${lang}/acervo`;
  if (erro) return <p className="acervo-aviso">Não foi possível carregar o acervo. Recarregue a página.</p>;
  if (!indice) return <p className="acervo-aviso" aria-live="polite">Carregando o acervo…</p>;
  if (!caminho) return <Consulta indice={indice} base={base} />;
  if (caminho === 'rede') return <Rede indice={indice} base={base} />;
  if (caminho === 'panorama') return <Panorama indice={indice} base={base} />;

  const registro = indice.porIdno.get(idnoDe(caminho, CONFIG));
  if (!registro) {
    return (
      <section>
        <h1>Registro não encontrado</h1>
        <p>
          O endereço pode estar errado, ou o registro deixou de ser público. <a href={base}>Voltar à consulta</a>.
        </p>
      </section>
    );
  }
  return <Ficha indice={indice} registro={registro} base={base} />;
}
