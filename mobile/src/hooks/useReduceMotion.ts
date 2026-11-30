import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

/**
 * true quando o Android está com "Remover animações" ligado: o app troca movimento por mudança direta
 * de cor ou por um fade curto. O valor inicial vem do Reanimated (já certo no primeiro desenho) e a
 * troca da configuração com o app aberto é acompanhada pelo AccessibilityInfo.
 */
export function useReduceMotion(): boolean {
  const inicial = useReducedMotion();
  const [reduzir, setReduzir] = useState(inicial);
  useEffect(() => {
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduzir);
    return () => sub.remove();
  }, []);
  return reduzir;
}
