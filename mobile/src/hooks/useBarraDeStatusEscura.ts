import { useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback } from 'react';

/**
 * Ícones da barra de status escuros (fundo claro, o padrão do novo visual).
 * Reforça ao focar a tela, porque as telas escuras (desbloqueio) trocam para claros enquanto aparecem.
 */
export function useBarraDeStatusEscura() {
  useFocusEffect(useCallback(() => {
    setStatusBarStyle('dark');
  }, []));
}
