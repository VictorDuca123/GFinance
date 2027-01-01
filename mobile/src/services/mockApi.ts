import {
  AcaoHistorico, Atividade, Cliente, Duplicado, FiltroHistorico, FiltroRecebimento, Fornecedor, ID, PaginaHistorico, PessoaDados,
  EntradaRegistrada, OpcoesExclusao, Pedido, Recebimento, RecebimentoForm, RelatorioMes, RelatorioPeriodo, Responsavel, Saida, SaidaForm, TipoRegistro, Usuario,
} from '../types';
import {
  ClienteRegistro, criarDadosDemo, FornecedorRegistro, RecebimentoRegistro, RESPONSAVEIS_DEMO, SaidaRegistro,
} from './dadosDemo';
import { detalheDaEntrada } from '../utils/format';
import { ApiError, MSG_BLOQUEADO, MSG_CREDENCIAIS, MSG_SESSAO_EXPIRADA } from './http';
import { avisarSessaoExpirada } from './sessao';

/* CAMADA DE DADOS FICTÍCIA: imita o formato e as regras da API real (httpApi.ts). */
export const MOCK_FORCAR_ERRO = false;
export const MOCK_FORCAR_ERRO_RESPONSAVEIS = false;
/** true = a sessão do mock expira 30 s depois de cada login (para testar o aviso de sessão expirada). */
export const MOCK_FORCAR_SESSAO_EXPIRADA = false;
const LATENCIA_MS = 400;

/*
 * Login fictício: qualquer usuário de teste (ex.: "ana.teste") com a senha de teste abaixo.
 * Senha errada → 401; 5 erros seguidos → 423 por 1 minuto. Nada disso vale para a API real.
 */
const SENHA_DE_TESTE = 'teste12345';
/** Senha de exclusão no modo de demonstração. */
const SENHA_DE_EXCLUSAO = 'excluir123';
const MAX_TENTATIVAS = 5;
const BLOQUEIO_MS = 60 * 1000;
const EXPIRA_FORCADO_MS = 30 * 1000;
let sessao: { usuario: string; desde: number } | null = null;
const falhas = new Map<string, { erros: number; bloqueadoAte: number }>();

async function simularLatencia(): Promise<void> {
  await new Promise<void>((r) => setTimeout(r, LATENCIA_MS));
}

/** Imita o backend: sem sessão (ou com ela vencida), qualquer rota de dados responde 401. */
function exigirSessao(): void {
  if (sessao && MOCK_FORCAR_SESSAO_EXPIRADA && Date.now() - sessao.desde > EXPIRA_FORCADO_MS) sessao = null;
  if (!sessao) {
    avisarSessaoExpirada();
    throw new ApiError(MSG_SESSAO_EXPIRADA, 'sessao_expirada', 401);
  }
}

async function simularRede(): Promise<void> {
  await simularLatencia();
  exigirSessao();
  if (MOCK_FORCAR_ERRO) throw new ApiError('Falha de conexão simulada.', 'conexao');
}

/** Imita o erro 422 da API: { status, message, errors: [{ field, message }] }. */
function erroDeCampo(campo: string, mensagem: string): ApiError {
  return new ApiError(mensagem, 'validacao', 422, { [campo]: mensagem });
}

const normalizar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const arred = (n: number) => Math.round(n * 100) / 100;
const noPeriodo = (data: string, ini?: string | null, fim?: string | null) =>
  (!ini || data >= ini) && (!fim || data <= fim);
const pad = (n: number) => String(n).padStart(2, '0');

// Dados inventados do modo demonstração (dadosDemo.ts). Recomeçam do zero a cada entrada na demonstração.
const clientes: ClienteRegistro[] = [];
const fornecedores: FornecedorRegistro[] = [];
const recebimentos: RecebimentoRegistro[] = [];
const saidas: SaidaRegistro[] = [];
const pedidos: Pedido[] = [];
const atividades: Atividade[] = [];
const responsaveis: Responsavel[] = RESPONSAVEIS_DEMO;
const proximo = { cliente: 1, fornecedor: 1, recebimento: 1, saida: 1, atividade: 1, pedido: 1 };

