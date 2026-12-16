// Entrada do Worker: o site Astro (fetch) e as tarefas agendadas do EmDash (cron),
// como no site do CPPS.
import handler, { createScheduledHandler, PluginBridge } from '@emdash-cms/cloudflare/worker';
import { ABERTO, CAMINHO_ACESSO, ehArquivoDoAcervo } from './acervo/acesso';

export { PluginBridge };

interface Env {
  ASSETS: Fetcher;
}

type Pedido = Request<unknown, IncomingRequestCfProperties>;

// Os arquivos do banco (public/static/acervo/) chegam ao Worker antes de sair, pelo
// "run_worker_first" do wrangler.jsonc. Sem isso, o Cloudflare os entregaria direto,
// sem passar pelo site. Cada um só sai se o site disser, pelos cookies de quem pediu,
// que essa pessoa pode ver o banco (src/acervo/acesso.ts).
async function arquivoDoAcervo(request: Pedido, env: Env, ctx: ExecutionContext): Promise<Response> {
  // A pergunta não vem da rede e por isso não tem os dados `cf` de uma requisição
  // de fora; o site não os usa para responder a ela.
  const pergunta = new Request(new URL(CAMINHO_ACESSO, request.url), {
    headers: { cookie: request.headers.get('cookie') ?? '' },
  }) as Pedido;
  const acesso = await handler.fetch(pergunta, env, ctx);
  if (acesso.status !== 204) {
    return new Response('Não encontrado', {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  const arquivo = await env.ASSETS.fetch(request);
  const resposta = new Response(arquivo.body, arquivo);
  // Só o navegador de quem pode ver guarda o arquivo; caches no caminho, não.
  resposta.headers.set('Cache-Control', 'private, no-cache');
  return resposta;
}

export default {
  ...handler,
  fetch(request: Pedido, env: Env, ctx: ExecutionContext) {
    if (!ABERTO && ehArquivoDoAcervo(new URL(request.url).pathname)) return arquivoDoAcervo(request, env, ctx);
    return handler.fetch(request, env, ctx);
  },
  // Roda a cada disparo de `triggers.crons` (no wrangler.jsonc, a cada minuto).
  scheduled: createScheduledHandler(),
};
