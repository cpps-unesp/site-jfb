// Formato da exportação do CollectiveAccess (acervo/exportar.php, "acervo-ca/1").
// O mesmo formato serve a qualquer banco: os rótulos dos tipos e dos campos vêm
// do perfil do banco, e o site só escolhe o que mostrar (src/acervo/config.ts).

export interface Exportacao {
  formato: 'acervo-ca/1';
  gerado_em: string;
  banco: string;
  tipos: Record<string, { tabela: string; rotulo: string }>;
  campos: Record<string, { rotulo: string; composto?: boolean }>;
  registros: Registro[];
  conjuntos: Conjunto[];
}

// Valor de um campo simples, ou de um campo composto (endereço, link...), cujas
// partes vêm pelo código do subcampo.
export type Valor = string | Record<string, string>;

export interface Registro {
  idno: string;
  tipo: string;
  titulo: string;
  campos: Record<string, Valor[]>;
  ligacoes: Ligacao[];
  imagens: Imagem[];
  // O que não é imagem (PDF), para baixar. Exportações antigas não têm o campo.
  arquivos?: Arquivo[];
}

export interface Arquivo {
  arquivo: string;
  nome: string;
  tipo: string;
}

// Ligação vista a partir do registro: "cita o periódico", "é citado em"...
export interface Ligacao {
  para: string;
  tipo: string;
  codigo: string;
}

export interface Imagem {
  arquivo: string;
  miniatura?: string;
  largura: number;
  altura: number;
  legenda: string;
}

export interface Conjunto {
  codigo: string;
  titulo: string;
  descricao: string;
  itens: { idno: string; descricao: string }[];
}
