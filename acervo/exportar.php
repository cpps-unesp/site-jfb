<?php
/**
 * Exporta os registros públicos de um banco do CollectiveAccess para o site do acervo.
 *
 * Roda dentro do contêiner do Providence e só lê: nada é gravado no banco.
 * Leva o que tem acesso público (access = 1): registros, campos com os rótulos
 * do perfil, ligações com o tipo da relação, imagens e conjuntos (sets).
 *
 *   kubectl exec -i <pod> -- php -d memory_limit=1G < exportar.php > acervo.json
 *
 * Variáveis (todas opcionais):
 *   CA_RAIZ           raiz do Providence (padrão /app)
 *   CA_HOST           nome do host, para instalações com um banco por host
 *   CA_TABELAS        tabelas exportadas (padrão ca_objects,ca_entities,ca_collections)
 *   CA_OCULTAR        códigos de campo que não saem do CollectiveAccess
 *   CA_VERSAO_IMAGEM  versão da mídia levada ao site (padrão large)
 *   CA_VERSAO_MINIATURA  versão para listas e cartões (padrão medium)
 *   CA_IDIOMA         idioma das datas e listas (padrão pt_BR)
 *
 * A saída diz, em "imagens", o caminho de cada arquivo dentro de CA_RAIZ, para
 * copiar com tar; e cada registro aponta para o nome que o arquivo terá no site.
 */
error_reporting(E_ERROR | E_PARSE);
if ($h = getenv('CA_HOST')) { $_SERVER['HTTP_HOST'] = $h; }
$raiz = rtrim(getenv('CA_RAIZ') ?: '/app', '/');
chdir($raiz);
require_once($raiz.'/setup.php');
// Datas e listas no idioma do site, não no da linha de comando.
require_once(__CA_APP_DIR__.'/helpers/initializeLocale.php');
require_once(__CA_MODELS_DIR__.'/ca_locales.php');
$g_ui_locale = getenv('CA_IDIOMA') ?: 'pt_BR';
initializeLocale($g_ui_locale);
$g_ui_locale_id = (new ca_locales())->localeCodeToID($g_ui_locale);
foreach (['ca_objects', 'ca_entities', 'ca_collections', 'ca_occurrences', 'ca_places', 'ca_object_representations', 'ca_sets', 'ca_metadata_elements'] as $m) {
	require_once(__CA_MODELS_DIR__."/{$m}.php");
}

const PUBLICO = [1];
$tabelas = array_values(array_filter(array_map('trim', explode(',', getenv('CA_TABELAS') ?: 'ca_objects,ca_entities,ca_collections'))));
$ocultos = array_values(array_filter(array_map('trim', explode(',', getenv('CA_OCULTAR') ?: ''))));
$versao = getenv('CA_VERSAO_IMAGEM') ?: 'large';
define('MINIATURA', getenv('CA_VERSAO_MINIATURA') ?: 'medium');

function avisar($msg) { fwrite(STDERR, $msg."\n"); }
function limpo($v) {
	$texto = trim(preg_replace('/\s+/u', ' ', strip_tags((string)$v)));
	return $texto === '[BLANK]' ? '' : $texto;  // rótulo vazio do CollectiveAccess
}
function rotulo_campo($codigo) {
	static $cache = [];
	return $cache[$codigo] ??= (ca_metadata_elements::getElementLabel($codigo) ?: $codigo);
}

$saida = [
	'formato' => 'acervo-ca/1',
	'gerado_em' => gmdate('c'),
	'banco' => defined('__CA_APP_DISPLAY_NAME__') ? __CA_APP_DISPLAY_NAME__ : __CA_APP_NAME__,
	'tipos' => [],
	'campos' => [],
	'registros' => [],
	'conjuntos' => [],
	'imagens' => [],
];

// Nome do arquivo no site, e o caminho dele dentro do Providence para a cópia.
function arquivo_no_site($rid, $versao, $caminho, $raiz, &$saida) {
	$ext = strtolower(pathinfo($caminho, PATHINFO_EXTENSION)) ?: 'jpg';
	$nome = "rep-{$rid}-{$versao}.{$ext}";
	$saida['imagens'][$nome] = ltrim(substr($caminho, strlen($raiz)), '/');
	return $nome;
}

// Imagens e arquivos de um registro. Objetos têm representações próprias; entidades e
// acervos recebem a imagem por uma relação com a representação (como na carga do JFB).
// Imagem vai na versão reduzida; o que não é imagem (um PDF) vai como arquivo original,
// para baixar, como o "Arquivos" do site antigo.
function midia_de($t, $tabela, $versao, $raiz, &$saida) {
	$reps = [];
	if (method_exists($t, 'getRepresentations') && $tabela === 'ca_objects') {
		foreach (($t->getRepresentations([$versao], null, ['checkAccess' => PUBLICO]) ?: []) as $r) {
			$reps[] = (int)$r['representation_id'];
		}
	} else {
		foreach (($t->getRelatedItems('ca_object_representations', ['checkAccess' => PUBLICO, 'returnAs' => 'ids']) ?: []) as $rid) {
			$reps[] = (int)$rid;
		}
	}
	$lista = [];
	$arquivos = [];
	foreach (array_unique($reps) as $rid) {
		$rep = new ca_object_representations($rid);
		if (!$rep->getPrimaryKey() || !in_array((int)$rep->get('access'), PUBLICO, true)) { continue; }
		$tipo_midia = (string)($rep->getMediaInfo('media', 'original')['MIMETYPE'] ?? '');
		if ($tipo_midia !== '' && !str_starts_with($tipo_midia, 'image/')) {
			$original = $rep->getMediaPath('media', 'original');
			if (!$original || !is_file($original)) { avisar("sem arquivo original na representação {$rid}"); continue; }
			$arquivos[] = [
				'arquivo' => arquivo_no_site($rid, 'original', $original, $raiz, $saida),
				'nome' => limpo($rep->get('original_filename')),  // vazio quando a carga não guardou o nome
				'tipo' => $tipo_midia,
			];
			continue;
		}
		$caminho = $rep->getMediaPath('media', $versao);
		if (!$caminho || !is_file($caminho)) { avisar("sem arquivo {$versao} na representação {$rid}"); continue; }
		$info = $rep->getMediaInfo('media', $versao) ?: [];
		$item = [
			'arquivo' => arquivo_no_site($rid, $versao, $caminho, $raiz, $saida),
			'largura' => (int)($info['WIDTH'] ?? 0),
			'altura' => (int)($info['HEIGHT'] ?? 0),
			'legenda' => limpo($rep->get('ca_object_representations.preferred_labels.name')),
		];
		$mini = $rep->getMediaPath('media', MINIATURA);
		if ($mini && is_file($mini)) { $item['miniatura'] = arquivo_no_site($rid, MINIATURA, $mini, $raiz, $saida); }
		$lista[] = $item;
	}
	return [$lista, $arquivos];
}

