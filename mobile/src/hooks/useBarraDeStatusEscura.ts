import { useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback } from 'react';

/** Telas de fundo claro (novo visual): ícones da barra de status escuros enquanto a tela estiver na frente. */
export function useBarraDeStatusEscura() {
  useFocusEffect(useCallback(() => {
    setStatusBarStyle('dark');
    return () => setStatusBarStyle('light');
  }, []));
}
