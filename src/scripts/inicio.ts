// Página inicial: o gráfico da capa, os números, os periódicos e os percursos
// ("Explorar por"), montados no navegador a partir do resumo.json. Cada bloco só
// aparece depois que os dados chegam; sem eles, a página fica com o texto, a
// busca e os links.
import { ehIdioma, LOCALE, textos, type Idioma, type Textos } from '../lib/i18n';
import {
  CATEGORIAS,
  colunasDoTempo,
  consultaDe,
  fichaDe,
  imagemDe,
  pico,
  proporcao,
  tiposDa,
  totaisDaLegenda,
  categoriaDe,
  type Categoria,
  type ColunaTempo,
  type Periodico,
  type Resumo,
} from '../lib/resumo';
import { ativarCarrossel } from './carrossel';
import { carregarResumo, el, preencherNumeros } from './resumo-cliente';

const PAPEIS_PERIODICO = ['Jornal', 'Revista', 'Almanaque'];

function idiomaDaPagina(): Idioma {
  const codigo = document.documentElement.lang.slice(0, 2);
  return ehIdioma(codigo) ? codigo : 'pt';
}

function rotuloCategoria(c: Categoria, t: Textos): string {
  return { imprensa: t.catImprensa, comercio: t.catComercio, biblioteca: t.catBiblioteca, outros: t.outrosTipos }[c];
}

function consultaCategoria(c: Categoria, lang: Idioma): string {
  return consultaDe(lang, [['tipo', 'fonte'], ...tiposDa(c).map((v): [string, string] => ['papel', v])]);
}

// ---------- As fontes no tempo (capa) ----------

