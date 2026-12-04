// Página inicial e página do banco: o carrossel de destaques e os blocos que vêm do
// resumo do banco (/static/acervo/resumo.json): periódicos com capa, "explorar por",
// números. Os blocos com data-resumo começam escondidos e só aparecem se o resumo
// carregar; o carrossel funciona com os destaques do CMS mesmo sem ele.

interface Imagem {
  arquivo: string;
  miniatura: string;
  largura: number;
  altura: number;
}
interface Periodico {
  idno: string;
  titulo: string;
  papel: string;
  fontes: number;
  imagem: Imagem | null;
}
interface Contagem {
  valor: string;
  registros: number;
  nome?: string;
}
interface Resumo {
  registros: number;
  por_tipo: Record<string, { total: number; rotulo: string }>;
  relacoes: number;
  com_imagem: number;
  mais_citados: Periodico[];
  // Só os periódicos (Jornal, Revista, Almanaque); o mais_citados traz também editoras.
  periodicos_mais_citados?: Periodico[];
  periodicos_com_imagem: Periodico[];
  explorar?: {
    tipos_de_fonte: Contagem[];
    cidades_das_fontes: Contagem[];
    acervos_das_fontes: Contagem[];
    periodicos: Contagem[];
    fontes_por_decada: { decada: number; fontes: number }[];
  };
}
interface Textos {
  base: string;
  imagens: string;
  prefixo: string;
  resumo: string;
  locale: string;
  slide: string;
  posicao: string;
  periodicoDoAcervo: string;
  verFicha: string;
  citadoEm: [string, string];
  nFontes: [string, string];
  decada: [string, string];
  // Papéis do banco (Jornal, Revista...) no idioma da página; fora do português, o que
  // não estiver aqui não aparece.
  papeis: Record<string, string> | null;
}

const PAPEIS_DE_PERIODICO = ['Jornal', 'Revista', 'Almanaque'];

function papelDe(p: Periodico, t: Textos): string {
  return t.papeis ? (t.papeis[p.papel] ?? '') : p.papel;
}

// Quantos periódicos com capa entram no carrossel, antes dos destaques do CMS.
const NO_CARROSSEL = 5;

function plural([um, varios]: [string, string], n: number, locale: string): string {
  return n === 1 ? um : varios.replace('{n}', n.toLocaleString(locale));
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...filhos: (Node | string)[]) {
  const e: HTMLElementTagNameMap[K] = Object.assign(document.createElement(tag), props);
  // appendChild, e não append: os tipos do Worker (@cloudflare/workers-types) trocam o
  // append do DOM pelo do HTMLRewriter.
  for (const f of filhos) e.appendChild(typeof f === 'string' ? document.createTextNode(f) : f);
  return e;
}

function oculto<T extends HTMLElement>(e: T): T {
  e.setAttribute('aria-hidden', 'true');
  return e;
}

// jfb.entidade.2317 -> /pt/acervo/entidade/2317 (o mesmo de caminhoDe, em src/acervo/dados.ts).
function fichaDe(idno: string, t: Textos): string {
  const sem = idno.startsWith(t.prefixo) ? idno.slice(t.prefixo.length) : idno;
  return `${t.base}/${sem.split('.').map(encodeURIComponent).join('/')}`;
}

function consulta(t: Textos, tipo: string, filtro: string, valor: string): string {
  return `${t.base}?${new URLSearchParams({ tipo, [filtro]: valor })}`;
}

// ---------- carrossel ----------

interface Vitrine {
  acrescentar: (slides: HTMLElement[]) => void;
}