foreach ($tabelas as $tabela) {
	$ids = $tabela::find(['deleted' => 0, 'access' => 1], ['returnAs' => 'ids']) ?: [];
	avisar("{$tabela}: ".count($ids).' registros públicos');
	foreach ($ids as $id) {
		$t = new $tabela($id);
		if (!$t->getPrimaryKey()) { continue; }
		$tipo = $t->getTypeCode();
		$saida['tipos'][$tipo] ??= ['tabela' => $tabela, 'rotulo' => $t->getTypeName()];

		$campos = [];
		foreach (($t->getApplicableElementCodes($t->getTypeID(), false, false) ?: []) as $codigo) {
			if (in_array($codigo, $ocultos, true)) { continue; }
			$composto = ((int)ca_metadata_elements::getElementDatatype($codigo) === 0);
			$valores = [];
			if ($composto) {
				$estrutura = $t->get("{$tabela}.{$codigo}", ['returnWithStructure' => true, 'convertCodesToDisplayText' => true]) ?: [];
				foreach (($estrutura[$id] ?? []) as $atributo) {
					$partes = [];
					foreach ($atributo as $sub => $v) {
						// *_sort_ é a chave de ordenação interna das datas, não um valor
						if (in_array($sub, $ocultos, true) || str_ends_with($sub, '_sort_') || !is_scalar($v) || limpo($v) === '') { continue; }
						$partes[$sub] = limpo($v);
						$saida['campos'][$sub] ??= ['rotulo' => rotulo_campo($sub)];
					}
					if ($partes) { $valores[] = $partes; }
				}
			} else {
				foreach ((array)$t->get("{$tabela}.{$codigo}", ['returnAsArray' => true, 'convertCodesToDisplayText' => true]) as $v) {
					if (is_scalar($v) && limpo($v) !== '') { $valores[] = limpo($v); }
				}
			}
			if ($valores) {
				$campos[$codigo] = $valores;
				$saida['campos'][$codigo] ??= ['rotulo' => rotulo_campo($codigo), 'composto' => $composto];
			}
		}

		$ligacoes = [];
		foreach ($tabelas as $outra) {
			foreach (($t->getRelatedItems($outra, ['checkAccess' => PUBLICO, 'returnAs' => 'data']) ?: []) as $r) {
				if (empty($r['idno'])) { continue; }
				$ligacoes[] = ['para' => $r['idno'], 'tipo' => limpo($r['relationship_typename'] ?? ''), 'codigo' => $r['relationship_type_code'] ?? ''];
			}
		}

		[$imagens, $arquivos] = midia_de($t, $tabela, $versao, $raiz, $saida);
		$saida['registros'][] = [
			'idno' => $t->get('idno'),
			'tipo' => $tipo,
			'titulo' => limpo($t->get("{$tabela}.preferred_labels")),
			'campos' => $campos,
			'ligacoes' => $ligacoes,
			'imagens' => $imagens,
			'arquivos' => $arquivos,
		];
	}
}

// Conjuntos públicos, com a ordem e a descrição de cada item (destaques, Histórias).
foreach ((ca_sets::find(['deleted' => 0, 'access' => 1], ['returnAs' => 'ids']) ?: []) as $sid) {
	$s = new ca_sets($sid);
	$tabela_set = Datamodel::getTableName($s->get('table_num'));
	$itens = [];
	foreach (($s->getItems(['checkAccess' => PUBLICO, 'returnItemAttributes' => ['set_item_description']]) ?: []) as $porLocale) {
		foreach ($porLocale as $item) {
			$alvo = new $tabela_set($item['row_id']);
			if (!$alvo->getPrimaryKey()) { continue; }
			$itens[(int)$item['rank'] * 100000 + (int)$item['item_id']] = ['idno' => $alvo->get('idno'), 'descricao' => limpo($item['ca_attribute_set_item_description'] ?? $item['set_item_description'] ?? '')];
			break;
		}
	}
	ksort($itens);
	$saida['conjuntos'][] = [
		'codigo' => $s->get('set_code'),
		'titulo' => limpo($s->get('ca_sets.preferred_labels.name')),
		'descricao' => limpo($s->get('ca_sets.set_description')),
		'itens' => array_values($itens),
	];
}

avisar(count($saida['registros']).' registros, '.count($saida['imagens']).' imagens, '.count($saida['conjuntos']).' conjuntos');
echo json_encode($saida, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
