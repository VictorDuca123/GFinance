import {
  AcaoHistorico, Atividade, Cliente, Duplicado, EntradaRegistrada, FormaPagamento, Fornecedor, ID, Pedido, OpcoesExclusao, PaginaHistorico, PessoaDados, Recebimento,
  RecebimentoForm, RelatorioMes, RelatorioPeriodo, Responsavel, Saida, SaidaForm, TipoRegistro,
} from '../types';
import { detalheDaEntrada } from '../utils/format';

/**
 * ÚNICO lugar que conhece o formato JSON da API. Os nomes abaixo são a PROPOSTA enviada
 * à Pessoa A: ajuste-os conforme o que ela documentar (etapa A6).
 */
type Dinheiro = number | string; // o Spring pode serializar decimais como número ou texto

export interface ResponsavelDTO { id: ID; name: string }
/** GET /api/auth/me */
export interface UsuarioDTO { username: string }
/** POST /api/auth/device-login (só no celular). O token nunca vai para log nem para a tela. */
export interface LoginDeAparelhoDTO { token: string; expiresAt: string; username: string }
export interface ClienteDTO {
  id: ID; name: string; otherInfo?: string | null;
  totalToReceive: Dinheiro; totalReceived: Dinheiro; pendingAmount: Dinheiro;
}
export interface ListaClientesDTO { items: ClienteDTO[]; totalPending: Dinheiro }
/** totalPaid: NOVO (pedido à Pessoa A) — soma das saídas do fornecedor. */
export interface FornecedorDTO { id: ID; name: string; otherInfo?: string | null; totalPaid?: Dinheiro | null }
export type FormaPagamentoDTO = 'PIX' | 'CASH';
export interface RecebimentoDTO {
  id: ID; clientId: ID | null; clientName: string; amount: Dinheiro; date: string; additionalInfo?: string | null;
  paymentMethod?: FormaPagamentoDTO | null; responsibleName?: string | null; dateTime?: string | null;
}
/** GET/POST /api/clients/{id}/orders */
export interface PedidoDTO { id: ID; clientId: ID; description: string; responsibleName: string; dateTime: string }
/** POST /api/receipts: id nulo quando só foi lançado pendente; pendingAdded = quanto somou na dívida. */
export interface EntradaRegistradaDTO extends Omit<RecebimentoDTO, 'id'> { id: ID | null; pendingAdded?: Dinheiro | null }
/** supplierId e supplierName: NOVOS (pedido à Pessoa A). description passou a ser opcional. */
export interface SaidaDTO {
  id: ID; supplierId: ID | null; supplierName: string; description?: string | null; amount: Dinheiro; date: string;
  responsibleName?: string | null; dateTime?: string | null;
}
interface RegistroParecidoDTO {
  id: ID; date: string; dateTime: string; responsibleName: string; description?: string | null; paymentMethod?: FormaPagamentoDTO | null;
}
/** GET /api/duplicates */
export interface DuplicadoDTO {
  recordType: 'RECEBIMENTO' | 'SAIDA'; personId: ID; personName: string; amount: Dinheiro;
  original: RegistroParecidoDTO; repeated: RegistroParecidoDTO;
}
export interface AtividadeDTO {
  id: ID; responsibleName: string; action: AcaoHistorico; recordType: TipoRegistro; recordId: ID;
  recordName?: string | null; amount?: Dinheiro | null; dateTime: string;
}
/** GET /api/activities: página do histórico (page começa em 0). */
export interface PaginaAtividadesDTO { items: AtividadeDTO[]; page: number; size: number; totalItems: number }
/** GET /api/reports/monthly?months=6: um item por mês ("aaaa-mm"). */
export interface RelatorioMesDTO { month: string; totalReceipts: Dinheiro; totalOutflows: Dinheiro; result: Dinheiro }
export interface RelatorioDTO {
  startDate: string; endDate: string; totalReceipts: Dinheiro; totalOutflows: Dinheiro; result: Dinheiro;
}

