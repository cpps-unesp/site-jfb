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
      .filter((p) => p.esq >= inicio - 2 && p.dir <= fim + 2);
    const de = visiveis.length ? visiveis[0].i + 1 : 1;
    const ate = visiveis.length ? visiveis[visiveis.length - 1].i + 1 : Math.min(1, lista.length);
    if (saida) saida.textContent = estado(de, ate, lista.length);
    const noInicio = inicio <= 2;
    const noFim = fim >= trilho.scrollWidth - 2;
    if (anterior) anterior.disabled = noInicio;
    if (seguinte) seguinte.disabled = noFim;
    raiz.toggleAttribute('data-sem-rolagem', noInicio && noFim);
  };

  const rolar = (sentido: 1 | -1) => {
    trilho.scrollBy({ left: sentido * trilho.clientWidth * 0.9, behavior: semMovimento.matches ? 'auto' : 'smooth' });
  };

  anterior?.addEventListener('click', () => rolar(-1));
  seguinte?.addEventListener('click', () => rolar(1));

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
