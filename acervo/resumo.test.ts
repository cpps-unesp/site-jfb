// O resumo.json (acervo/preparar.py) traz as contagens dos filtros para os atalhos
// "explorar por" da página inicial. Elas precisam ser as mesmas que a consulta
// mostra, senão o atalho promete 353 jornais e a consulta abre com outro número.
// Roda sobre a exportação de verdade, que fica fora do git: sem ela, o teste pula.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CONFIG } from '../src/acervo/config.ts';
import { fontesDe } from '../src/acervo/analise.ts';
import { contarFaceta, indexar } from '../src/acervo/dados.ts';
import type { Exportacao } from '../src/acervo/formato.ts';

const pasta = new URL('../public/static/acervo/', import.meta.url);
const temExportacao = existsSync(new URL('dados.json', pasta)) && existsSync(new URL('resumo.json', pasta));

test('contagens do resumo batem com os filtros da consulta', { skip: !temExportacao && 'sem public/static/acervo/' }, () => {
  const dados = JSON.parse(readFileSync(new URL('dados.json', pasta), 'utf-8')) as Exportacao;
  const resumo = JSON.parse(readFileSync(new URL('resumo.json', pasta), 'utf-8')) as {
    facetas: Record<string, { valor: string; registros: number }[]>;
  };
  const indice = indexar(dados, CONFIG);
  const vazio = { termo: '', tipo: null, filtros: Object.fromEntries(CONFIG.facetas.map((f) => [f.id, []])) };
  for (const [faceta, valores] of Object.entries(resumo.facetas)) {
    const daConsulta = new Map(contarFaceta(indice, vazio, null, faceta));
    const doResumo = new Map(valores.map((v) => [v.valor, v.registros]));
    assert.deepEqual(doResumo, daConsulta, `faceta ${faceta}`);
  }
});

// A série "Fontes por década" da página inicial é a mesma do Panorama: cada fonte
// pelo primeiro ano do volume do suporte em que foi achada (fontesDe).
test('fontes por década do resumo batem com as do Panorama', { skip: !temExportacao && 'sem public/static/acervo/' }, () => {
  const dados = JSON.parse(readFileSync(new URL('dados.json', pasta), 'utf-8')) as Exportacao;
  const resumo = JSON.parse(readFileSync(new URL('resumo.json', pasta), 'utf-8')) as {
    fontes_por_decada: { decadas: { decada: number; fontes: number }[]; sem_ano: number };
  };
  const fontes = fontesDe(indexar(dados, CONFIG), CONFIG);
  const anos = fontes.map((f) => f.ano).filter((a): a is number => a !== null);
  const porDecada = new Map<number, number>();
  for (let d = Math.floor(Math.min(...anos) / 10) * 10; d <= Math.max(...anos); d += 10) porDecada.set(d, 0);
  for (const a of anos) porDecada.set(Math.floor(a / 10) * 10, (porDecada.get(Math.floor(a / 10) * 10) ?? 0) + 1);
  assert.deepEqual(
    resumo.fontes_por_decada.decadas,
    [...porDecada].map(([decada, n]) => ({ decada, fontes: n })),
  );
  assert.equal(resumo.fontes_por_decada.sem_ano, fontes.length - anos.length);
});
