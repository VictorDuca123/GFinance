import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { ID } from '../types';

/*
 * Quem registrou por último neste aparelho (só o número do responsável, nada secreto).
 * Serve para deixar essa pessoa em destaque na próxima pergunta "Quem vai fazer essa alteração?".
 */

const CHAVE = 'gfinance.ultimoResponsavel';
let naMemoria: ID | null = null;

export async function lerUltimoResponsavel(): Promise<ID | null> {
  if (naMemoria !== null || Platform.OS === 'web') return naMemoria;
  try {
    const v = Number(await SecureStore.getItemAsync(CHAVE));
    naMemoria = Number.isInteger(v) && v > 0 ? v : null;
  } catch {
    naMemoria = null;
  }
  return naMemoria;
}

export function gravarUltimoResponsavel(id: ID): void {
  naMemoria = id;
  if (Platform.OS !== 'web') SecureStore.setItemAsync(CHAVE, String(id)).catch(() => undefined);
}
