export const APP_NAME = 'GFinance';

// Lidas do arquivo .env (que NÃO vai para o GitHub).
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
/**
 * Chave enviada no cabeçalho X-API-Key. Atenção: toda variável EXPO_PUBLIC_ fica embutida no APK,
 * então a chave identifica o app, mas não é um segredo forte (quem tiver o APK consegue lê-la).
 */
export const API_KEY = process.env.EXPO_PUBLIC_API_KEY ?? '';

export type Modulo =
  | 'responsaveis' | 'clientes' | 'fornecedores'
  | 'recebimentos' | 'saidas' | 'relatorios' | 'historico';

/** true = o módulo usa a API real; false = usa os dados fictícios. Liga-se um módulo por vez. */
export const MODULOS_REAIS: Record<Modulo, boolean> = {
  responsaveis: false,
  clientes: false,
  fornecedores: false,
  recebimentos: false,
  saidas: false,
  relatorios: false,
  historico: false,
};
