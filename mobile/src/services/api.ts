import { MODULOS_REAIS, Modulo } from '../constants/config';
import * as real from './httpApi';
import * as mock from './mockApi';
import { apagarTodosOsRascunhos } from '../hooks/useRascunho';
import { ativarModoDemo, desativarModoDemo, ehAcessoDeDemonstracao, modoDemoAtivo } from './modoDemo';

/**
 * Ponto único de acesso a dados. As telas importam daqui e não sabem qual
 * implementação está ativa. Para ligar um módulo à API real, mude MODULOS_REAIS em config.ts.
 * No modo demonstração (modoDemo.ts), TODOS os módulos usam os dados fictícios, sem tocar no servidor.
 */
function escolher<T extends object>(modulo: Modulo, apiReal: T, apiFicticia: T): T {
  const atual = () => (MODULOS_REAIS[modulo] && !modoDemoAtivo() ? apiReal : apiFicticia);
  const api = {} as Record<string, unknown>;
  for (const nome of Object.keys({ ...apiReal, ...apiFicticia })) {
    api[nome] = (...args: unknown[]) => (atual() as Record<string, (...a: unknown[]) => unknown>)[nome](...args);
  }
  return api as T;
}

export const responsaveisApi = escolher('responsaveis', real.responsaveisApi, mock.responsaveisApi);
export const clientesApi = escolher('clientes', real.clientesApi, mock.clientesApi);
export const pedidosApi = escolher('clientes', real.pedidosApi, mock.pedidosApi);
export const fornecedoresApi = escolher('fornecedores', real.fornecedoresApi, mock.fornecedoresApi);
export const recebimentosApi = escolher('recebimentos', real.recebimentosApi, mock.recebimentosApi);
export const duplicadosApi = escolher('recebimentos', real.duplicadosApi, mock.duplicadosApi);
export const saidasApi = escolher('saidas', real.saidasApi, mock.saidasApi);
export const relatoriosApi = escolher('relatorios', real.relatoriosApi, mock.relatoriosApi);
export const historicoApi = escolher('historico', real.historicoApi, mock.historicoApi);

const authBase = escolher('auth', real.authApi, mock.authApi);

export const authApi: typeof real.authApi = {
  async entrar(usuario, senha) {
    if (ehAcessoDeDemonstracao(usuario, senha)) {
      ativarModoDemo();
      mock.iniciarSessaoDemo(usuario);
      return;
    }
    desativarModoDemo();
    await authBase.entrar(usuario, senha);
  },
  async sair() {
    try {
      await authBase.sair();
    } finally {
      desativarModoDemo();
      await apagarTodosOsRascunhos();
    }
  },
  quemSouEu: () => authBase.quemSouEu(),
};
