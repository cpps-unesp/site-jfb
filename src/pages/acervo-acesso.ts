import type { APIRoute } from 'astro';
import { podeVerAcervo } from '../acervo/acesso';

export const prerender = false;

// Pergunta interna do src/worker.ts antes de entregar um arquivo do banco:
// quem mandou estes cookies pode ver o banco? 204 sim, 403 não. Não devolve
// nada do banco, então pode ficar aberto.
export const GET: APIRoute = ({ locals }) =>
  new Response(null, {
    status: podeVerAcervo(locals.user) ? 204 : 403,
    headers: { 'Cache-Control': 'no-store' },
  });