const num = (v: Dinheiro) => Number(v);
const opt = (v?: string | null) => v ?? undefined;

export const paraResponsavel = (d: ResponsavelDTO): Responsavel => ({ id: d.id, nome: d.name });

export const paraCliente = (d: ClienteDTO): Cliente => ({
  id: d.id,
  nome: d.name,
  outrasInformacoes: opt(d.otherInfo),
  totalAReceber: num(d.totalToReceive),
  totalRecebido: num(d.totalReceived),
  // Pendente = max(totalToReceive - totalReceived, 0), calculado pelo servidor. Sem crédito: nunca negativo.
  valorPendente: Math.max(num(d.pendingAmount), 0),
});

export const paraFornecedor = (d: FornecedorDTO): Fornecedor => ({
  id: d.id,
  nome: d.name,
  outrasInformacoes: opt(d.otherInfo),
  // Enquanto a API não mandar o campo, mostra 0 (a lista diz "Nenhuma saída ainda").
  totalPago: d.totalPaid == null ? 0 : num(d.totalPaid),
});

const paraForma = (f?: FormaPagamentoDTO | null): FormaPagamento | undefined =>
  (f === 'PIX' ? 'pix' : f === 'CASH' ? 'dinheiro' : undefined);

export const paraRecebimento = (d: RecebimentoDTO): Recebimento => ({
  id: d.id,
  clienteId: d.clientId,
  clienteNome: d.clientName,
  valor: num(d.amount),
  data: d.date.slice(0, 10),
  informacoesAdicionais: opt(d.additionalInfo),
  formaPagamento: paraForma(d.paymentMethod),
  dataHora: opt(d.dateTime),
  nomeResponsavel: opt(d.responsibleName),
});

export const paraPedido = (d: PedidoDTO): Pedido => ({
  id: d.id,
  clienteId: d.clientId,
  descricao: d.description,
  nomeResponsavel: d.responsibleName,
  dataHora: d.dateTime,
});

const FORMA_PARA_API: Record<FormaPagamento, FormaPagamentoDTO> = { pix: 'PIX', dinheiro: 'CASH' };

export const paraEntradaRegistrada = (d: EntradaRegistradaDTO): EntradaRegistrada => ({
  recebimentoId: d.id,
  valor: num(d.amount),
  pendenteLancado: d.pendingAdded == null ? 0 : num(d.pendingAdded),
  data: d.date.slice(0, 10),
});

export const paraSaida = (d: SaidaDTO): Saida => ({
  id: d.id,
  fornecedorId: d.supplierId,
  fornecedorNome: d.supplierName,
  descricao: opt(d.description),
  valor: num(d.amount),
  data: d.date.slice(0, 10),
  dataHora: opt(d.dateTime),
  nomeResponsavel: opt(d.responsibleName),
});

const paraRegistroParecido = (d: RegistroParecidoDTO) => ({
  id: d.id,
  data: d.date.slice(0, 10),
  dataHora: d.dateTime,
  nomeResponsavel: d.responsibleName,
  detalhe: detalheDaEntrada(paraForma(d.paymentMethod), opt(d.description)),
});

export const paraDuplicado = (d: DuplicadoDTO): Duplicado => ({
  tipo: d.recordType,
  pessoaId: d.personId,
  pessoaNome: d.personName,
  valor: num(d.amount),
  original: paraRegistroParecido(d.original),
  repetido: paraRegistroParecido(d.repeated),
});

export const paraAtividade = (d: AtividadeDTO): Atividade => ({
  id: d.id,
  nomeResponsavel: d.responsibleName,
  acao: d.action,
  tipoRegistro: d.recordType,
  idRegistro: d.recordId,
  nomeRegistro: opt(d.recordName),
  valor: d.amount == null ? undefined : num(d.amount),
  dataHora: d.dateTime,
});

