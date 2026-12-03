// Testes dos endereços antigos do Drupal: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { destinoAntigo } from '../src/lib/antigos.ts';

const site = { apresentacao: '/pt/apresentacao', 'node/12': '/pt/noticias/abertura' };
const banco = {
  destinos: { '435': 'fonte/435', '318': 'entidade/318', '5550': 'entidade/5470', '3474': 'fonte/3475' },
  aliases: { 'fonte/censo-a-imprensa-paulista-em-1904': '435', 'citacao/lequite': '5550', 'pesquisa/pesquisa-101': '3474' },
};

test('páginas do site continuam pelo mapa do site', () => {
  assert.equal(destinoAntigo('/apresentacao/', site, banco), '/pt/apresentacao');
  assert.equal(destinoAntigo('/node/12', site, banco), '/pt/noticias/abertura');
});

test('fichas do banco pelo número do nó e pelo endereço amigável', () => {
  assert.equal(destinoAntigo('/node/435', site, banco), '/pt/acervo/fonte/435');
  assert.equal(destinoAntigo('/fonte/censo-a-imprensa-paulista-em-1904', site, banco), '/pt/acervo/fonte/435');
});

test('título e cadastro antigos levam à entidade e à fonte', () => {
  assert.equal(destinoAntigo('/citacao/lequite', site, banco), '/pt/acervo/entidade/5470');
  assert.equal(destinoAntigo('/node/3474', site, banco), '/pt/acervo/fonte/3475');
});

test('o resto não é endereço antigo, e endereço malformado não quebra', () => {
  assert.equal(destinoAntigo('/node/999999', site, banco), null);
  assert.equal(destinoAntigo('/pt/acervo', site, banco), null);
  assert.equal(destinoAntigo('/%E0%A4%A', site, banco), null);
});