function iniciarVitrine(raiz: HTMLElement, t: Textos): Vitrine | null {
  const trilho = raiz.querySelector<HTMLElement>('[data-trilho]');
  const anterior = raiz.querySelector<HTMLButtonElement>('[data-anterior]');
  const proximo = raiz.querySelector<HTMLButtonElement>('[data-proximo]');
  const saida = raiz.querySelector<HTMLElement>('[data-posicao]');
  const indice = raiz.querySelector<HTMLOListElement>('[data-indice]');
  if (!trilho || !anterior || !proximo || !saida || !indice) return null;
  const posicao: HTMLElement = saida;
  const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');
  let atual = 0;
  let mexeu = false;
  const slides = () => [...trilho.children] as HTMLElement[];

  function marcar(i: number, anunciar: boolean) {
    const todos = slides();
    atual = Math.max(0, Math.min(i, todos.length - 1));
    todos.forEach((s, k) => {
      s.inert = k !== atual;
      s.setAttribute('aria-label', t.posicao.replace('{n}', String(k + 1)).replace('{total}', String(todos.length)));
    });
    const texto = t.posicao.replace('{n}', String(atual + 1)).replace('{total}', String(todos.length));
    // Só anuncia o que a pessoa pediu; a troca silenciosa (ao montar) não fala.
    posicao.setAttribute('aria-live', anunciar ? 'polite' : 'off');
    posicao.textContent = texto;
    // aria-disabled, e não disabled: o botão desabilitado perderia o foco de quem está nele.
    anterior!.setAttribute('aria-disabled', String(atual === 0));
    proximo!.setAttribute('aria-disabled', String(atual >= todos.length - 1));
    indice!.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-current', String(k === atual)));
    raiz.toggleAttribute('data-um-so', todos.length < 2);
    raiz.toggleAttribute('data-vazio', todos.length === 0);
  }

  function ir(i: number) {
    mexeu = true;
    const destino = Math.max(0, Math.min(i, slides().length - 1));
    trilho!.scrollTo({ left: destino * trilho!.clientWidth, behavior: semMovimento.matches ? 'auto' : 'smooth' });
    marcar(destino, true);
  }

  function montarIndice() {
    indice!.replaceChildren(
      ...slides().map((s, k) => {
        const titulo = s.querySelector('.vitrine-titulo')?.textContent ?? '';
        const b = el('button', { type: 'button', title: titulo }, oculto(el('span', {}, String(k + 1).padStart(2, '0'))), el('span', { className: 'visivel-leitor' }, titulo));
        b.addEventListener('click', () => ir(k));
        return el('li', {}, b);
      }),
    );
  }

  const desabilitado = (b: HTMLElement) => b.getAttribute('aria-disabled') === 'true';
  anterior.addEventListener('click', () => desabilitado(anterior) || ir(atual - 1));
  proximo.addEventListener('click', () => desabilitado(proximo) || ir(atual + 1));
  trilho.addEventListener('keydown', (e) => {
    const destino = { ArrowLeft: atual - 1, ArrowRight: atual + 1, Home: 0, End: slides().length - 1 }[e.key];
    if (destino === undefined || e.target !== trilho) return;
    e.preventDefault();
    ir(destino);
  });
  // Arrastar com o dedo ou rolar com o trackpad também troca o destaque.
  let espera = 0;
  trilho.addEventListener(
    'scroll',
    () => {
      window.clearTimeout(espera);
      espera = window.setTimeout(() => {
        const i = Math.round(trilho.scrollLeft / Math.max(1, trilho.clientWidth));
        if (i !== atual) {
          mexeu = true;
          marcar(i, false);
        }
      }, 120);
    },
    { passive: true },
  );
  window.addEventListener('resize', () => trilho.scrollTo({ left: atual * trilho.clientWidth }));
  raiz.setAttribute('data-pronto', '');
  montarIndice();
  marcar(0, false);

  return {
    // Os periódicos chegam depois (do resumo): entram no começo se a pessoa ainda não
    // mexeu no carrossel, e no fim se já mexeu, para nada trocar debaixo dos olhos dela.
    acrescentar(novos) {
      if (!novos.length) return;
      const antes = !mexeu && atual === 0 ? trilho.firstElementChild : null;
      for (const n of novos) trilho.insertBefore(n, antes);
      montarIndice();
      marcar(atual, false);
      if (!mexeu) trilho.scrollTo({ left: 0 });
    },
  };
}

function slidePeriodico(p: Periodico, t: Textos): HTMLElement {
  const img = p.imagem!;
  const slide = el(
    'div',
    { className: 'vitrine-slide' },
    el(
      'figure',
      { className: 'vitrine-imagem vitrine-capa' },
      // alt vazio: o título vem logo ao lado.
      el('img', { src: t.imagens + img.arquivo, alt: '', width: img.largura, height: img.altura, loading: 'lazy', decoding: 'async' }),
    ),
    el(
      'div',
      { className: 'vitrine-texto' },
      el('p', { className: 'vitrine-tipo' }, [t.periodicoDoAcervo, papelDe(p, t)].filter(Boolean).join(' · ')),
      el('h3', { className: 'vitrine-titulo' }, p.titulo),
      el('p', { className: 'vitrine-linha' }, plural(t.citadoEm, p.fontes, t.locale)),
      el('a', { className: 'botao botao-claro', href: fichaDe(p.idno, t) }, t.verFicha, el('span', { className: 'visivel-leitor' }, `: ${p.titulo}`)),
    ),
  );
  slide.setAttribute('role', 'group');
  slide.setAttribute('aria-roledescription', t.slide);
  return slide;
}

// ---------- blocos do resumo ----------