function desenharTempo(r: Resumo, t: Textos, lang: Idioma, locale: string) {
  const figura = document.querySelector<HTMLElement>('[data-tempo]');
  if (!figura) return;
  const colunas = colunasDoTempo(r);
  const maior = pico(colunas);
  if (!colunas.length || !maior) return;
  const fmt = (n: number) => n.toLocaleString(locale);
  const total = colunas.reduce((s, c) => s + c.total, 0);
  const deAte = (d: number) => `${d}–${d + 9}`;

  figura
    .querySelector('[data-tempo-descricao]')
    ?.replaceChildren(t.tempoDescricao(total, r.fontes_no_tempo.primeiro_ano ?? colunas[0].decada, r.fontes_no_tempo.ultimo_ano ?? maior.decada, deAte(maior.decada), maior.total));
  // A fonte sem ano não entra no gráfico, mas entra na legenda e na consulta: o aviso fica à vista.
  const nota = figura.querySelector<HTMLElement>('[data-tempo-nota]');
  if (nota && r.fontes_no_tempo.sem_ano) {
    nota.replaceChildren(t.tempoSemAno(r.fontes_no_tempo.sem_ano));
    nota.removeAttribute('hidden');
  }

  // Legenda: cada grupo leva à consulta com as fontes daquele tipo, e o número ao lado
  // é o que a consulta abre (todas as fontes do grupo, com ou sem ano).
  const somas = Object.fromEntries(CATEGORIAS.map((c) => [c, colunas.reduce((s, col) => s + col.porCategoria[c], 0)])) as Record<Categoria, number>;
  const naLegenda = totaisDaLegenda(r);
  figura.querySelector('[data-tempo-legenda]')?.replaceChildren(
    ...CATEGORIAS.filter((c) => somas[c] > 0 || naLegenda[c] > 0).map((c) =>
      el(
        'li',
        {},
        c === 'outros'
          ? el('span', { class: 'legenda-item' }, el('i', { class: `amostra cat-${c}`, 'aria-hidden': 'true' }), rotuloCategoria(c, t), el('span', { class: 'n' }, fmt(naLegenda[c])))
          : el('a', { class: 'legenda-item', href: consultaCategoria(c, lang) }, el('i', { class: `amostra cat-${c}`, 'aria-hidden': 'true' }), rotuloCategoria(c, t), el('span', { class: 'n' }, fmt(naLegenda[c]))),
      ),
    ),
  );

  const leitura = figura.querySelector<HTMLElement>('[data-tempo-leitura]');
  const explicar = (c: ColunaTempo) =>
    `${deAte(c.decada)} · ${t.fontes(c.total)}` +
    (c.total
      ? ` — ${CATEGORIAS.filter((k) => c.porCategoria[k])
          .map((k) => `${rotuloCategoria(k, t)} (${fmt(c.porCategoria[k])})`)
          .join(' · ')}`
      : '');
  const padrao = () => leitura?.replaceChildren(explicar(maior));

  const lista = figura.querySelector<HTMLElement>('[data-tempo-colunas]');
  // O número de colunas dá a largura mínima do gráfico (site.css): abaixo dela, ele rola de lado.
  lista?.style.setProperty('--colunas', String(colunas.length));
  lista?.replaceChildren(
    ...colunas.map((c) => {
      const quadrados = CATEGORIAS.flatMap((k) => Array.from({ length: c.porCategoria[k] }, () => el('i', { class: `q cat-${k}` })));
      const link = el(
        'a',
        { class: 'tempo-link', href: `/${lang}/acervo/panorama?de=${c.decada}&ate=${c.decada}` },
        el('span', { class: 'tempo-total', 'aria-hidden': 'true' }, c.total ? fmt(c.total) : ''),
        el('span', { class: 'tempo-pilha', 'aria-hidden': 'true' }, ...quadrados),
        el('span', { class: 'tempo-rotulo', 'aria-hidden': 'true' }, String(c.decada)),
        el('span', { class: 'visivel-leitor' }, `${explicar(c)}. ${t.tempoAbrir(c.decada, c.decada + 9)}`),
      );
      link.addEventListener('mouseenter', () => leitura?.replaceChildren(explicar(c)));
      link.addEventListener('focus', () => leitura?.replaceChildren(explicar(c)));
      link.addEventListener('mouseleave', padrao);
      link.addEventListener('blur', padrao);
      return el('li', { class: c === maior ? 'tempo-col tempo-pico' : 'tempo-col' }, link);
    }),
  );
  padrao();

  // A mesma informação em tabela, para quem não vê o gráfico.
  const usadas = CATEGORIAS.filter((c) => somas[c] > 0);
  figura.querySelector('[data-tempo-tabela]')?.replaceChildren(
    el('caption', { class: 'visivel-leitor' }, t.tempoTitulo),
    el(
      'thead',
      {},
      el('tr', {}, el('th', { scope: 'col' }, t.decada), ...usadas.map((c) => el('th', { scope: 'col' }, rotuloCategoria(c, t))), el('th', { scope: 'col' }, t.total)),
    ),
    el(
      'tbody',
      {},
      ...colunas.map((c) =>
        el('tr', {}, el('th', { scope: 'row' }, deAte(c.decada)), ...usadas.map((k) => el('td', {}, fmt(c.porCategoria[k]))), el('td', {}, fmt(c.total))),
      ),
    ),
  );
}

// ---------- Barras ("Explorar por" e "Os mais citados") ----------

interface Linha {
  rotulo: string;
  detalhe?: string;
  href: string;
  n: number;
  cor: string;
  posicao?: number;
}

function barras(linhas: Linha[], locale: string): HTMLElement[] {
  const maximo = Math.max(...linhas.map((l) => l.n), 0);
  return linhas.map((l) =>
    el(
      'li',
      {},
      el(
        'a',
        { class: 'barra', href: l.href },
        l.posicao !== undefined && el('span', { class: 'barra-posicao', 'aria-hidden': 'true' }, String(l.posicao).padStart(2, '0')),
        el('span', { class: 'barra-nome' }, l.rotulo, l.detalhe ? el('small', {}, l.detalhe) : null),
        el('span', { class: 'barra-trilho', 'aria-hidden': 'true' }, el('span', { class: `barra-cheia ${l.cor}`, style: `width: ${proporcao(l.n, maximo)}%` })),
        el('span', { class: 'barra-valor' }, l.n.toLocaleString(locale)),
      ),
    ),
  );
}

