#!/usr/bin/env python3
"""Endereços antigos das fichas do Banco JFB (Drupal) -> fichas novas em /pt/acervo/.

Roda uma vez, a partir da extração somente leitura do Drupal (a mesma do
CollectiveAccess):

  python3 -I migracao/banco_antigos.py <extração>/saida/banco.json

Gera src/lib/redirecionamentos-banco.json, lido pelo src/middleware.ts:
  destinos: nó do Drupal -> caminho da ficha nova (fonte/435, entidade/318)
  aliases:  endereço amigável do Drupal (fonte/catalogo-...) -> nó

Fonte, suporte, entidade e acervo viraram registros com o mesmo número
(jfb.fonte.435 -> /pt/acervo/fonte/435). Título, mediador e produtor eram
registros intermediários que apontavam para uma entidade: vão para ela. O
cadastro da pesquisa vai para a fonte cadastrada.
"""
import json
import sys
from pathlib import Path

SAIDA = Path(__file__).resolve().parent.parent / 'src' / 'lib' / 'redirecionamentos-banco.json'
PROPRIOS = {'fonte', 'suporte', 'entidade', 'acervo'}
INTERMEDIARIOS = {'titulo': 'entidade', 'mediador': 'entidade', 'produtor': 'entidade', 'cadastro': 'fonte'}


def main(caminho: Path) -> int:
    banco = json.loads(caminho.read_text(encoding='utf-8'))
    destinos, aliases, sem_destino = {}, {}, []
    for nid, r in banco.items():
        tipo = r['tipo']
        if tipo in PROPRIOS:
            destinos[nid] = f'{tipo}/{nid}'
        elif tipo in INTERMEDIARIOS:
            alvo_tipo = INTERMEDIARIOS[tipo]
            alvos = [a for a in r.get('refs', {}).get(alvo_tipo, []) if banco.get(a, {}).get('tipo') == alvo_tipo]
            if not alvos:
                sem_destino.append(nid)
                continue
            destinos[nid] = f'{alvo_tipo}/{alvos[0]}'
        else:
            continue
        alias = (r.get('alias') or '').strip('/')
        if alias and not alias.startswith('http'):
            aliases[alias] = nid
    SAIDA.write_text(json.dumps({'destinos': destinos, 'aliases': aliases}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'{len(destinos)} nós e {len(aliases)} endereços amigáveis em {SAIDA}; {len(sem_destino)} sem destino')
    return 0


if __name__ == '__main__':
    if len(sys.argv) != 2:
        print(__doc__, file=sys.stderr)
        sys.exit(2)
    sys.exit(main(Path(sys.argv[1])))
