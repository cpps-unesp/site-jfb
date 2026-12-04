"""Põe a exportação do CollectiveAccess no site: public/static/acervo/.

  python3 -I acervo/preparar.py <acervo.json> <pasta com as imagens copiadas>

A pasta das imagens é a raiz do Providence copiada com tar (os caminhos listados
em "imagens" na exportação, como media/jfb/images/0/...). Os arquivos ganham o
nome que os registros usam (rep-12-large.jpg). Sai com erro se faltar imagem, se
o formato não for o esperado ou se um registro apontar para outro que não veio.

public/static/acervo/ não vai para o git: é gerado a cada exportação.
"""
import json
import re
import shutil
import sys
from pathlib import Path

DESTINO = Path(__file__).resolve().parent.parent / 'public' / 'static' / 'acervo'

# Os filtros da consulta, do jeito que src/acervo/config.ts os monta (facetas e
# exibir): de quais campos cada tipo de registro tira o valor. A página inicial
# usa as contagens para os atalhos "explorar por", que abrem a consulta já
# filtrada; acervo/resumo.test.ts confere que os números batem com os da consulta.
FACETAS_CAMPOS = {
    'papel': {'fonte': ['tipo_fonte'], 'organizacao': ['tipo_entidade'], 'pessoa': ['tipo_entidade']},
    'cidade': {'fonte': ['cidade'], 'suporte': ['cidade'], 'organizacao': ['endereco.end_cidade'], 'pessoa': ['endereco.end_cidade']},
}
DATAS_VISIVEIS = {'suporte': ['data_volume', 'data_publicacao'], 'organizacao': ['data_entidade'], 'pessoa': ['data_entidade']}
ACERVO_VISIVEL = {'fonte', 'suporte', 'organizacao', 'pessoa', 'acervo'}
ANO = re.compile(r'\b(1[5-9]\d{2}|20\d{2})\b', re.ASCII)


def valores_de(r: dict, caminho: str) -> list[str]:
    """Mesma leitura de valoresDe (src/acervo/dados.ts): "campo" ou "campo.subcampo"."""
    campo, _, sub = caminho.partition('.')
    saida = []
    for v in r['campos'].get(campo, []):
        if isinstance(v, str):
            saida.append('' if sub else v)
        else:
            saida.append(v.get(sub, '') if sub else ', '.join(v.values()))
    return [v for v in saida if v != '']


def facetas(dados: dict) -> dict:
    """Contagem de registros por valor de cada filtro, sem nenhum filtro marcado (contarFaceta)."""
    por_idno = {r['idno']: r for r in dados['registros']}
    contagem: dict = {'papel': {}, 'cidade': {}, 'decada': {}, 'acervo': {}}

    def somar(faceta: str, valores: set) -> None:
        for v in valores:
            contagem[faceta][v] = contagem[faceta].get(v, 0) + 1

    for r in dados['registros']:
        for faceta, por_tipo in FACETAS_CAMPOS.items():
            somar(faceta, {v for c in por_tipo.get(r['tipo'], []) for v in valores_de(r, c)})
        decadas = set()
        for c in DATAS_VISIVEIS.get(r['tipo'], []):
            for v in valores_de(r, c):
                ano = ANO.search(v)
                if ano:
                    inicio = int(ano.group(1)) // 10 * 10
                    decadas.add(f'{inicio}–{inicio + 9}')
        somar('decada', decadas)
        if r['tipo'] in ACERVO_VISIVEL:
            somar('acervo', {por_idno[l['para']]['titulo'] for l in r['ligacoes']
                             if l['codigo'] == 'acervo' and l['para'] in por_idno and por_idno[l['para']]['tipo'] == 'acervo'})

    # O acervo aparece pela sigla no filtro; o nome completo e a ficha vão junto.
    acervos = {r['titulo']: r for r in dados['registros'] if r['tipo'] == 'acervo'}

    def ordenar(faceta: str) -> list:
        # Décadas na ordem do tempo; o resto do maior para o menor, como na consulta.
        itens = contagem[faceta].items()
        chave = (lambda x: x[0]) if faceta == 'decada' else (lambda x: (-x[1], x[0]))
        saida = []
        for v, n in sorted(itens, key=chave):
            item = {'valor': v, 'registros': n}
            if faceta == 'acervo' and v in acervos:
                item['idno'] = acervos[v]['idno']
                item['nome'] = (valores_de(acervos[v], 'nome_completo') or [v])[0]
            saida.append(item)
        return saida

    return {f: ordenar(f) for f in contagem}


# O Panorama data cada fonte pelo volume do suporte em que ela foi achada
# (fontesDe, em src/acervo/analise.ts): o primeiro ano de data_volume, o menor
# entre os suportes ligados. A série "Fontes por década" da página inicial é a
# mesma do Panorama; acervo/resumo.test.ts confere.
ANALISE = {'tipo_fonte': 'fonte', 'suporte': 'suporte', 'campo_ano': 'data_volume'}