// ---------- Os periódicos ----------

function metaDe(p: Periodico): string {
  return [p.papel, p.datas, p.cidade || p.pais].filter(Boolean).join(' · ');
}

function preencherPeriodicos(r: Resumo, t: Textos, lang: Idioma, locale: string) {
  const [primeiro, ...resto] = r.periodicos_com_imagem.filter((p) => p.imagem);
  const destaque = document.querySelector<HTMLElement>('[data-destaque]');
  if (destaque && primeiro?.imagem) {
    const ficha = fichaDe(lang, primeiro.idno);
    destaque.replaceChildren(
      el(
        'a',
        { class: 'destaque-imagem', href: ficha, tabindex: '-1', 'aria-hidden': 'true' },
        el('img', { src: imagemDe(primeiro.imagem.arquivo), alt: '', width: primeiro.imagem.largura, height: primeiro.imagem.altura, loading: 'lazy' }),
      ),
      el(
        'div',
        { class: 'destaque-texto' },
        el('p', { class: 'sobretitulo' }, t.emDestaque),
        el('h3', { class: 'destaque-titulo' }, el('a', { href: ficha }, primeiro.titulo)),
        el('p', { class: 'destaque-meta' }, metaDe(primeiro)),
        primeiro.fontes > 0 && el('p', { class: 'destaque-numero' }, el('strong', {}, primeiro.fontes.toLocaleString(locale)), ' ', el('span', {}, t.fontesQueCitam(primeiro.fontes))),
        el('a', { class: 'seta', href: ficha }, t.abrirFicha),
      ),
    );
    destaque.removeAttribute('hidden');
  }

  document.querySelector('[data-mais-citados]')?.replaceChildren(
    ...barras(
      r.mais_citados.map((p, i) => ({ rotulo: p.titulo, detalhe: p.papel, href: fichaDe(lang, p.idno), n: p.fontes, cor: 'cor-periodico', posicao: i + 1 })),
      locale,
    ),
  );

  const galeria = document.querySelector<HTMLElement>('[data-galeria]');
  if (galeria) {
    galeria.replaceChildren(
      ...resto.map((p) =>
        el(
          'li',
          { class: 'cartao-periodico' },
          el(
            'a',
            { href: fichaDe(lang, p.idno) },
            el(
              'span',
              { class: 'cartao-imagem' },
              p.imagem && el('img', { src: imagemDe(p.imagem.miniatura), alt: '', width: p.imagem.largura, height: p.imagem.altura, loading: 'lazy' }),
            ),
            el('span', { class: 'cartao-titulo' }, p.titulo),
            el('span', { class: 'cartao-meta' }, metaDe(p)),
            p.fontes > 0 && el('span', { class: 'cartao-numero' }, t.citadoEm(p.fontes)),
          ),
        ),
      ),
    );
    const carrossel = galeria.closest<HTMLElement>('[data-carrossel]');
    if (carrossel) ativarCarrossel(carrossel, t.mostrando);
  }
}

// ---------- Explorar por ----------