// Idempotency-Key já processadas: repetir a mesma chave devolve o registro já gravado, sem duplicar.
const respostasEntrada = new Map<string, EntradaRegistrada>();
const chavesSaida = new Map<string, ID>();
/** Possíveis repetidos que alguém decidiu manter: "RECEBIMENTO:12". */
const mantidos = new Set<string>();

/** Volta os dados fictícios ao começo: o que alguém mexeu ou excluiu na demonstração anterior some. */
function recomecarDados(): void {
  const d = criarDadosDemo();
  clientes.splice(0, clientes.length, ...d.clientes);
  fornecedores.splice(0, fornecedores.length, ...d.fornecedores);
  recebimentos.splice(0, recebimentos.length, ...d.recebimentos);
  saidas.splice(0, saidas.length, ...d.saidas);
  pedidos.splice(0, pedidos.length, ...d.pedidos);
  atividades.splice(0, atividades.length, ...d.atividades);
  proximo.cliente = clientes.length + 1;
  proximo.fornecedor = fornecedores.length + 1;
  proximo.recebimento = recebimentos.length + 1;
  proximo.saida = saidas.length + 1;
  proximo.pedido = pedidos.length + 1;
  proximo.atividade = atividades.length + 1;
  respostasEntrada.clear();
  chavesSaida.clear();
  mantidos.clear();
}
recomecarDados();

/** Imita o backend: confere a senha de exclusão e apaga conforme as caixas marcadas. */
function excluirDoMock(
  tipo: 'CLIENTE' | 'FORNECEDOR', id: ID, o: OpcoesExclusao, responsavelId: ID,
) {
  if (!o.senha) throw erroDeCampo('password', 'Informe a senha de exclusão.');
  if (o.senha !== SENHA_DE_EXCLUSAO) throw erroDeCampo('password', 'Senha de exclusão incorreta.');
  const responsavel = exigirResponsavel(responsavelId);
  const cadastro = tipo === 'CLIENTE' ? clientes : fornecedores;
  const i = cadastro.findIndex((x) => x.id === id);
  if (i < 0) throw new ApiError(tipo === 'CLIENTE' ? 'Cliente não encontrado.' : 'Fornecedor não encontrado.', 'nao_encontrado', 404);
  const tipoMov = tipo === 'CLIENTE' ? 'RECEBIMENTO' : 'SAIDA';
  const movimentos: { id: ID; clienteId?: ID | null; fornecedorId?: ID | null }[] = tipo === 'CLIENTE' ? recebimentos : saidas;
  const doDono = (m: (typeof movimentos)[number]) => (tipo === 'CLIENTE' ? m.clienteId : m.fornecedorId) === id;
  const ids = new Set(movimentos.filter(doDono).map((m) => m.id));
  if (o.apagarHistorico) {
    for (let k = atividades.length - 1; k >= 0; k--) {
      const a = atividades[k];
      if ((a.tipoRegistro === tipo && a.idRegistro === id) || (a.tipoRegistro === tipoMov && ids.has(a.idRegistro))) {
        atividades.splice(k, 1);
      }
    }
  }
  for (let k = movimentos.length - 1; k >= 0; k--) {
    if (!doDono(movimentos[k])) continue;
    if (o.apagarDosRelatorios) movimentos.splice(k, 1);
    else if (tipo === 'CLIENTE') movimentos[k].clienteId = null;
    else movimentos[k].fornecedorId = null;
  }
  cadastro.splice(i, 1);
  // Como no banco: os pedidos do cliente saem junto com ele.
  if (tipo === 'CLIENTE') {
    for (let p = pedidos.length - 1; p >= 0; p--) if (pedidos[p].clienteId === id) pedidos.splice(p, 1);
  }
  registrar('EXCLUSAO', tipo, id, responsavel);
}

/** Imita o backend: apaga uma única entrada ou saída (sem senha). */
function excluirLancamento(tipo: 'RECEBIMENTO' | 'SAIDA', id: ID, responsavelId: ID) {
  const responsavel = exigirResponsavel(responsavelId);
  const lista: { id: ID }[] = tipo === 'RECEBIMENTO' ? recebimentos : saidas;
  const i = lista.findIndex((x) => x.id === id);
  if (i < 0) {
    throw new ApiError(`Esta ${tipo === 'RECEBIMENTO' ? 'entrada' : 'saída'} não existe mais. Ela pode já ter sido apagada.`, 'nao_encontrado', 404);
  }
  lista.splice(i, 1);
  registrar('EXCLUSAO', tipo, id, responsavel);
}

