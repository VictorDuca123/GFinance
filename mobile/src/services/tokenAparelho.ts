import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/*
 * Sessão por aparelho (só no iPhone/iPad/Android; o site continua com cookie).
 * Ao entrar, o servidor devolve uma chave que vale 30 dias e só serve para este aparelho.
 * A chave fica no Keychain do iOS (SecureStore), presa a este aparelho: não vai para backup nem para outro iPhone,
 * e só pode ser lida com o aparelho desbloqueado. Nunca vai para AsyncStorage, log ou tela.
 * A senha nunca é guardada.
 */

/** true no celular: usa a chave do aparelho em vez do cookie. */
export const USA_TOKEN_DE_APARELHO = Platform.OS !== 'web';

const CHAVE_NO_COFRE = 'gfinance.sessaoDoAparelho';
const OPCOES: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

// Cópia na memória para não ler o Keychain a cada requisição.
let tokenNaMemoria: string | null = null;
let carregado = false;

/** Lê a chave guardada (uma vez por abertura do app). null se não houver. */
export async function carregarToken(): Promise<string | null> {
  if (!USA_TOKEN_DE_APARELHO) return null;
  if (!carregado) {
    try {
      tokenNaMemoria = await SecureStore.getItemAsync(CHAVE_NO_COFRE, OPCOES);
    } catch {
      // Cofre ilegível (ex.: aparelho restaurado de outro): trata como "sem sessão" e pede o login.
      tokenNaMemoria = null;
    }
    carregado = true;
  }
  return tokenNaMemoria;
}

/** Chave atual, já carregada na memória (null se não houver). */
export function tokenAtual(): string | null {
  return USA_TOKEN_DE_APARELHO ? tokenNaMemoria : null;
}

export async function guardarToken(token: string): Promise<void> {
  tokenNaMemoria = token;
  carregado = true;
  await SecureStore.setItemAsync(CHAVE_NO_COFRE, token, OPCOES);
}

/**
 * Esquece a chave (sair, ou o servidor disse que ela não vale mais).
 * Com `somenteSeFor`: só apaga se ainda for essa chave (uma resposta atrasada não apaga a chave de um login novo).
 */
export async function apagarToken(somenteSeFor?: string): Promise<void> {
  if (somenteSeFor !== undefined && tokenNaMemoria !== somenteSeFor) return;
  tokenNaMemoria = null;
  carregado = true;
  if (!USA_TOKEN_DE_APARELHO) return;
  await SecureStore.deleteItemAsync(CHAVE_NO_COFRE, OPCOES).catch(() => undefined);
}
