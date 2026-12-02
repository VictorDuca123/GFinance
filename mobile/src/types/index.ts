export type ID = number;

export interface Cliente {
  id: ID;
  nome: string;
  outrasInformacoes?: string;
  /** "Valor que deve": informado no cadastro (0 = sem dívida). */
  totalAReceber: number;
  totalRecebido: number;
  valorPendente: number;
}
export interface Fornecedor {
  id: ID;
  nome: string;
  outrasInformacoes?: string;
  /** Soma das saídas pagas a este fornecedor (calculada pelo servidor). */
  totalPago: number;
}
export interface Recebimento {
  id: ID;
  clienteId: ID;
  clienteNome: string;
  valor: number;
  data: string; // ISO: aaaa-mm-dd
  informacoesAdicionais?: string;
}
/** Saída = valor pago a um fornecedor cadastrado. A descrição virou observação opcional. */
export interface Saida {
  id: ID;
  fornecedorId: ID;
  fornecedorNome: string;
  descricao?: string;
  valor: number;
  data: string; // ISO: aaaa-mm-dd
}

export type AcaoHistorico = 'INCLUSAO' | 'EDICAO';
export type TipoRegistro = 'CLIENTE' | 'FORNECEDOR' | 'RECEBIMENTO' | 'SAIDA';
export interface Atividade {
  id: ID;
  nomeResponsavel: string;
  acao: AcaoHistorico;
  tipoRegistro: TipoRegistro;
  idRegistro: ID;
  /** Nome do registro alterado (cliente, fornecedor…); pode faltar em registros antigos. */
  nomeRegistro?: string;
  /** Valor envolvido (entrada, saída…), quando houver. */
  valor?: number;
  dataHora: string;
}
export interface PaginaHistorico {
  itens: Atividade[];
  pagina: number; // começa em 0
  tamanho: number;
  totalItens: number;
}
export interface RelatorioPeriodo {
  dataInicio: string;
  dataFim: string;
  totalRecebimentos: number;
  totalSaidas: number;
  resultado: number;
}
/** Um mês do gráfico de relatórios, já somado pelo servidor. */
export interface RelatorioMes {
  mes: string; // "aaaa-mm"
  totalRecebimentos: number;
  totalSaidas: number;
  resultado: number;
}

export interface Periodo { dataInicio: string | null; dataFim: string | null }
export interface FiltroRecebimento extends Partial<Periodo> { clienteId?: ID }
export interface FiltroHistorico extends Partial<Periodo> { pagina?: number; tamanho?: number }

export interface PessoaDados {
  nome: string;
  outrasInformacoes: string;
  /** Só clientes: "Valor que deve" (vazio = 0). */
  totalAReceber?: number;
}
/** Resposta ao registrar uma entrada. recebimentoId é null quando só foi lançado pendente. */
export interface EntradaRegistrada {
  recebimentoId: ID | null;
  valor: number;
  pendenteLancado: number;
  data: string;
}
export interface RecebimentoForm {
  clienteId: ID;
  /** Quanto o cliente pagou agora (pode ser 0 se só lançou pendente). */
  valor: number;
  /** Quanto o cliente passou a dever: soma no pendente dele (pode ser 0). */
  pendente: number;
  data: string;
  informacoesAdicionais: string;
}
export interface SaidaForm { fornecedorId: ID; descricao: string; valor: number; data: string }
export interface Responsavel { id: ID; nome: string }
/** Quem entrou no app (login). Diferente do responsável, que é escolhido a cada alteração. */
export interface Usuario { usuario: string }
/** Erros de validação por campo, com o nome do campo na API (ex.: "amount"). */
export type ErrosCampo = Record<string, string>;