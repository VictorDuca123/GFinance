import { useRef } from 'react';
import { Animated, Easing } from 'react-native';
import { motion } from '../constants/theme';
import { useReduceMotion } from './useReduceMotion';

/**
 * Animação de toque do canvas: afunda rápido ao apertar (100 ms) e volta com uma mola leve ao soltar.
 * `progresso` vai de 0 (solto) a 1 (apertado); cada componente decide o que mexer
 * (escala do botão, sombra do módulo, seta que avança).
 * Com "Remover animações" ligado no Android, nada se mexe: fica só a troca de cor do estado pressionado.
 */
export function usePressMotion() {
  const reduzir = useReduceMotion();
  const progresso = useRef(new Animated.Value(0)).current;

  const onPressIn = () => {
    if (reduzir) return;
    Animated.timing(progresso, {
      toValue: 1,
      duration: motion.pressIn,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  };

  const onPressOut = () => {
    if (reduzir) {
      progresso.setValue(0);
      return;
    }
    Animated.spring(progresso, { toValue: 0, ...motion.spring, useNativeDriver: true }).start();
  };

  /** Interpola o progresso: ex.: escala(0.96) → de 1 para 0,96 ao apertar. */
  const escala = (final: number) => progresso.interpolate({ inputRange: [0, 1], outputRange: [1, final] });
  const desloca = (final: number) => progresso.interpolate({ inputRange: [0, 1], outputRange: [0, final] });

  return { onPressIn, onPressOut, escala, desloca, reduzir };
}
