// Barra de capítulos da página inicial: marca o capítulo que está sendo lido
// (aria-current) e, se a barra não couber, rola até ele e esmaece a borda para
// mostrar que há mais de lado. No celular, só o capítulo atual mostra o nome;
// os outros, o número. A linha de progresso mostra quanto da leitura já passou.
const barra = document.querySelector<HTMLElement>('[data-barra-capitulos]');
const lista = barra?.querySelector<HTMLElement>('ol');

if (barra && lista) {
  const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)');
  const links = new Map<string, HTMLAnchorElement>();
  barra.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => links.set(a.hash.slice(1), a));
  const secoes = [...document.querySelectorAll<HTMLElement>('[data-capitulo]')];
  const leitura = document.querySelector<HTMLElement>('[data-leitura]');
  let atual: string | null = null;

  const marcar = (id: string) => {
    if (id === atual) return;
    atual = id;
    for (const [chave, a] of links) {
      if (chave === id) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    }
    const a = links.get(id);
    if (a && lista.scrollWidth > lista.clientWidth) {
      const alvo = a.offsetLeft - (lista.clientWidth - a.offsetWidth) / 2;
      lista.scrollTo({ left: Math.max(0, alvo), behavior: reduzir.matches ? 'auto' : 'smooth' });
    }
  };

  const atualizar = () => {
    const linha = window.innerHeight * 0.3;
    let id = '';
    for (const s of secoes) if (!s.hidden && s.getBoundingClientRect().top <= linha) id = s.id;
    marcar(id);
    lista.toggleAttribute('data-rola', lista.scrollWidth > lista.clientWidth + 1);
    if (leitura) {
      const caixa = leitura.getBoundingClientRect();
      const total = caixa.height - window.innerHeight;
      const feito = total > 0 ? Math.min(1, Math.max(0, -caixa.top / total)) : 0;
      barra.style.setProperty('--progresso', feito.toFixed(4));
    }
  };

  let pedido = 0;
  const agendar = () => {
    if (!pedido) pedido = requestAnimationFrame(() => ((pedido = 0), atualizar()));
  };
  window.addEventListener('scroll', agendar, { passive: true });
  window.addEventListener('resize', agendar);
  document.addEventListener('resumo:pronto', agendar);
  atualizar();
}
