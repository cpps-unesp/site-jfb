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
# Papéis (tipo_entidade) que fazem de uma organização um periódico, como no filtro
# "Periódicos" da página inicial (/pt/acervo?tipo=organizacao&papel=Jornal&papel=...).
PAPEIS_DE_PERIODICO = ('Jornal', 'Revista', 'Almanaque')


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

    def eh_periodico(r: dict) -> bool:
        return papel(r) in PAPEIS_DE_PERIODICO

    # Os mais citados entre os periódicos: o mais_citados traz também editoras (L'Illustration).
    periodicos_mais_citados = sorted(
        ((i, n) for i, n in citados.items() if por_idno.get(i, {}).get('tipo') in ('organizacao', 'pessoa') and eh_periodico(por_idno[i])),
        key=lambda x: -x[1],
    )[:8]
    # Periódicos com imagem (em geral a capa), para galerias e destaques na página inicial.
    com_imagem = [r for r in dados['registros'] if r['tipo'] in ('organizacao', 'pessoa') and r['imagens'] and eh_periodico(r)]
    com_imagem.sort(key=lambda r: (-citados.get(r['idno'], 0), r['titulo']))
    return {
        'gerado_em': dados['gerado_em'],
        'registros': len(dados['registros']),
        'por_tipo': {t: {'total': n, 'rotulo': dados['tipos'].get(t, {}).get('rotulo', t)} for t, n in sorted(tipos.items(), key=lambda x: -x[1])},
        'relacoes': len(pares),
        'com_imagem': sum(1 for r in dados['registros'] if r['imagens']),
        'mais_citados': [{'idno': i, 'titulo': por_idno[i]['titulo'], 'fontes': n, 'papel': papel(por_idno[i]), 'imagem': imagem(por_idno[i])} for i, n in mais_citados],
        'periodicos_mais_citados': [{'idno': i, 'titulo': por_idno[i]['titulo'], 'fontes': n, 'papel': papel(por_idno[i]), 'imagem': imagem(por_idno[i])} for i, n in periodicos_mais_citados],
        'periodicos_com_imagem': [{'idno': r['idno'], 'titulo': r['titulo'], 'papel': papel(r), 'fontes': citados.get(r['idno'], 0), 'imagem': imagem(r)} for r in com_imagem],
        'explorar': explorar(dados, por_idno),
    }


def explorar(dados: dict, por_idno: dict) -> dict:
    """Entradas da página inicial para a consulta (/pt/acervo?tipo=fonte&cidade=...) e o Panorama.

    Os valores são os mesmos que os filtros da consulta mostram (src/acervo/dados.ts,
    valoresDaFaceta, com as facetas e os campos visíveis de src/acervo/config.ts): mudou
    a configuração dos filtros, confira aqui. Cada lista vai do valor com mais registros
    para o com menos.
    """
    def textos(r: dict, campo: str) -> list:
        return [v for v in r['campos'].get(campo, []) if isinstance(v, str) and v != '']

    def contar(registros: list, valores_de) -> list:
        contagem: dict = {}
        for r in registros:
            for v in set(valores_de(r)):
                contagem[v] = contagem.get(v, 0) + 1
        return [{'valor': v, 'registros': n} for v, n in sorted(contagem.items(), key=lambda x: (-x[1], x[0]))]

    def acervos_de(r: dict) -> list:
        return [por_idno[l['para']]['titulo'] for l in r['ligacoes'] if l['codigo'] == 'acervo' and por_idno.get(l['para'], {}).get('tipo') == 'acervo']

    # Ano de uma fonte: o primeiro ano do volume do suporte em que ela foi achada, o
    # menor quando são vários (o mesmo cálculo de fontesDe, em src/acervo/analise.ts).
    def ano(r: dict) -> int | None:
        anos = []
        for l in r['ligacoes']:
            suporte = por_idno.get(l['para'])
            if l['codigo'] != 'suporte' or not suporte:
                continue
            for v in suporte['campos'].get('data_volume', []):
                achado = re.search(r'\b(1[5-9]\d{2}|20\d{2})\b', v, re.ASCII) if isinstance(v, str) else None
                if achado:
                    anos.append(int(achado.group(1)))
        return min(anos) if anos else None

    fontes = [r for r in dados['registros'] if r['tipo'] == 'fonte']
    nomes = {r['titulo']: (textos(r, 'nome_completo') or [''])[0] for r in dados['registros'] if r['tipo'] == 'acervo'}
    decadas: dict = {}
    for r in fontes:
        a = ano(r)
        if a is not None:
            decadas[a // 10 * 10] = decadas.get(a // 10 * 10, 0) + 1
    return {
        'tipos_de_fonte': contar(fontes, lambda r: textos(r, 'tipo_fonte')),
        'cidades_das_fontes': contar(fontes, lambda r: textos(r, 'cidade')),
        'acervos_das_fontes': [{**a, 'nome': nomes.get(a['valor'], '')} for a in contar(fontes, acervos_de)],
        'periodicos': contar(
            [r for r in dados['registros'] if r['tipo'] == 'organizacao'],
            lambda r: [v for v in textos(r, 'tipo_entidade') if v in PAPEIS_DE_PERIODICO],
        ),
        'fontes_por_decada': [{'decada': d, 'fontes': n} for d, n in sorted(decadas.items())],
        'fontes_com_ano': sum(decadas.values()),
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