export const paraPaginaHistorico = (d: PaginaAtividadesDTO): PaginaHistorico => ({
  itens: d.items.map(paraAtividade),
  pagina: d.page,
  tamanho: d.size,
  totalItens: d.totalItems,
});

export const paraRelatorioMes = (d: RelatorioMesDTO): RelatorioMes => ({
  mes: d.month.slice(0, 7),
  totalRecebimentos: num(d.totalReceipts),
  totalSaidas: num(d.totalOutflows),
  resultado: num(d.result),
});

export const paraRelatorio = (d: RelatorioDTO): RelatorioPeriodo => ({
  dataInicio: d.startDate,
  dataFim: d.endDate,
  totalRecebimentos: num(d.totalReceipts),
  totalSaidas: num(d.totalOutflows),
  resultado: num(d.result),
});

// Corpos enviados nas gravações. O id do responsável vai junto (RF08).
export const corpoPessoa = (d: PessoaDados, responsavelId: ID) => ({
  name: d.nome,
  otherInfo: d.outrasInformacoes || null,
  responsibleId: responsavelId,
});

// Cliente: o mesmo corpo + "Valor que deve" (vazio = 0, sem dívida).
export const corpoCliente = (d: PessoaDados, responsavelId: ID) => ({
  ...corpoPessoa(d, responsavelId),
  totalToReceive: d.totalAReceber ?? 0,
});

export const corpoRecebimento = (f: RecebimentoForm, responsavelId: ID) => ({
  clientId: f.clienteId,
  amount: f.valor,
  pendingAmount: f.pendente,
  date: f.data,
  additionalInfo: f.informacoesAdicionais || null,
  responsibleId: responsavelId,
  paymentMethod: f.formaPagamento ? FORMA_PARA_API[f.formaPagamento] : null,
  ...(f.repetidoConfirmado ? { duplicateConfirmed: true } : {}),
});

export const corpoExclusao = (o: OpcoesExclusao, responsavelId: ID) => ({
  password: o.senha,
  deleteRecords: o.apagarHistorico,
  deleteReports: o.apagarDosRelatorios,
  responsibleId: responsavelId,
});

export const corpoSaida = (f: SaidaForm, responsavelId: ID) => ({
  supplierId: f.fornecedorId,
  description: f.descricao || null,
  amount: f.valor,
  date: f.data,
  responsibleId: responsavelId,
  ...(f.repetidoConfirmado ? { duplicateConfirmed: true } : {}),
});

/*
 * Erros de campo: a API devolve o nome do campo em inglês ({ field: "amount" }).
 * Estes mapas dizem em qual campo de cada formulário o erro deve aparecer.
 */
/** Campos da tela de exclusão. */
export const CAMPOS_EXCLUSAO = { password: 'senha', responsibleId: 'responsavel' } as const;
export const CAMPOS_PESSOA = { name: 'nome', otherInfo: 'observacao', totalToReceive: 'valor' } as const;
export const CAMPOS_RECEBIMENTO = {
  clientId: 'cliente', amount: 'valor', date: 'data', additionalInfo: 'observacao',
} as const;
export const CAMPOS_SAIDA = {
  supplierId: 'fornecedor', amount: 'valor', date: 'data', description: 'observacao',
} as const;

/** { amount: "…" } → { valor: "…" }. Campos que o formulário não conhece ficam de fora (a mensagem geral já os cita). */
export function errosDoFormulario<M extends Record<string, string>>(
  campos: Record<string, string>,
  mapa: M,
): Partial<Record<M[keyof M], string>> {
  const saida: Partial<Record<M[keyof M], string>> = {};
  Object.entries(campos).forEach(([campoApi, msg]) => {
    const local = mapa[campoApi] as M[keyof M] | undefined;
    if (local && !saida[local]) saida[local] = msg;
  });
  return saida;
}