function paraCliente(r: ClienteRegistro): Cliente {
  const totalRecebido = arred(recebimentos.filter((x) => x.clienteId === r.id).reduce((s, x) => s + x.valor, 0));
  // Pendente = max(valor que deve - já pagou, 0). Sem crédito: pagar a mais deixa o pendente em 0.
  return { ...r, totalRecebido, valorPendente: Math.max(arred(r.totalAReceber - totalRecebido), 0) };
}
/** Quando e por quem foi registrado: vem da linha de inclusão no histórico. */
function inclusao(tipo: Duplicado['tipo'], id: ID) {
  const a = atividades.find((x) => x.acao === 'INCLUSAO' && x.tipoRegistro === tipo && x.idRegistro === id);
  return { dataHora: a?.dataHora, nomeResponsavel: a?.nomeResponsavel };
}
function paraRecebimento(r: RecebimentoRegistro): Recebimento {
  return { ...r, ...inclusao('RECEBIMENTO', r.id), clienteNome: clientes.find((c) => c.id === r.clienteId)?.nome ?? 'Cliente excluído' };
}
// Imita o backend: o total pago é a soma das saídas do fornecedor.
function paraFornecedor(f: FornecedorRegistro): Fornecedor {
  const totalPago = arred(saidas.filter((s) => s.fornecedorId === f.id).reduce((t, s) => t + s.valor, 0));
  return { ...f, totalPago };
}
function paraSaida(s: SaidaRegistro): Saida {
  return { ...s, ...inclusao('SAIDA', s.id), fornecedorNome: fornecedores.find((f) => f.id === s.fornecedorId)?.nome ?? 'Fornecedor excluído' };
}

// Imita o backend (RF08, RNF04): o id precisa existir e estar ativo; senão rejeita ANTES de gravar.
function exigirResponsavel(id: ID): Responsavel {
  const r = responsaveis.find((x) => x.id === id);
  if (!r) throw new ApiError('Responsável inexistente ou inativo.', 'validacao', 422);
  return r;
}

function validarPessoa(d: PessoaDados) {
  if (!d.nome.trim()) throw erroDeCampo('name', 'Informe o nome.');
  if (d.totalAReceber !== undefined && d.totalAReceber < 0) {
    throw erroDeCampo('totalToReceive', 'O valor que deve não pode ser negativo.');
  }
}

