// Quem vê o banco enquanto ele não abre ao público (src/acervo/acesso.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ABERTO, ehArquivoDoAcervo, podeVerAcervo } from '../src/acervo/acesso.ts';

test('o banco começa fechado', () => {
  assert.equal(ABERTO, false);
});

test('fechado, só administrador ativo vê', () => {
  assert.equal(podeVerAcervo(undefined, false), false);
  assert.equal(podeVerAcervo(null, false), false);
  assert.equal(podeVerAcervo({ role: 10 }, false), false);
  assert.equal(podeVerAcervo({ role: 40 }, false), false);
  assert.equal(podeVerAcervo({ role: 50 }, false), true);
  assert.equal(podeVerAcervo({ role: 50, disabled: true }, false), false);
});

test('aberto, todos veem', () => {
  assert.equal(podeVerAcervo(undefined, true), true);
});

test('arquivos protegidos são só os de public/static/acervo/', () => {
  assert.equal(ehArquivoDoAcervo('/static/acervo/dados.json'), true);
  assert.equal(ehArquivoDoAcervo('/static/acervo/imagens/rep-12-large.jpg'), true);
  assert.equal(ehArquivoDoAcervo('/static/css/acervo.css'), false);
  assert.equal(ehArquivoDoAcervo('/pt/acervo'), false);
  assert.equal(ehArquivoDoAcervo('/static/acervo-outro/x'), false);
});
