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
  clienteId: ID | null; // null: cliente excluído
  clienteNome: string;
  valor: number;
  data: string; // ISO: aaaa-mm-dd
  informacoesAdicionais?: string;
  /** Pix ou dinheiro; ausente nas entradas antigas. */
  formaPagamento?: FormaPagamento;
  /** Quando e por quem foi registrado. */
  dataHora?: string;
  nomeResponsavel?: string;
}
/** Saída = valor pago a um fornecedor cadastrado. A descrição virou observação opcional. */
export interface Saida {
  id: ID;
  fornecedorId: ID | null; // null: fornecedor excluído
  fornecedorNome: string;
  descricao?: string;
  valor: number;
  data: string; // ISO: aaaa-mm-dd
  /** Quando e por quem foi registrado. */
  dataHora?: string;
  nomeResponsavel?: string;
}
/** Um dos dois registros de um possível repetido. */
export interface RegistroParecido { id: ID; data: string; dataHora: string; nomeResponsavel: string; detalhe?: string }
/** Mesma pessoa, mesmo valor e mesma data (ou registrados com menos de 24 horas entre eles): `repetido` foi registrado depois de `original`. */
export interface Duplicado {
  tipo: 'RECEBIMENTO' | 'SAIDA';
  pessoaId: ID;
  pessoaNome: string;
  valor: number;
  original: RegistroParecido;
  repetido: RegistroParecido;
}

export type AcaoHistorico = 'INCLUSAO' | 'EDICAO' | 'EXCLUSAO';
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
/**
 * Exclusão de cliente/fornecedor. Sem marcar nada, só o cadastro sai
 * (as entradas/saídas continuam nos relatórios, sem nome).
 */
export interface OpcoesExclusao {
  senha: string;
  /** Apaga as linhas dele (e das entradas/saídas dele) no Histórico. */
  apagarHistorico: boolean;
  /** Apaga as entradas/saídas dele: os valores saem dos Relatórios. */
  apagarDosRelatorios: boolean;
}
/** Como o cliente pagou (só para registro). */
export type FormaPagamento = 'pix' | 'dinheiro';
/** O que um cliente pediu, anotado em texto livre. */
export interface Pedido {
  id: ID;
  clienteId: ID;
  descricao: string;
  nomeResponsavel: string;
  dataHora: string;
}
export interface RecebimentoForm {
  clienteId: ID;
  /** Quanto o cliente pagou agora (pode ser 0 se só lançou pendente). */
  valor: number;
  /** Quanto o cliente passou a dever: soma no pendente dele (pode ser 0). */
  pendente: number;
  data: string;
  informacoesAdicionais: string;
  /** Opcional: null quando ninguém escolheu. */
  formaPagamento: FormaPagamento | null;
  /** true: a pessoa viu o aviso de repetido e quis salvar mesmo assim. */
  repetidoConfirmado?: boolean;
}
export interface SaidaForm { fornecedorId: ID; descricao: string; valor: number; data: string; repetidoConfirmado?: boolean }
export interface Responsavel { id: ID; nome: string }
/** Quem entrou no app (login). Diferente do responsável, que é escolhido a cada alteração. */
export interface Usuario { usuario: string }
/** Erros de validação por campo, com o nome do campo na API (ex.: "amount"). */
export type ErrosCampo = Record<string, string>;