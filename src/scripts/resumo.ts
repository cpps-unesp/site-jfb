// Preenche, no navegador, os blocos que mostram os números do banco
// (public/static/acervo/resumo.json, gerado por acervo/preparar.py): números,
// "explorar por", periódicos mais citados e a parede de capas. Os blocos vêm com
// `hidden` do servidor e só aparecem se o resumo carregar; sem ele, a página
// continua inteira, só sem esses blocos.

type Imagem = { arquivo: string; miniatura: string; largura: number; altura: number };
type Periodico = { idno: string; titulo: string; papel: string; fontes: number; imagem: Imagem | null };
type Valor = { valor: string; registros: number; idno?: string; nome?: string };
type Resumo = {
  registros: number;
  relacoes: number;
  com_imagem: number;
  por_tipo: Record<string, { total: number }>;
  mais_citados: Periodico[];
  periodicos_com_imagem: Periodico[];
  facetas?: Record<string, Valor[]>;
};

const ARQUIVO = '/static/acervo/resumo.json';
const IMAGENS = '/static/acervo/imagens/';
const PREFIXO = 'jfb.';

const local = document.documentElement.lang || 'pt-BR';
const numero = (n: number) => n.toLocaleString(local);

// Node.appendChild, e não Element.append: os tipos do Worker (Cloudflare) redefinem
// Element.append para o HTMLRewriter.
function acrescentar(pai: Node, ...filhos: (Node | string)[]): void {
  for (const f of filhos) pai.appendChild(typeof f === 'string' ? document.createTextNode(f) : f);
}

function criar<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<Record<string, string>> = {},
  ...filhos: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (v !== undefined) el.setAttribute(k, v);
  acrescentar(el, ...filhos);
  return el;
}

const leitor = (texto: string) => criar('span', { class: 'visivel-leitor' }, texto);

// jfb.entidade.2317 -> /pt/acervo/entidade/2317 (como caminhoDe, em src/acervo/dados.ts).
function fichaDe(base: string, idno: string): string {
  const resto = idno.startsWith(PREFIXO) ? idno.slice(PREFIXO.length) : idno;
  return `${base}/${resto.split('.').map(encodeURIComponent).join('/')}`;
}

function filtro(base: string, faceta: string, valor: string): string {
  return `${base}?${new URLSearchParams({ [faceta]: valor })}`;
}

function preencherNumeros(bloco: HTMLElement, r: Resumo): boolean {
  const valores: Record<string, number | undefined> = {
    registros: r.registros,
    relacoes: r.relacoes,
    com_imagem: r.com_imagem,
  };
  for (const [tipo, { total }] of Object.entries(r.por_tipo)) valores[`tipo:${tipo}`] = total;
  for (const el of bloco.querySelectorAll<HTMLElement>('[data-n]')) {
    const n = valores[el.dataset.n ?? ''];
    if (typeof n === 'number') el.textContent = numero(n);
    else el.closest<HTMLElement>('[data-n-item]')?.setAttribute('hidden', '');
  }
  return typeof r.registros === 'number';
}

function preencherExplorar(bloco: HTMLElement, r: Resumo): boolean {
  const base = bloco.dataset.base ?? '/pt/acervo';
  const unidade = bloco.dataset.unidade ?? '';
  const facetas = r.facetas;
  if (!facetas) return false;
  for (const lista of bloco.querySelectorAll<HTMLElement>('[data-faceta]')) {
    const faceta = lista.dataset.faceta ?? '';
    const valores = facetas[faceta] ?? [];
    const limite = Number(lista.dataset.limite) || valores.length;
    if (faceta === 'decada') {
      acrescentar(lista, ...linhaDoTempo(valores, base, unidade));
    } else if (faceta === 'acervo') {
      for (const v of valores.slice(0, limite)) {
        acrescentar(
          lista,
          criar(
            'li',
            {},
            criar('a', { href: filtro(base, 'acervo', v.valor) }, criar('strong', {}, v.valor), ' ', criar('span', {}, v.nome ?? ''), ' ', criar('span', { class: 'n' }, numero(v.registros), leitor(` ${unidade}`))),
          ),
        );
      }
    } else {
      for (const v of valores.slice(0, limite)) {
        acrescentar(lista, criar('li', {}, criar('a', { href: filtro(base, faceta, v.valor) }, v.valor, ' ', criar('span', { class: 'n' }, numero(v.registros), leitor(` ${unidade}`)))));
      }
    }
    if (!lista.children.length) lista.closest('section')?.setAttribute('hidden', '');
  }
  return true;
}

