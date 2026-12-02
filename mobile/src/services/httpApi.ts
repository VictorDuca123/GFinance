import {
  Cliente, EntradaRegistrada, FiltroHistorico, OpcoesExclusao, FiltroRecebimento, Fornecedor, ID, PaginaHistorico, PessoaDados, Recebimento,
  RecebimentoForm, RelatorioMes, RelatorioPeriodo, Responsavel, Saida, SaidaForm, Usuario,
} from '../types';
import {
  ClienteDTO, EntradaRegistradaDTO, FornecedorDTO, ListaClientesDTO, PaginaAtividadesDTO, RecebimentoDTO, RelatorioDTO,
  RelatorioMesDTO, ResponsavelDTO, SaidaDTO, UsuarioDTO,
  corpoCliente, corpoExclusao, corpoPessoa, corpoRecebimento, corpoSaida,
  paraCliente, paraEntradaRegistrada, paraFornecedor, paraPaginaHistorico, paraRecebimento, paraRelatorio, paraRelatorioMes,
  paraResponsavel, paraSaida,
} from './contrato';
import { ApiError, http } from './http';
import { limparCsrf } from './sessao';

/** Implementação REAL (HTTP). Mesmos nomes, parâmetros e retornos do mockApi.ts. */

/** Login com sessão por cookie (HttpOnly). A senha só passa por aqui, nunca é guardada. */
export const authApi = {
  /** POST /api/auth/login → 204 + cookie de sessão. 401 = usuário ou senha incorretos; 423 = bloqueado. */
  async entrar(usuario: string, senha: string): Promise<void> {
    await http.post<void>('/api/auth/login', { username: usuario, password: senha }, { rotaDeAcesso: true });
  },
  async sair(): Promise<void> {
    try {
      await http.post<void>('/api/auth/logout', undefined, { rotaDeAcesso: true });
    } finally {
      limparCsrf();
    }
  },
  /** GET /api/auth/me → { username }; null quando não há sessão (401). */
  async quemSouEu(): Promise<Usuario | null> {
    try {
      const d = await http.get<UsuarioDTO>('/api/auth/me', undefined, { rotaDeAcesso: true });
      return { usuario: d.username };
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return null;
      throw e;
    }
  },
};

export const responsaveisApi = {
  async listar(): Promise<Responsavel[]> {
    const lista = await http.get<ResponsavelDTO[]>('/api/responsibles');
    return lista.map(paraResponsavel);
  },
};

export const clientesApi = {
  async listar({ busca = '', somentePendentes = false }: { busca?: string; somentePendentes?: boolean } = {}) {
    const dto = await http.get<ListaClientesDTO>('/api/clients', {
      search: busca.trim(),
      onlyPending: somentePendentes ? true : undefined,
    });
    return { itens: dto.items.map(paraCliente), totalGeralPendente: Number(dto.totalPending) };
  },
  async obter(id: ID): Promise<Cliente> {
    return paraCliente(await http.get<ClienteDTO>(`/api/clients/${id}`));
  },
  async criar(d: PessoaDados, responsavelId: ID): Promise<Cliente> {
    return paraCliente(await http.post<ClienteDTO>('/api/clients', corpoCliente(d, responsavelId)));
  },
  async atualizar(id: ID, d: PessoaDados, responsavelId: ID): Promise<Cliente> {
    return paraCliente(await http.put<ClienteDTO>(`/api/clients/${id}`, corpoCliente(d, responsavelId)));
  },
  async excluir(id: ID, o: OpcoesExclusao, responsavelId: ID): Promise<void> {
    await http.post<void>(`/api/clients/${id}/delete`, corpoExclusao(o, responsavelId));
  },
};

export const fornecedoresApi = {
  async listar(busca = ''): Promise<Fornecedor[]> {
    const lista = await http.get<FornecedorDTO[]>('/api/suppliers', { search: busca.trim() });
    return lista.map(paraFornecedor);
  },
  async obter(id: ID): Promise<Fornecedor> {
    return paraFornecedor(await http.get<FornecedorDTO>(`/api/suppliers/${id}`));
  },
  async criar(d: PessoaDados, responsavelId: ID): Promise<Fornecedor> {
    return paraFornecedor(await http.post<FornecedorDTO>('/api/suppliers', corpoPessoa(d, responsavelId)));
  },
  async atualizar(id: ID, d: PessoaDados, responsavelId: ID): Promise<Fornecedor> {
    return paraFornecedor(await http.put<FornecedorDTO>(`/api/suppliers/${id}`, corpoPessoa(d, responsavelId)));
  },
  async excluir(id: ID, o: OpcoesExclusao, responsavelId: ID): Promise<void> {
    await http.post<void>(`/api/suppliers/${id}/delete`, corpoExclusao(o, responsavelId));
  },
};

export const recebimentosApi = {
  async listar({ clienteId, dataInicio, dataFim }: FiltroRecebimento = {}): Promise<Recebimento[]> {
    const lista = await http.get<RecebimentoDTO[]>('/api/receipts', {
      clientId: clienteId,
      startDate: dataInicio,
      endDate: dataFim,
    });
    return lista.map(paraRecebimento);
  },
  /** chave: Idempotency-Key da operação (a mesma ao tentar de novo depois de falha de rede). */
  async criar(f: RecebimentoForm, responsavelId: ID, chave: string): Promise<EntradaRegistrada> {
    return paraEntradaRegistrada(await http.post<EntradaRegistradaDTO>(
      '/api/receipts', corpoRecebimento(f, responsavelId), { cabecalhos: { 'Idempotency-Key': chave } },
    ));
  },
};

export const saidasApi = {
  async listar({ dataInicio, dataFim }: { dataInicio?: string | null; dataFim?: string | null } = {}): Promise<Saida[]> {
    const lista = await http.get<SaidaDTO[]>('/api/outflows', { startDate: dataInicio, endDate: dataFim });
    return lista.map(paraSaida);
  },
  /** chave: Idempotency-Key da operação (a mesma ao tentar de novo depois de falha de rede). */
  async criar(f: SaidaForm, responsavelId: ID, chave: string): Promise<Saida> {
    return paraSaida(await http.post<SaidaDTO>(
      '/api/outflows', corpoSaida(f, responsavelId), { cabecalhos: { 'Idempotency-Key': chave } },
    ));
  },
};

export const relatoriosApi = {
  async periodo(dataInicio: string, dataFim: string): Promise<RelatorioPeriodo> {
    return paraRelatorio(
      await http.get<RelatorioDTO>('/api/reports/period', { startDate: dataInicio, endDate: dataFim }),
    );
  },
  /** Totais por mês, somados pelo servidor (gráfico "Últimos 6 meses"). */
  async mensal(meses = 6): Promise<RelatorioMes[]> {
    const lista = await http.get<RelatorioMesDTO[]>('/api/reports/monthly', { months: meses });
    return lista.map(paraRelatorioMes);
  },
};

export const historicoApi = {
  /** Uma página do histórico, do mais recente para o mais antigo. */
  async listar({ dataInicio, dataFim, pagina = 0, tamanho = 30 }: FiltroHistorico = {}): Promise<PaginaHistorico> {
    return paraPaginaHistorico(await http.get<PaginaAtividadesDTO>('/api/activities', {
      startDate: dataInicio, endDate: dataFim, page: pagina, size: tamanho,
    }));
  },
};
