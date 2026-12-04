// Carrossel de notícias: a lista rola de lado (com o dedo, a roda ou o teclado,
// pois a faixa recebe foco) e os botões avançam uma "página" de cada vez. Não
// avança sozinho. O texto "1 a 3 de 9" diz o que está à vista. Sem JavaScript, a
// faixa rola do mesmo jeito e os botões ficam escondidos.
for (const carrossel of document.querySelectorAll<HTMLElement>('[data-carrossel]')) {
  const trilho = carrossel.querySelector<HTMLElement>('[data-trilho]');
  const anterior = carrossel.querySelector<HTMLButtonElement>('[data-anterior]');
  const proximo = carrossel.querySelector<HTMLButtonElement>('[data-proximo]');
  const posicao = carrossel.querySelector<HTMLElement>('[data-posicao]');
  if (!trilho || !anterior || !proximo || !posicao) continue;
  const itens = [...trilho.children] as HTMLElement[];
  const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)');
  const formato = posicao.dataset.formato ?? '{a}–{b} / {n}';
  const formatoUm = posicao.dataset.formatoUm ?? '{a} / {n}';

  const visiveis = (): [number, number] => {
    const caixa = trilho.getBoundingClientRect();
    let primeiro = -1;
    let ultimo = -1;
    itens.forEach((item, i) => {
      const r = item.getBoundingClientRect();
      // Conta o cartão que está à vista em pelo menos 60% da largura.
      const visivel = Math.min(r.right, caixa.right) - Math.max(r.left, caixa.left);
      if (visivel >= r.width * 0.6) {
        if (primeiro < 0) primeiro = i;
        ultimo = i;
      }
    });
    return [Math.max(primeiro, 0), Math.max(ultimo, 0)];
  };

  const atualizar = () => {
    const [a, b] = visiveis();
    const texto = (a === b ? formatoUm : formato)
      .replace('{a}', String(a + 1))
      .replace('{b}', String(b + 1))
      .replace('{n}', String(itens.length));
    if (posicao.textContent !== texto) posicao.textContent = texto;
    const inicio = trilho.scrollLeft <= 2;
    const fim = trilho.scrollLeft + trilho.clientWidth >= trilho.scrollWidth - 2;
    anterior.setAttribute('aria-disabled', String(inicio));
    proximo.setAttribute('aria-disabled', String(fim));
    carrossel.style.setProperty('--carrossel-progresso', String(itens.length ? (b + 1) / itens.length : 1));
  };

  const mover = (sentido: 1 | -1) => {
    if ((sentido < 0 ? anterior : proximo).getAttribute('aria-disabled') === 'true') return;
    trilho.scrollBy({ left: sentido * trilho.clientWidth, behavior: reduzir.matches ? 'auto' : 'smooth' });
  };
  anterior.addEventListener('click', () => mover(-1));
  proximo.addEventListener('click', () => mover(1));

  let espera = 0;
  trilho.addEventListener(
    'scroll',
    () => {
      window.clearTimeout(espera);
      espera = window.setTimeout(atualizar, 120);
    },
    { passive: true },
  );
  window.addEventListener('resize', atualizar);
  carrossel.classList.add('carrossel-ativo');
  atualizar();
}
