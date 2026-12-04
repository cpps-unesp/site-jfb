// Carrossel acessível: uma faixa que rola na horizontal (com o dedo, o mouse, ou as
// setas do teclado quando a faixa tem o foco), botões Anteriores e Seguintes, e a
// indicação de quais itens estão à vista ("1–4 de 19"). Não avança sozinho.
//
//   <div data-carrossel data-rotulo-estado="1–4 de 19">
//     <p data-carrossel-estado></p>
//     <button data-carrossel-anterior>…</button> <button data-carrossel-seguinte>…</button>
//     <ul data-carrossel-trilho tabindex="0">…</ul>
//   </div>
//
// Sem JavaScript, a faixa continua rolando e os botões ficam escondidos (CSS: .js).
//
// No começo e no fim, o botão fica com aria-disabled (e não disabled): um botão
// desabilitado perde o foco, e quem usa o teclado ou o leitor de tela perderia o lugar.

// Folga para o começo e o fim: o encaixe da rolagem (scroll-snap) e o arredondamento
// dos pixels deixam a faixa a alguns pixels da borda.
const FOLGA = 8;

type Estado = (de: number, ate: number, total: number) => string;

export function ativarCarrossel(raiz: HTMLElement, estado: Estado): void {
  const trilho = raiz.querySelector<HTMLElement>('[data-carrossel-trilho]');
  const anterior = raiz.querySelector<HTMLButtonElement>('[data-carrossel-anterior]');
  const seguinte = raiz.querySelector<HTMLButtonElement>('[data-carrossel-seguinte]');
  const saida = raiz.querySelector<HTMLElement>('[data-carrossel-estado]');
  if (!trilho || raiz.dataset.carrosselAtivo) return;
  raiz.dataset.carrosselAtivo = 'sim';
  const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');

  const itens = () => [...trilho.children] as HTMLElement[];

  const atualizar = () => {
    const lista = itens();
    const inicio = trilho.scrollLeft;
    const fim = inicio + trilho.clientWidth;
    const visiveis = lista
      // A faixa tem position: relative (site.css), então offsetLeft já é relativo a ela.
      .map((item, i) => ({ i, esq: item.offsetLeft, dir: item.offsetLeft + item.offsetWidth }))
      .filter((p) => p.esq >= inicio - FOLGA && p.dir <= fim + FOLGA);
    const de = visiveis.length ? visiveis[0].i + 1 : 1;
    const ate = visiveis.length ? visiveis[visiveis.length - 1].i + 1 : Math.min(1, lista.length);
    if (saida) saida.textContent = estado(de, ate, lista.length);
    const noInicio = inicio <= FOLGA;
    const noFim = fim >= trilho.scrollWidth - FOLGA;
    anterior?.setAttribute('aria-disabled', String(noInicio));
    seguinte?.setAttribute('aria-disabled', String(noFim));
    raiz.toggleAttribute('data-sem-rolagem', noInicio && noFim);
  };

  const rolar = (sentido: 1 | -1) => {
    trilho.scrollBy({ left: sentido * trilho.clientWidth * 0.9, behavior: semMovimento.matches ? 'auto' : 'smooth' });
  };

  const ligar = (botao: HTMLButtonElement | null, sentido: 1 | -1) =>
    botao?.addEventListener('click', () => {
      if (botao.getAttribute('aria-disabled') !== 'true') rolar(sentido);
    });
  ligar(anterior, -1);
  ligar(seguinte, 1);

  let espera = 0;
  trilho.addEventListener(
    'scroll',
    () => {
      window.clearTimeout(espera);
      espera = window.setTimeout(atualizar, 120);
    },
    { passive: true },
  );
  new ResizeObserver(atualizar).observe(trilho);
  atualizar();
}
