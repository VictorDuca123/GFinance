import * as SecureStore from 'expo-secure-store';
import { USA_TOKEN_DE_APARELHO } from './tokenAparelho';

/*
 * Se o Face ID protege a abertura do app neste aparelho. Guarda só "sim" ou "nao" (nenhum segredo).
 * Sem resposta ainda (null): o app pergunta depois do próximo login; até lá, protege (como antes).
 */

const CHAVE = 'gfinance.usarFaceId';

export type PreferenciaFaceId = 'sim' | 'nao' | null;

export async function lerPreferenciaFaceId(): Promise<PreferenciaFaceId> {
  if (!USA_TOKEN_DE_APARELHO) return 'nao';
  try {
    const v = await SecureStore.getItemAsync(CHAVE);
    return v === 'sim' || v === 'nao' ? v : null;
  } catch {
    return null;
  }
}

export async function gravarPreferenciaFaceId(valor: 'sim' | 'nao'): Promise<void> {
  if (!USA_TOKEN_DE_APARELHO) return;
  await SecureStore.setItemAsync(CHAVE, valor).catch(() => undefined);
}
