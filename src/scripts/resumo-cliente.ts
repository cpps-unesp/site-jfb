// Lê o resumo.json no navegador e preenche os números marcados na página:
//   <span data-num="por_tipo.fonte.total"></span>  -> 221 (no formato do idioma)
//   <small data-texto="por_tipo.pessoa.rotulo"></small> -> Pessoa
// Os blocos com data-resumo começam escondidos e só aparecem quando os números
// chegam; se o arquivo falhar, continuam escondidos e o resto da página funciona.
import { ehResumo, type Resumo } from '../lib/resumo';

const ENDERECO = '/static/acervo/resumo.json';

let promessa: Promise<Resumo | null> | null = null;

export function carregarResumo(): Promise<Resumo | null> {
  promessa ??= fetch(ENDERECO)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} em ${ENDERECO}`);
      return r.json() as Promise<unknown>;
    })
    .then((dados) => {
      if (!ehResumo(dados)) throw new Error(`${ENDERECO} sem os campos esperados`);
      return dados;
    })
    .catch((e: unknown) => {
      console.error('página inicial: os números do banco não carregaram', e);
      return null;
    });
  return promessa;
}

function valorEm(obj: unknown, caminho: string): unknown {
  return caminho.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), obj);
}

export function preencherNumeros(r: Resumo, locale: string, raiz: ParentNode = document): void {
  raiz.querySelectorAll<HTMLElement>('[data-num]').forEach((el) => {
    const v = valorEm(r, el.dataset.num ?? '');
    if (typeof v === 'number') el.textContent = v.toLocaleString(locale);
  });
  raiz.querySelectorAll<HTMLElement>('[data-texto]').forEach((el) => {
    const v = valorEm(r, el.dataset.texto ?? '');
    if (typeof v === 'string') el.textContent = v;
  });
  raiz.querySelectorAll<HTMLElement>('[data-resumo]').forEach((el) => el.removeAttribute('hidden'));
}

// Atalho para montar elementos sem innerHTML (os títulos vêm do banco).
type Filho = Node | string | null | undefined | false;
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  atributos: Record<string, string | number | boolean | undefined> = {},
  ...filhos: Filho[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(atributos)) {
    if (v === undefined || v === false) continue;
    if (k === 'class') e.className = String(v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const f of filhos) if (f) e.appendChild(typeof f === 'string' ? document.createTextNode(f) : f);
  return e;
}
