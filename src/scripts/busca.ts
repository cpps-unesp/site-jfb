// A dica da caixa de busca do banco encurta na tela estreita, onde a inteira
// ("Buscar periódico, pessoa, livraria, cidade…") seria cortada.
const estreita = window.matchMedia('(max-width: 520px)');

function aplicar() {
  for (const campo of document.querySelectorAll<HTMLInputElement>('input[data-dica-curta]')) {
    const dica = estreita.matches ? campo.dataset.dicaCurta : campo.dataset.dica;
    if (dica) campo.placeholder = dica;
  }
}

estreita.addEventListener('change', aplicar);
aplicar();
