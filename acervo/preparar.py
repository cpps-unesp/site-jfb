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

# Papéis de entidade que fazem dela um periódico.
PERIODICOS = ('Jornal', 'Revista', 'Almanaque')
ANO = re.compile(r'\b(1[5-9]\d{2}|20\d{2})\b')


def contagem(valores: dict) -> list:
    """{valor: n} -> [{'valor', 'total'}], do maior para o menor e, no empate, pelo nome."""
    return [{'valor': v, 'total': n} for v, n in sorted(valores.items(), key=lambda x: (-x[1], x[0]))]


def primeiro(r: dict, campo: str) -> str:
    valores = r['campos'].get(campo) or ['']
    return valores[0] if isinstance(valores[0], str) else ''


def fontes_no_tempo(dados: dict, por_idno: dict) -> dict:
    """Fontes por década e por tipo de fonte. O ano de uma fonte é o menor ano do volume
    (data_volume) dos suportes em que foi achada: a mesma regra da Rede e do Panorama
    (src/acervo/analise.ts), para os números da página inicial baterem com os deles."""
    decadas: dict = {}
    sem_ano = 0
    anos = []
    for r in dados['registros']:
        if r['tipo'] != 'fonte':
            continue
        ano = None
        for l in r['ligacoes']:
            if l['codigo'] != 'suporte' or l['para'] not in por_idno:
                continue
            for v in por_idno[l['para']]['campos'].get('data_volume', []):
                m = ANO.search(v) if isinstance(v, str) else None
                if m and (ano is None or int(m.group(1)) < ano):
                    ano = int(m.group(1))
        if ano is None:
            sem_ano += 1
            continue
        anos.append(ano)
        d = decadas.setdefault(ano // 10 * 10, {})
        tipo = primeiro(r, 'tipo_fonte')
        d[tipo] = d.get(tipo, 0) + 1
    return {
        'por_decada': [{'decada': k, 'total': sum(v.values()), 'por_tipo': v} for k, v in sorted(decadas.items())],
        'sem_ano': sem_ano,
        'primeiro_ano': min(anos) if anos else None,
        'ultimo_ano': max(anos) if anos else None,
    }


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

    def lugar(r: dict) -> dict:
        """Datas e a primeira cidade (ou país) do endereço, como a ficha mostra."""
        enderecos = [e for e in r['campos'].get('endereco', []) if isinstance(e, dict)]
        cidade = next((e['end_cidade'] for e in enderecos if e.get('end_cidade')), '')
        pais = next((e['end_pais'] for e in enderecos if e.get('end_pais')), '')
        return {'datas': primeiro(r, 'data_entidade'), 'cidade': cidade, 'pais': pais}

    # Periódicos com imagem (em geral a capa), para galerias e destaques na página inicial.
    # Só o tipo organizacao, o mesmo filtro dos links da página inicial (?tipo=organizacao&papel=Jornal...):
    # o número da capa tem de ser o que o link abre. Uma pessoa com papel de periódico é erro de cadastro.
    periodicos = [r for r in dados['registros'] if r['tipo'] == 'organizacao' and papel(r) in PERIODICOS]
    com_imagem = [r for r in periodicos if r['imagens']]
    com_imagem.sort(key=lambda r: (-citados.get(r['idno'], 0), r['titulo']))

    # Onde ficavam os periódicos: cada cidade (e país) do endereço conta uma vez por periódico.
    por_pais: dict = {}
    por_cidade: dict = {}
    pais_da_cidade: dict = {}
    for r in periodicos:
        enderecos = [e for e in r['campos'].get('endereco', []) if isinstance(e, dict)]
        for p in {e['end_pais'] for e in enderecos if e.get('end_pais')}:
            por_pais[p] = por_pais.get(p, 0) + 1
        for e in enderecos:
            if e.get('end_cidade') and e.get('end_pais'):
                pais_da_cidade.setdefault(e['end_cidade'], e['end_pais'])
        for c in {e['end_cidade'] for e in enderecos if e.get('end_cidade')}:
            por_cidade[c] = por_cidade.get(c, 0) + 1

    # Fontes por tipo, por cidade, por mediador (livrarias) e por acervo: os percursos
    # da página inicial, com os valores exatos dos filtros da consulta.
    fontes = [r for r in dados['registros'] if r['tipo'] == 'fonte']
    tipos_fonte: dict = {}
    cidades_fonte: dict = {}
    mediadores: dict = {}
    acervos: dict = {}
    for r in fontes:
        # Todos os valores do campo, como o filtro da consulta conta.
        for campo, destino in (('tipo_fonte', tipos_fonte), ('cidade', cidades_fonte)):
            for valor in {v for v in r['campos'].get(campo, []) if isinstance(v, str) and v}:
                destino[valor] = destino.get(valor, 0) + 1
        for codigo, destino in (('mediador', mediadores), ('acervo', acervos)):
            for i in {l['para'] for l in r['ligacoes'] if l['codigo'] == codigo and l['para'] in por_idno}:
                destino[i] = destino.get(i, 0) + 1
    livrarias = sorted((i for i in mediadores if papel(por_idno[i]) == 'Livraria'), key=lambda i: (-mediadores[i], por_idno[i]['titulo']))
    acervos_ordem = sorted((i for i in acervos if por_idno[i]['tipo'] == 'acervo'), key=lambda i: (-acervos[i], por_idno[i]['titulo']))

    return {
        'gerado_em': dados['gerado_em'],
        'registros': len(dados['registros']),
        'por_tipo': {t: {'total': n, 'rotulo': dados['tipos'].get(t, {}).get('rotulo', t)} for t, n in sorted(tipos.items(), key=lambda x: -x[1])},
        'relacoes': len(pares),
        'com_imagem': sum(1 for r in dados['registros'] if r['imagens']),
        'mais_citados': [{'idno': i, 'titulo': por_idno[i]['titulo'], 'fontes': n, 'papel': papel(por_idno[i]), 'imagem': imagem(por_idno[i])} for i, n in mais_citados],
        'periodicos_com_imagem': [{'idno': r['idno'], 'titulo': r['titulo'], 'papel': papel(r), 'fontes': citados.get(r['idno'], 0), 'imagem': imagem(r), **lugar(r)} for r in com_imagem],
        'periodicos': {
            'total': len(periodicos),
            'citados': sum(1 for i in citados if i in por_idno and papel(por_idno[i]) in PERIODICOS),
            'por_papel': {p: sum(1 for r in periodicos if papel(r) == p) for p in PERIODICOS},
            'por_pais': contagem(por_pais),
            'por_cidade': [{**c, 'pais': pais_da_cidade.get(c['valor'], '')} for c in contagem(por_cidade)[:12]],
        },
        'fontes_no_tempo': fontes_no_tempo(dados, por_idno),
        'tipos_de_fonte': contagem(tipos_fonte),
        'cidades_das_fontes': contagem(cidades_fonte),
        'livrarias': [{'idno': i, 'titulo': por_idno[i]['titulo'], 'fontes': mediadores[i]} for i in livrarias[:8]],
        'acervos': [{'idno': i, 'titulo': por_idno[i]['titulo'], 'nome': primeiro(por_idno[i], 'nome_completo'), 'fontes': acervos[i]} for i in acervos_ordem[:8]],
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
