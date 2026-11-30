export type ID = number;

export interface Cliente {
  id: ID;
  nome: string;
  outrasInformacoes?: string;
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
  dataHora: string;
}
export interface RelatorioPeriodo {
  dataInicio: string;
  dataFim: string;
  totalRecebimentos: number;
  totalSaidas: number;
  resultado: number;
}

export interface Periodo { dataInicio: string | null; dataFim: string | null }
export interface FiltroRecebimento extends Partial<Periodo> { clienteId?: ID }

export interface PessoaDados { nome: string; outrasInformacoes: string }
export interface RecebimentoForm {
  clienteId: ID;
  valor: number;
  data: string;
  informacoesAdicionais: string;
}
export interface SaidaForm { fornecedorId: ID; descricao: string; valor: number; data: string }
export interface Responsavel { id: ID; nome: string }