// Décadas em colunas (ou linhas, no celular), de ponta a ponta: a década sem
// registro aparece vazia, para o desenho não esconder o buraco.
function linhaDoTempo(valores: Valor[], base: string, unidade: string): HTMLElement[] {
  const porInicio = new Map<number, Valor>();
  for (const v of valores) {
    const inicio = Number(v.valor.slice(0, 4));
    if (Number.isFinite(inicio)) porInicio.set(inicio, v);
  }
  if (!porInicio.size) return [];
  const inicios = [...porInicio.keys()];
  const [primeira, ultima] = [Math.min(...inicios), Math.max(...inicios)];
  const maior = Math.max(...valores.map((v) => v.registros));
  const itens: HTMLElement[] = [];
  for (let d = primeira; d <= ultima; d += 10) {
    const v = porInicio.get(d);
    const n = v?.registros ?? 0;
    const conteudo = [
      criar('span', { class: 'lt-barra', 'aria-hidden': 'true' }),
      criar('span', { class: 'lt-ano' }, String(d), leitor(`–${d + 9}`)),
      criar('span', { class: 'lt-n' }, numero(n), leitor(` ${unidade}`)),
    ];
    const li = criar('li', { style: `--v:${(n / maior).toFixed(3)}`, class: n ? '' : 'vazio' });
    acrescentar(li, v ? criar('a', { href: filtro(base, 'decada', v.valor) }, ...conteudo) : criar('span', {}, ...conteudo));
    itens.push(li);
  }
  return itens;
}

function preencherPeriodicos(bloco: HTMLElement, r: Resumo): boolean {
  const base = bloco.dataset.base ?? '/pt/acervo';
  const um = bloco.dataset.fontes1 ?? '';
  const varios = bloco.dataset.fontesN ?? '';
  const citado = (n: number) => (n === 1 ? um : varios.replace('9999', numero(n)));

  const galeria = bloco.querySelector<HTMLElement>('[data-lista="galeria"]');
  const periodicos = r.periodicos_com_imagem ?? [];
  if (galeria) {
    const limite = Number(galeria.dataset.limite) || periodicos.length;
    periodicos.slice(0, limite).forEach((p, i) => {
      if (!p.imagem) return;
      const grande = i === 0;
      const img = criar('img', {
        src: IMAGENS + (grande ? p.imagem.arquivo : p.imagem.miniatura),
        alt: '',
        loading: grande ? 'eager' : 'lazy',
        decoding: 'async',
        width: String(grande ? p.imagem.largura : Math.round((p.imagem.largura / p.imagem.altura) * 400)),
        height: String(grande ? p.imagem.altura : 400),
      });
      acrescentar(
        galeria,
        criar(
          'li',
          { class: grande ? 'galeria-destaque' : '' },
          criar('a', { href: fichaDe(base, p.idno) }, criar('span', { class: 'galeria-moldura' }, img), criar('span', { class: 'galeria-titulo' }, p.titulo), criar('span', { class: 'galeria-meta' }, [p.papel, p.fontes ? citado(p.fontes) : ''].filter(Boolean).join(' · '))),
        ),
      );
    });
  }

  const citados = bloco.querySelector<HTMLElement>('[data-lista="citados"]');
  const mais = r.mais_citados ?? [];
  if (citados && mais.length) {
    const maior = Math.max(...mais.map((p) => p.fontes));
    for (const p of mais) {
      acrescentar(
        citados,
        criar(
          'li',
          { style: `--v:${(p.fontes / maior).toFixed(3)}` },
          criar('a', { href: fichaDe(base, p.idno) }, p.titulo),
          criar('span', { class: 'citados-meta' }, [p.papel, citado(p.fontes)].filter(Boolean).join(' · ')),
          criar('span', { class: 'citados-barra', 'aria-hidden': 'true' }),
        ),
      );
    }
  }

  const papeis = bloco.querySelector<HTMLElement>('[data-lista="papeis"]');
  if (papeis) {
    const contagem = new Map((r.facetas?.papel ?? []).map((v) => [v.valor, v.registros]));
    for (const valor of (papeis.dataset.valores ?? '').split('|')) {
      const n = contagem.get(valor);
      if (n) acrescentar(papeis, criar('a', { href: filtro(base, 'papel', valor) }, valor, ' ', criar('span', { class: 'n' }, numero(n))));
    }
    if (!papeis.children.length) papeis.closest('p')?.setAttribute('hidden', '');
  }
  return !!galeria?.children.length || !!citados?.children.length;
}

const PREENCHER: Record<string, (bloco: HTMLElement, r: Resumo) => boolean> = {
  numeros: preencherNumeros,
  explorar: preencherExplorar,
  periodicos: preencherPeriodicos,
};

async function iniciar() {
  const blocos = [...document.querySelectorAll<HTMLElement>('[data-resumo]')];
  if (!blocos.length) return;
  let resumo: Resumo;
  try {
    const resposta = await fetch(ARQUIVO);
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status} em ${ARQUIVO}`);
    resumo = (await resposta.json()) as Resumo;
  } catch (erro) {
    console.warn('resumo do banco não carregou; os blocos com números ficam escondidos', erro);
    return;
  }
  for (const bloco of blocos) {
    try {
      if (!PREENCHER[bloco.dataset.resumo ?? '']?.(bloco, resumo)) continue;
    } catch (erro) {
      console.warn(`bloco ${bloco.dataset.resumo} do resumo não montou`, erro);
      continue;
    }
    bloco.hidden = false;
    // O capítulo que depende do resumo aparece junto, e o seu atalho na barra de capítulos.
    const capitulo = bloco.closest<HTMLElement>('[data-depende-resumo]');
    if (capitulo) {
      capitulo.hidden = false;
      document.querySelectorAll<HTMLElement>(`[data-atalho="${capitulo.id}"]`).forEach((a) => (a.hidden = false));
    }
  }
  document.dispatchEvent(new CustomEvent('resumo:pronto'));
}

iniciar();
