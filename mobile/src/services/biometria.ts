import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';

/*
 * Desbloqueio do app com Face ID (ou Touch ID), com o código do iPhone como alternativa.
 * O app nunca vê o rosto nem o código: só recebe "deu certo" ou "não deu" do iOS.
 * No Expo Go o iOS não libera o Face ID para o app e pede direto o código do aparelho;
 * no app de verdade (TestFlight / App Store) aparece o Face ID.
 */

/** true se o aparelho tem alguma trava (Face ID, Touch ID ou código). Sem trava, não há como pedir desbloqueio. */
export async function aparelhoTemTrava(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const nivel = await LocalAuthentication.getEnrolledLevelAsync();
    return nivel !== LocalAuthentication.SecurityLevel.NONE;
  } catch {
    return false;
  }
}

/** Mostra o Face ID (ou o código do aparelho). true = desbloqueou. */
export async function pedirDesbloqueio(): Promise<boolean> {
  try {
    const resultado = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Desbloquear o GFinance',
      cancelLabel: 'Cancelar',
      fallbackLabel: 'Usar código',
      // Se o Face ID falhar, o iOS oferece o código do aparelho: ninguém fica preso.
      disableDeviceFallback: false,
    });
    return resultado.success;
  } catch {
    return false;
  }
}
