"""Põe a exportação do CollectiveAccess no site: public/static/acervo/.

  python3 -I acervo/preparar.py <acervo.json> <pasta com as imagens copiadas>

A pasta das imagens é a raiz do Providence copiada com tar (os caminhos listados
em "imagens" na exportação, como media/jfb/images/0/...). Os arquivos ganham o
nome que os registros usam (rep-12-large.jpg). Sai com erro se faltar imagem, se
o formato não for o esperado ou se um registro apontar para outro que não veio.

public/static/acervo/ não vai para o git: é gerado a cada exportação.
"""
import json
import shutil
import sys
from pathlib import Path

DESTINO = Path(__file__).resolve().parent.parent / 'public' / 'static' / 'acervo'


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