function preencherExplorar(r: Resumo, t: Textos, lang: Idioma, locale: string) {
  const fmt = (n: number) => n.toLocaleString(locale);
  const periodicosEm = (cidade: string) =>
    consultaDe(lang, [['tipo', 'organizacao'], ['cidade', cidade], ...PAPEIS_PERIODICO.map((p): [string, string] => ['papel', p])]);

  // Onde ficavam os periódicos: os dois lados do Atlântico e o resto.
  const lugares = document.querySelector('[data-lugares]');
  if (lugares) {
    const paises = r.periodicos.por_pais;
    const totalPaises = paises.reduce((s, p) => s + p.total, 0);
    const lado = (pais: string, classe: string) => {
      const p = paises.find((x) => x.valor === pais);
      if (!p) return null;
      const cidades = r.periodicos.por_cidade.filter((c) => c.pais === pais).slice(0, 4);
      return el(
        'div',
        { class: `ponte-lado ${classe}` },
        el('p', { class: 'ponte-numero' }, el('strong', {}, fmt(p.total)), ' ', el('span', {}, pais)),
        el('ul', { class: 'barras barras-compactas' }, ...barras(cidades.map((c) => ({ rotulo: c.valor, href: periodicosEm(c.valor), n: c.total, cor: classe === 'lado-franca' ? 'cor-periodico' : 'cor-brasil' })), locale)),
      );
    };
    const outros = paises.filter((p) => p.valor !== 'França' && p.valor !== 'Brasil');
    const segmento = (n: number, classe: string, rotulo: string) =>
      n > 0 ? el('span', { class: `ponte-segmento ${classe}`, style: `flex-grow: ${n}`, title: `${rotulo}: ${fmt(n)}` }) : null;
    const blocos: (HTMLElement | null)[] = [
      el(
        'div',
        { class: 'ponte-faixa', 'aria-hidden': 'true' },
        segmento(paises.find((p) => p.valor === 'França')?.total ?? 0, 'cor-periodico', 'França'),
        segmento(paises.find((p) => p.valor === 'Brasil')?.total ?? 0, 'cor-brasil', 'Brasil'),
        segmento(outros.reduce((s, p) => s + p.total, 0), 'cor-outros', t.outrosPaises),
      ),
      el('div', { class: 'ponte' }, lado('França', 'lado-franca'), lado('Brasil', 'lado-brasil')),
      outros.length
        ? el('p', { class: 'ponte-outros' }, el('span', { class: 'rotulo-miudo' }, `${t.outrosPaises}: `), outros.map((p) => `${p.valor} ${fmt(p.total)}`).join(' · '))
        : null,
      r.cidades_das_fontes.length
        ? el(
            'div',
            { class: 'cidades-fontes' },
            el('p', { class: 'rotulo-miudo' }, t.cidadesFontes),
            el(
              'ul',
              { class: 'fichas' },
              ...r.cidades_das_fontes.map((c) =>
                el('li', {}, el('a', { href: consultaDe(lang, [['tipo', 'fonte'], ['cidade', c.valor]]) }, c.valor, el('span', { class: 'n' }, fmt(c.total)))),
              ),
            ),
          )
        : null,
    ];
    lugares.replaceChildren(...blocos.filter((b): b is HTMLElement => b !== null));
    lugares.setAttribute('data-total', String(totalPaises));
  }

  document.querySelector('[data-tipos]')?.replaceChildren(
    ...barras(
      r.tipos_de_fonte.map((c) => ({ rotulo: c.valor, href: consultaDe(lang, [['tipo', 'fonte'], ['papel', c.valor]]), n: c.total, cor: `cat-${categoriaDe(c.valor)}` })),
      locale,
    ),
  );
  document.querySelector('[data-livrarias]')?.replaceChildren(
    ...barras(r.livrarias.map((l) => ({ rotulo: l.titulo, href: fichaDe(lang, l.idno), n: l.fontes, cor: 'cor-mediador' })), locale),
  );
  document.querySelector('[data-acervos]')?.replaceChildren(
    ...barras(
      r.acervos.map((a) => ({ rotulo: a.nome || a.titulo, detalhe: a.nome ? a.titulo : undefined, href: consultaDe(lang, [['tipo', 'fonte'], ['acervo', a.titulo]]), n: a.fontes, cor: 'cor-acervo' })),
      locale,
    ),
  );
}

async function iniciar() {
  const lang = idiomaDaPagina();
  const t = textos(lang);
  const locale = LOCALE[lang].html;
  const r = await carregarResumo();
  if (!r) return;
  desenharTempo(r, t, lang, locale);
  preencherPeriodicos(r, t, lang, locale);
  preencherExplorar(r, t, lang, locale);
  preencherNumeros(r, locale);
}

void iniciar();

// Os carrosséis montados no servidor (as notícias) não dependem dos dados.
document.querySelectorAll<HTMLElement>('[data-carrossel]:not([data-carrossel-dados])').forEach((c) => ativarCarrossel(c, textos(idiomaDaPagina()).mostrando));