function validarLancamento(valor: number, data: string) {
  if (!(valor > 0)) throw erroDeCampo('amount', 'O valor deve ser maior que zero.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw erroDeCampo('date', 'Informe uma data válida.');
}

function registrar(
  acao: AcaoHistorico, tipoRegistro: TipoRegistro, idRegistro: ID, responsavel: Responsavel,
  nomeRegistro?: string, valor?: number,
) {
  atividades.push({
    id: proximo.atividade++, nomeResponsavel: responsavel.nome, acao, tipoRegistro, idRegistro,
    nomeRegistro, valor, dataHora: new Date().toISOString(),
  });
}

/** Modo demonstração: entra direto com os dados fictícios (a senha já foi conferida em modoDemo.ts). */
export function iniciarSessaoDemo(usuario: string): void {
  falhas.clear();
  recomecarDados();
  sessao = { usuario: usuario.trim(), desde: Date.now() };
}

export const authApi = {
  async entrar(usuario: string, senha: string): Promise<void> {
    await simularLatencia();
    const chave = usuario.trim().toLowerCase();
    const f = falhas.get(chave) ?? { erros: 0, bloqueadoAte: 0 };
    if (f.bloqueadoAte > Date.now()) throw new ApiError(MSG_BLOQUEADO, 'bloqueado', 423);
    if (!chave || senha !== SENHA_DE_TESTE) {
      f.erros += 1;
      if (f.erros >= MAX_TENTATIVAS) {
        falhas.set(chave, { erros: 0, bloqueadoAte: Date.now() + BLOQUEIO_MS });
        throw new ApiError(MSG_BLOQUEADO, 'bloqueado', 423);
      }
      falhas.set(chave, f);
      throw new ApiError(MSG_CREDENCIAIS, 'credenciais', 401);
    }
    falhas.delete(chave);
    sessao = { usuario: usuario.trim(), desde: Date.now() };
  },
  async sair(): Promise<void> {
    await simularLatencia();
    sessao = null;
  },
  async quemSouEu(): Promise<Usuario | null> {
    await simularLatencia();
    if (sessao && MOCK_FORCAR_SESSAO_EXPIRADA && Date.now() - sessao.desde > EXPIRA_FORCADO_MS) sessao = null;
    return sessao ? { usuario: sessao.usuario } : null;
  },
};

export const responsaveisApi = {
  // Devolve cópias para nenhuma tela conseguir alterar a lista original.
  async listar(): Promise<Responsavel[]> {
    await simularLatencia();
    exigirSessao();
    if (MOCK_FORCAR_ERRO_RESPONSAVEIS) throw new ApiError('Falha de conexão simulada.', 'conexao');
    return responsaveis.map((r) => ({ ...r }));
  },
};

export const clientesApi = {
  async listar({ busca = '', somentePendentes = false }: { busca?: string; somentePendentes?: boolean } = {}) {
    await simularRede();
    const todos = clientes.map(paraCliente);
    const termo = normalizar(busca);
    const itens = todos
      .filter((c) => (!termo || normalizar(c.nome).includes(termo)) && (!somentePendentes || c.valorPendente > 0))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    const totalGeralPendente = arred(todos.reduce((s, c) => s + c.valorPendente, 0));
    return { itens, totalGeralPendente };
  },
  async obter(id: ID): Promise<Cliente> {
    await simularRede();
    const r = clientes.find((c) => c.id === id);
    if (!r) throw new ApiError('Cliente não encontrado.', 'nao_encontrado', 404);
    return paraCliente(r);
  },
  async criar(d: PessoaDados, responsavelId: ID): Promise<Cliente> {
    await simularRede();
    const responsavel = exigirResponsavel(responsavelId);
    validarPessoa(d);
    // Cliente novo nasce com o "Valor que deve" informado (vazio = 0, sem dívida).
    const r: ClienteRegistro = {
      id: proximo.cliente++, nome: d.nome, outrasInformacoes: d.outrasInformacoes || undefined,
      totalAReceber: arred(d.totalAReceber ?? 0),
    };
    clientes.push(r);
    registrar('INCLUSAO', 'CLIENTE', r.id, responsavel, r.nome, r.totalAReceber || undefined);
    return paraCliente(r);
  },
  async atualizar(id: ID, d: PessoaDados, responsavelId: ID): Promise<Cliente> {
    await simularRede();
    const responsavel = exigirResponsavel(responsavelId);
    validarPessoa(d);
    const r = clientes.find((c) => c.id === id);
    if (!r) throw new ApiError('Cliente não encontrado.', 'nao_encontrado', 404);
    r.nome = d.nome;
    r.outrasInformacoes = d.outrasInformacoes || undefined;
    r.totalAReceber = arred(d.totalAReceber ?? 0);
    registrar('EDICAO', 'CLIENTE', id, responsavel, r.nome, r.totalAReceber || undefined);
    return paraCliente(r);
  },
  async excluir(id: ID, o: OpcoesExclusao, responsavelId: ID): Promise<void> {
    await simularRede();
    excluirDoMock('CLIENTE', id, o, responsavelId);
  },
};

export const fornecedoresApi = {
  async listar(busca = ''): Promise<Fornecedor[]> {
    await simularRede();
    const termo = normalizar(busca);
    return fornecedores
      .filter((f) => !termo || normalizar(f.nome).includes(termo))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
      .map(paraFornecedor);
  },
  async obter(id: ID): Promise<Fornecedor> {
    await simularRede();
    const f = fornecedores.find((x) => x.id === id);
    if (!f) throw new ApiError('Fornecedor não encontrado.', 'nao_encontrado', 404);
    return paraFornecedor(f);
  },
  async criar(d: PessoaDados, responsavelId: ID): Promise<Fornecedor> {
    await simularRede();
    const responsavel = exigirResponsavel(responsavelId);
    validarPessoa(d);
    const f: FornecedorRegistro = { id: proximo.fornecedor++, nome: d.nome, outrasInformacoes: d.outrasInformacoes || undefined };
    fornecedores.push(f);
    registrar('INCLUSAO', 'FORNECEDOR', f.id, responsavel, f.nome);
    return paraFornecedor(f);
  },
  async atualizar(id: ID, d: PessoaDados, responsavelId: ID): Promise<Fornecedor> {
    await simularRede();
    const responsavel = exigirResponsavel(responsavelId);
    validarPessoa(d);
    const f = fornecedores.find((x) => x.id === id);
    if (!f) throw new ApiError('Fornecedor não encontrado.', 'nao_encontrado', 404);
    f.nome = d.nome;
    f.outrasInformacoes = d.outrasInformacoes || undefined;
    registrar('EDICAO', 'FORNECEDOR', id, responsavel, f.nome);
    return paraFornecedor(f);
  },
  async excluir(id: ID, o: OpcoesExclusao, responsavelId: ID): Promise<void> {
    await simularRede();
    excluirDoMock('FORNECEDOR', id, o, responsavelId);
  },
};

export const recebimentosApi = {
  async listar({ clienteId, dataInicio, dataFim }: FiltroRecebimento = {}): Promise<Recebimento[]> {
    await simularRede();
    return recebimentos
      .filter((r) => (!clienteId || r.clienteId === clienteId) && noPeriodo(r.data, dataInicio, dataFim))
      .sort((a, b) => (a.data === b.data ? b.id - a.id : b.data.localeCompare(a.data)))
      .map(paraRecebimento);
  },
  async criar(f: RecebimentoForm, responsavelId: ID, chave: string): Promise<EntradaRegistrada> {
    await simularRede();
    const repetida = respostasEntrada.get(chave);
    if (repetida) return repetida; // mesma chave: não grava de novo
    const responsavel = exigirResponsavel(responsavelId);
    const cliente = clientes.find((c) => c.id === f.clienteId);
    if (!cliente) throw erroDeCampo('clientId', 'Cliente não encontrado.');
    const valor = arred(f.valor || 0);
    const pendente = arred(f.pendente || 0);
    if (valor < 0) throw erroDeCampo('amount', 'O valor não pode ser negativo.');
    if (pendente < 0) throw erroDeCampo('pendingAmount', 'O valor pendente não pode ser negativo.');
    if (!(valor > 0) && !(pendente > 0)) throw erroDeCampo('amountInformed', 'Informe o valor recebido ou o valor pendente.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.data)) throw erroDeCampo('date', 'Informe uma data válida.');
    // Regra da entrada: dívida depois = max(dívida atual - recebido, 0) + pendente lançado.
    if (pendente > 0) {
      const jaRecebido = arred(recebimentos.filter((x) => x.clienteId === cliente.id).reduce((t, x) => t + x.valor, 0));
      const atual = Math.max(arred(cliente.totalAReceber - jaRecebido), 0);
      const depois = arred(Math.max(atual - valor, 0) + pendente);
      cliente.totalAReceber = arred(jaRecebido + valor + depois);
      registrar('EDICAO', 'CLIENTE', cliente.id, responsavel, cliente.nome, cliente.totalAReceber);
    }
    let recebimentoId: ID | null = null;
    if (valor > 0) {
      const r: RecebimentoRegistro = {
        id: proximo.recebimento++, clienteId: f.clienteId, valor, data: f.data,
        informacoesAdicionais: f.informacoesAdicionais || undefined,
        formaPagamento: f.formaPagamento ?? undefined,
      };
      recebimentos.push(r);
      recebimentoId = r.id;
      if (f.repetidoConfirmado) mantidos.add(`RECEBIMENTO:${r.id}`);
      registrar('INCLUSAO', 'RECEBIMENTO', r.id, responsavel, cliente.nome, r.valor);
    }
    const resposta: EntradaRegistrada = { recebimentoId, valor, pendenteLancado: pendente, data: f.data };
    respostasEntrada.set(chave, resposta);
    return resposta;
  },
  async excluir(id: ID, responsavelId: ID): Promise<void> {
    await simularRede();
    excluirLancamento('RECEBIMENTO', id, responsavelId);
  },
};

export const pedidosApi = {
  async listar(clienteId: ID): Promise<Pedido[]> {
    await simularRede();
    if (!clientes.some((c) => c.id === clienteId)) throw new ApiError('Cliente não encontrado.', 'nao_encontrado', 404);
    return pedidos.filter((p) => p.clienteId === clienteId)
      .sort((a, b) => (a.dataHora === b.dataHora ? b.id - a.id : b.dataHora.localeCompare(a.dataHora)))
      .map((p) => ({ ...p }));
  },
  async criar(clienteId: ID, descricao: string, responsavelId: ID): Promise<Pedido> {
    await simularRede();
    const responsavel = exigirResponsavel(responsavelId);
    if (!clientes.some((c) => c.id === clienteId)) throw new ApiError('Cliente não encontrado.', 'nao_encontrado', 404);
    const texto = descricao.trim();
    if (!texto) throw erroDeCampo('description', 'Escreva o que o cliente pediu.');
    if (texto.length > 1000) throw erroDeCampo('description', 'O pedido deve ter no máximo 1000 caracteres.');
    const p: Pedido = {
      id: proximo.pedido++, clienteId, descricao: texto, nomeResponsavel: responsavel.nome, dataHora: new Date().toISOString(),
    };
    pedidos.push(p);
    return { ...p };
  },
};

export const saidasApi = {
  async listar({ dataInicio, dataFim }: { dataInicio?: string | null; dataFim?: string | null } = {}): Promise<Saida[]> {
    await simularRede();
    return saidas
      .filter((s) => noPeriodo(s.data, dataInicio, dataFim))
      .sort((a, b) => (a.data === b.data ? b.id - a.id : b.data.localeCompare(a.data)))
      .map(paraSaida);
  },
  async criar(f: SaidaForm, responsavelId: ID, chave: string): Promise<Saida> {
    await simularRede();
    const repetido = chavesSaida.get(chave);
    const ja = repetido !== undefined && saidas.find((s) => s.id === repetido);
    if (ja) return paraSaida(ja); // mesma chave: não grava de novo
    const responsavel = exigirResponsavel(responsavelId);
    const fornecedor = fornecedores.find((x) => x.id === f.fornecedorId);
    if (!fornecedor) throw erroDeCampo('supplierId', 'Fornecedor não encontrado.');
    validarLancamento(f.valor, f.data);
    const s: SaidaRegistro = {
      id: proximo.saida++, fornecedorId: f.fornecedorId, descricao: f.descricao || undefined, valor: f.valor, data: f.data,
    };
    saidas.push(s);
    chavesSaida.set(chave, s.id);
    if (f.repetidoConfirmado) mantidos.add(`SAIDA:${s.id}`);
    registrar('INCLUSAO', 'SAIDA', s.id, responsavel, fornecedor.nome, s.valor);
    return paraSaida(s);
  },
  async excluir(id: ID, responsavelId: ID): Promise<void> {
    await simularRede();
    excluirLancamento('SAIDA', id, responsavelId);
  },
};

/** Imita o servidor: mesma pessoa, mesmo valor e mesma data ou registrados com menos de 24 horas entre eles, nos registros dos últimos 30 dias. */
function acharDuplicados(
  tipo: Duplicado['tipo'],
  lista: { id: ID; pessoaId: ID | null; pessoaNome: string; valor: number; data: string; dataHora?: string; nomeResponsavel?: string; detalhe?: string }[],
): Duplicado[] {
  const UM_DIA_MS = 24 * 60 * 60 * 1000;
  const desde = Date.now() - 30 * UM_DIA_MS;
  const parecido = (r: (typeof lista)[number]) => ({
    id: r.id, data: r.data, dataHora: r.dataHora ?? '', nomeResponsavel: r.nomeResponsavel ?? '', detalhe: r.detalhe,
  });
  return lista.flatMap((n) => {
    if (n.pessoaId === null || mantidos.has(`${tipo}:${n.id}`) || new Date(n.dataHora ?? 0).getTime() < desde) return [];
    const original = lista
      .filter((o) => o.id < n.id && o.pessoaId === n.pessoaId && o.valor === n.valor
        && (o.data === n.data || new Date(n.dataHora ?? 0).getTime() - new Date(o.dataHora ?? 0).getTime() < UM_DIA_MS))
      .sort((a, b) => Number(b.data === n.data) - Number(a.data === n.data) || b.id - a.id)[0];
    if (!original) return [];
    return [{ tipo, pessoaId: n.pessoaId, pessoaNome: n.pessoaNome, valor: n.valor, original: parecido(original), repetido: parecido(n) }];
  });
}

export const duplicadosApi = {
  async listar(): Promise<Duplicado[]> {
    await simularRede();
    return [
      ...acharDuplicados('RECEBIMENTO', recebimentos.map(paraRecebimento).map((r) => ({
        ...r, pessoaId: r.clienteId, pessoaNome: r.clienteNome, detalhe: detalheDaEntrada(r.formaPagamento, r.informacoesAdicionais),
      }))),
      ...acharDuplicados('SAIDA', saidas.map(paraSaida).map((s) => ({
        ...s, pessoaId: s.fornecedorId, pessoaNome: s.fornecedorNome, detalhe: s.descricao,
      }))),
    ].sort((a, b) => new Date(b.repetido.dataHora).getTime() - new Date(a.repetido.dataHora).getTime());
  },
  async manter(tipo: Duplicado['tipo'], id: ID): Promise<void> {
    await simularRede();
    mantidos.add(`${tipo}:${id}`);
  },
};

const somaNoPeriodo = (lista: { data: string; valor: number }[], ini: string, fim: string) =>
  arred(lista.filter((x) => noPeriodo(x.data, ini, fim)).reduce((t, x) => t + x.valor, 0));

export const relatoriosApi = {
  async periodo(dataInicio: string, dataFim: string): Promise<RelatorioPeriodo> {
    await simularRede();
    if (dataFim < dataInicio) throw erroDeCampo('endDate', 'A data final não pode ser anterior à data inicial.');
    const totalRecebimentos = somaNoPeriodo(recebimentos, dataInicio, dataFim);
    const totalSaidas = somaNoPeriodo(saidas, dataInicio, dataFim);
    return { dataInicio, dataFim, totalRecebimentos, totalSaidas, resultado: arred(totalRecebimentos - totalSaidas) };
  },
  /** Imita GET /api/reports/monthly?months=6: os N meses que terminam no mês atual, do mais antigo ao atual. */
  async mensal(meses = 6): Promise<RelatorioMes[]> {
    await simularRede();
    const hoje = new Date();
    return Array.from({ length: meses }, (_, i) => {
      const d = new Date(hoje.getFullYear(), hoje.getMonth() - (meses - 1) + i, 1);
      const mes = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
      const ini = `${mes}-01`;
      const fim = `${mes}-31`; // comparação de texto: cobre qualquer último dia do mês
      const totalRecebimentos = somaNoPeriodo(recebimentos, ini, fim);
      const totalSaidas = somaNoPeriodo(saidas, ini, fim);
      return { mes, totalRecebimentos, totalSaidas, resultado: arred(totalRecebimentos - totalSaidas) };
    });
  },
};

export const historicoApi = {
  /** Imita GET /api/activities?startDate=&endDate=&page=&size= (page começa em 0). */
  async listar({ dataInicio, dataFim, pagina = 0, tamanho = 30 }: FiltroHistorico = {}): Promise<PaginaHistorico> {
    await simularRede();
    const filtradas = atividades
      .filter((a) => noPeriodo(a.dataHora.slice(0, 10), dataInicio, dataFim))
      .sort((a, b) => new Date(b.dataHora).getTime() - new Date(a.dataHora).getTime());
    const itens = filtradas.slice(pagina * tamanho, (pagina + 1) * tamanho).map((a) => ({ ...a }));
    return { itens, pagina, tamanho, totalItens: filtradas.length };
  },
};