function preencherGaleria(r: Resumo, t: Textos) {
  const galeria = document.querySelector<HTMLOListElement>('[data-galeria]');
  const limite = Number(galeria?.dataset.limite) || undefined;
  galeria?.replaceChildren(
    ...r.periodicos_com_imagem
      .filter((p) => p.imagem)
      .slice(0, limite)
      .map((p) =>
        el(
          'li',
          {},
          el(
            'a',
            { href: fichaDe(p.idno, t) },
            el(
              'span',
              { className: 'galeria-capa' },
              el('img', { src: t.imagens + p.imagem!.miniatura, alt: '', width: p.imagem!.largura, height: p.imagem!.altura, loading: 'lazy', decoding: 'async' }),
            ),
            el('span', { className: 'galeria-titulo' }, p.titulo),
            el('span', { className: 'galeria-meta' }, [papelDe(p, t), plural(t.nFontes, p.fontes, t.locale)].filter(Boolean).join(' · ')),
          ),
        ),
      ),
  );
  const ranking = document.querySelector<HTMLOListElement>('[data-ranking]');
  const periodicos = r.periodicos_mais_citados ?? r.mais_citados.filter((p) => PAPEIS_DE_PERIODICO.includes(p.papel));
  const maximo = Math.max(1, ...periodicos.map((p) => p.fontes));
  ranking?.replaceChildren(
    ...periodicos.map((p) => {
      const barra = el('span', { className: 'ranking-barra' });
      barra.style.setProperty('--v', String(p.fontes / maximo));
      return el(
        'li',
        {},
        el('a', { href: fichaDe(p.idno, t) }, p.titulo),
        el('span', { className: 'ranking-meta' }, [papelDe(p, t), plural(t.nFontes, p.fontes, t.locale)].filter(Boolean).join(' · ')),
        barra,
      );
    }),
  );
}

function preencherExplorar(r: Resumo, t: Textos) {
  if (!r.explorar) return false;
  const ex = r.explorar;
  document.querySelectorAll<HTMLUListElement>('[data-lista]').forEach((ul) => {
    const lista = ex[ul.dataset.lista as keyof typeof ex] as Contagem[] | undefined;
    if (!Array.isArray(lista)) return;
    const limite = Number(ul.dataset.limite) || lista.length;
    ul.replaceChildren(
      ...lista.slice(0, limite).map((c) =>
        el(
          'li',
          {},
          el(
            'a',
            { href: consulta(t, ul.dataset.tipo ?? '', ul.dataset.filtro ?? '', c.valor) },
            el(
              'span',
              { className: 'entrada-nome' },
              // Os papéis (Jornal, Revista...) vão traduzidos; o filtro usa o valor do banco.
              (ul.dataset.lista === 'periodicos' && t.papeis?.[c.valor]) || c.valor,
              ...(c.nome ? [el('small', {}, c.nome)] : []),
            ),
            el('span', { className: 'entrada-n' }, c.registros.toLocaleString(t.locale)),
          ),
        ),
      ),
    );
  });
  const decadas = document.querySelector<HTMLOListElement>('[data-decadas]');
  const maximo = Math.max(1, ...ex.fontes_por_decada.map((d) => d.fontes));
  decadas?.replaceChildren(
    ...ex.fontes_por_decada.map(({ decada, fontes }) => {
      const barra = el('span', { className: 'decada-barra' });
      barra.style.setProperty('--v', String(fontes / maximo));
      const rotulo = plural(t.decada, fontes, t.locale).replace('{d}', String(decada)).replace('{f}', String(decada + 9));
      return el(
        'li',
        {},
        el(
          'a',
          { href: `${t.base}/panorama?${new URLSearchParams({ de: String(decada), ate: String(decada) })}` },
          oculto(el('span', { className: 'decada-n' }, fontes.toLocaleString(t.locale))),
          barra,
          oculto(el('span', { className: 'decada-ano' }, String(decada))),
          el('span', { className: 'visivel-leitor' }, rotulo),
        ),
      );
    }),
  );
  return true;
}

function preencherNumeros(r: Resumo, t: Textos) {
  const total = (tipo: string) => r.por_tipo[tipo]?.total ?? 0;
  const valores: Record<string, number> = {
    fonte: total('fonte'),
    suporte: total('suporte'),
    organizacao: total('organizacao'),
    pessoa: total('pessoa'),
    acervo: total('acervo'),
    registros: r.registros,
    relacoes: r.relacoes,
    com_imagem: r.com_imagem,
  };
  document.querySelectorAll<HTMLElement>('[data-numero]').forEach((dd) => {
    const v = valores[dd.dataset.numero ?? ''];
    if (v !== undefined) dd.textContent = v.toLocaleString(t.locale);
  });
}

export function iniciarPortal() {
  const fonte = document.getElementById('resumo-textos');
  if (!fonte) return;
  const t = JSON.parse(fonte.textContent ?? '{}') as Textos;
  const raizVitrine = document.querySelector<HTMLElement>('[data-vitrine]');
  const vitrine = raizVitrine ? iniciarVitrine(raizVitrine, t) : null;

  fetch(t.resumo)
    .then((resposta) => {
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status} em ${t.resumo}`);
      return resposta.json() as Promise<Resumo>;
    })
    .then((r) => {
      preencherGaleria(r, t);
      preencherNumeros(r, t);
      const temExplorar = preencherExplorar(r, t);
      vitrine?.acrescentar(r.periodicos_com_imagem.filter((p) => p.imagem).slice(0, NO_CARROSSEL).map((p) => slidePeriodico(p, t)));
      document.querySelectorAll<HTMLElement>('[data-resumo]').forEach((bloco) => {
        if (bloco.classList.contains('explorar-grade') && !temExplorar) return;
        bloco.hidden = false;
      });
    })
    .catch((e: unknown) => {
      // Os blocos do banco ficam escondidos; o resto da página segue.
      console.error('resumo do banco: não carregou', e);
    });
}