def fontes_por_decada(dados: dict) -> dict:
    por_idno = {r['idno']: r for r in dados['registros']}
    anos = []
    sem_ano = 0
    for r in dados['registros']:
        if r['tipo'] != ANALISE['tipo_fonte']:
            continue
        ano = None
        for idno in {l['para'] for l in r['ligacoes'] if l['codigo'] == ANALISE['suporte'] and l['para'] in por_idno}:
            for v in por_idno[idno]['campos'].get(ANALISE['campo_ano'], []):
                achado = ANO.search(v) if isinstance(v, str) else None
                if achado and (ano is None or int(achado.group(1)) < ano):
                    ano = int(achado.group(1))
        if ano is None:
            sem_ano += 1
        else:
            anos.append(ano)
    if not anos:
        return {'decadas': [], 'sem_ano': sem_ano}
    inicio, fim = min(anos) // 10 * 10, max(anos) // 10 * 10
    contagem = {d: 0 for d in range(inicio, fim + 1, 10)}
    for a in anos:
        contagem[a // 10 * 10] += 1
    return {'decadas': [{'decada': d, 'fontes': n} for d, n in contagem.items()], 'sem_ano': sem_ano}


def resumo(dados: dict) -> dict:
    """Números do banco para a página inicial, sem baixar a exportação inteira (resumo.json)."""
    tipos: dict = {}
    for r in dados['registros']:
        tipos[r['tipo']] = tipos.get(r['tipo'], 0) + 1
    pares = {tuple(sorted((r['idno'], l['para']))) + (l['codigo'],) for r in dados['registros'] for l in r['ligacoes']}
    por_idno = {r['idno']: r for r in dados['registros']}
    citados: dict = {}
    for r in dados['registros']:
        if r['tipo'] != 'fonte':
            continue
        for l in r['ligacoes']:
            if l['codigo'] == 'cita':
                citados[l['para']] = citados.get(l['para'], 0) + 1
    mais_citados = sorted(citados.items(), key=lambda x: -x[1])[:8]

    def papel(r: dict) -> str:
        valores = r['campos'].get('tipo_entidade') or ['']
        return valores[0] if isinstance(valores[0], str) else ''

    def imagem(r: dict) -> dict | None:
        if not r['imagens']:
            return None
        i = r['imagens'][0]
        return {'arquivo': i['arquivo'], 'miniatura': i.get('miniatura', i['arquivo']), 'largura': i['largura'], 'altura': i['altura']}

    # Periódicos com imagem (em geral a capa), para galerias e destaques na página inicial.
    com_imagem = [r for r in dados['registros'] if r['tipo'] in ('organizacao', 'pessoa') and r['imagens'] and papel(r) in ('Jornal', 'Revista', 'Almanaque')]
    com_imagem.sort(key=lambda r: (-citados.get(r['idno'], 0), r['titulo']))
    return {
        'gerado_em': dados['gerado_em'],
        'registros': len(dados['registros']),
        'por_tipo': {t: {'total': n, 'rotulo': dados['tipos'].get(t, {}).get('rotulo', t)} for t, n in sorted(tipos.items(), key=lambda x: -x[1])},
        'relacoes': len(pares),
        'com_imagem': sum(1 for r in dados['registros'] if r['imagens']),
        'mais_citados': [{'idno': i, 'titulo': por_idno[i]['titulo'], 'fontes': n, 'papel': papel(por_idno[i]), 'imagem': imagem(por_idno[i])} for i, n in mais_citados],
        'periodicos_com_imagem': [{'idno': r['idno'], 'titulo': r['titulo'], 'papel': papel(r), 'fontes': citados.get(r['idno'], 0), 'imagem': imagem(r)} for r in com_imagem],
        'facetas': facetas(dados),
        'fontes_por_decada': fontes_por_decada(dados),
    }


def main(exportacao: Path, midia: Path) -> int:
    dados = json.loads(exportacao.read_text(encoding='utf-8'))
    if dados.get('formato') != 'acervo-ca/1':
        print(f'formato inesperado: {dados.get("formato")!r}', file=sys.stderr)
        return 1
    imagens = dados.pop('imagens')
    idnos = {r['idno'] for r in dados['registros']}
    soltas = sorted({l['para'] for r in dados['registros'] for l in r['ligacoes']} - idnos)
    if soltas:
        print(f'{len(soltas)} ligações para registros que não vieram, por exemplo {soltas[:3]}', file=sys.stderr)
        return 1
    usadas = {i[c] for r in dados['registros'] for i in r['imagens'] for c in ('arquivo', 'miniatura') if c in i}
    usadas |= {a['arquivo'] for r in dados['registros'] for a in r.get('arquivos', [])}
    faltam = sorted(n for n in usadas if n not in imagens or not (midia / imagens[n]).is_file())
    if faltam:
        print(f'{len(faltam)} imagens sem arquivo, por exemplo {faltam[:3]}', file=sys.stderr)
        return 1

    pasta_imagens = DESTINO / 'imagens'
    if DESTINO.exists():
        shutil.rmtree(DESTINO)
    pasta_imagens.mkdir(parents=True)
    for nome in sorted(usadas):
        shutil.copyfile(midia / imagens[nome], pasta_imagens / nome)
    (DESTINO / 'dados.json').write_text(json.dumps(dados, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (DESTINO / 'resumo.json').write_text(json.dumps(resumo(dados), ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'{len(dados["registros"])} registros e {len(usadas)} imagens em {DESTINO}')
    return 0


if __name__ == '__main__':
    if len(sys.argv) != 3:
        print(__doc__, file=sys.stderr)
        sys.exit(2)
    sys.exit(main(Path(sys.argv[1]), Path(sys.argv[2])))
