# Acervo: do CollectiveAccess ao site

O Banco JFB é catalogado no CollectiveAccess de Franca (`acervos-jfb.cppsunesp.org`). O site não consulta esse banco: ele publica uma **exportação** dos registros públicos, e a busca, os filtros e as fichas rodam no navegador de quem visita (`/pt/acervo`). Se Franca cair, o acervo continua no ar.

| Peça | Onde | O que faz |
|---|---|---|
| Exportação | `acervo/exportar.php` | Roda no contêiner do Providence e só lê. Leva registros, campos com os rótulos do perfil, ligações com o tipo da relação, imagens e conjuntos com acesso público. |
| Preparação | `acervo/preparar.py` | Confere a exportação e põe dados e imagens em `public/static/acervo/` (fora do git), com o `resumo.json` da página inicial e da página do banco: números por tipo, periódicos com capa, os mais citados e as entradas do "explorar por" (tipo de fonte, cidade, acervo, periódicos e fontes por década, com os mesmos valores dos filtros da consulta). |
| Configuração | `src/acervo/config.ts` | O que muda de um acervo para outro: tipos, filtros, resumo, campos ocultos, citação. |
| Interface | `src/components/acervo/` | Consulta, ficha, Rede de circulação e Panorama, em React. A lógica fica em `src/acervo/busca.ts` (MiniSearch: relevância, erro de digitação, plural, trecho e "você quis dizer"), `src/acervo/dados.ts` (filtros) e `src/acervo/analise.ts` (fontes, rede), com testes em `acervo/dados.test.ts` (`npm test`). |

## Atualizar o acervo no site

1. Exportar (no nó de Franca com acesso ao cluster; nada é gravado no banco). A procedência da pesquisa fica de fora:
   ```bash
   ssh cpps-adm@192.168.10.53 'sudo -n kubectl -n collectiveaccess exec -i deploy/collectiveaccess -c providence -- \
     env CA_RAIZ=/var/www/providence CA_HOST=acervos-jfb.cppsunesp.org CA_OCULTAR=procedencia php -d memory_limit=1G' \
     < acervo/exportar.php > acervo.json
   ```
2. Copiar as imagens listadas em `imagens` da exportação, em lotes de 25 (um tar grande cai por tempo esgotado):
   ```bash
   python3 -I -c "import json; print('\n'.join(sorted(set(json.load(open('acervo.json'))['imagens'].values()))))" > lista.txt
   split -l 25 lista.txt lote-
   for l in lote-*; do
     ssh cpps-adm@192.168.10.53 'sudo -n kubectl -n collectiveaccess exec -i deploy/collectiveaccess -c providence -- tar -C /var/www/providence -cf - -T -' < $l | tar -C midia -xf -
   done
   ```
3. `python3 -I acervo/preparar.py acervo.json midia`, depois build e deploy como em `docs/deploy.md`.

## O que falta

- Rodar a exportação sozinha (hoje é à mão) e levar as imagens para o R2, para o build no GitHub não depender de arquivos locais.
- A configuração editável pela equipe no painel do EmDash, no lugar de `src/acervo/config.ts`.
