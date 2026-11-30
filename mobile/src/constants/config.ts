import { Platform } from 'react-native';

export const APP_NAME = 'GFinance';

// Lida do arquivo .env (que NÃO vai para o GitHub). Só a URL, nunca segredos.
const URL_DO_ENV = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');

/**
 * Endereço-base das rotas. Na web, o site e a API ficam no mesmo endereço: caminho relativo ("/api/...").
 * Em desenvolvimento web, o proxy do Metro (metro.config.js) repassa "/api" para o backend local.
 * No Android, o endereço completo vem de EXPO_PUBLIC_API_URL.
 */
export const API_URL = Platform.OS === 'web' ? '' : URL_DO_ENV;
/** true quando falta o endereço no Android (na web o caminho relativo sempre existe). */
export const API_SEM_ENDERECO = Platform.OS !== 'web' && !URL_DO_ENV;

export type Modulo =
  | 'responsaveis' | 'clientes' | 'fornecedores'
  | 'recebimentos' | 'saidas' | 'relatorios' | 'historico' | 'auth';

/** true = o módulo usa a API real; false = usa os dados fictícios. Liga-se um módulo por vez. */
export const MODULOS_REAIS: Record<Modulo, boolean> = {
  responsaveis: false,
  clientes: false,
  fornecedores: false,
  recebimentos: false,
  saidas: false,
  relatorios: false,
  historico: false,
  auth: false,
};
