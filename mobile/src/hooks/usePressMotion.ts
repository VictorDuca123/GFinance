import {
  Easing, ReduceMotion, SharedValue, useAnimatedStyle, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { motion } from '../constants/theme';
import { useReduceMotion } from './useReduceMotion';

/*
 * Animações de toque, todas no Reanimated (rodam na thread de UI, sem esperar o JavaScript).
 * O app decide sozinho o que fazer com "Remover animações", então os timings usam ReduceMotion.Never
 * (senão o Reanimated pularia também os fades curtos que queremos manter).
 */
const SEMPRE = ReduceMotion.Never;

/**
 * Movimento de toque: afunda em 100 ms ao apertar e volta com mola leve (pequeno quique) ao soltar.
 * `progresso` vai de 0 (solto) a 1 (apertado); cada componente escolhe o que mexer com os estilos abaixo.
 * Com "Remover animações", nada se mexe: fica só a troca de cor do estado pressionado.
 */
export function usePressMotion() {
  const reduzir = useReduceMotion();
  const progresso = useSharedValue(0);

  const onPressIn = () => {
    if (reduzir) return;
    progresso.set(withTiming(1, { duration: motion.pressIn, easing: Easing.out(Easing.quad), reduceMotion: SEMPRE }));
  };
  const onPressOut = () => {
    progresso.set(reduzir ? 0 : withSpring(0, { ...motion.spring, reduceMotion: SEMPRE }));
  };

  return { onPressIn, onPressOut, progresso, reduzir };
}

/** Escala: de 1 (solto) até `final` (apertado), ex.: 0,96 nos botões. */
export function useEstiloEscala(progresso: SharedValue<number>, final: number) {
  return useAnimatedStyle(() => ({ transform: [{ scale: 1 + (final - 1) * progresso.get() }] }));
}

/** Deslocamento em dp enquanto apertado: 'x' para a seta que avança, 'y' para o módulo que desce. */
export function useEstiloDesloca(progresso: SharedValue<number>, eixo: 'x' | 'y', distancia: number) {
  return useAnimatedStyle(() => ({
    transform: [eixo === 'x' ? { translateX: distancia * progresso.get() } : { translateY: distancia * progresso.get() }],
  }));
}

/**
 * Cor de toque: a camada escura aparece na hora do toque e some em `retornoMs` ao soltar (sem quique,
 * sem encolher). Por ser só cor, vale igual com "Remover animações".
 * Use `estilo` numa camada absoluta (StyleSheet.absoluteFill) atrás do conteúdo.
 */
export function usePressColor(retornoMs: number) {
  const opacidade = useSharedValue(0);
  const estilo = useAnimatedStyle(() => ({ opacity: opacidade.get() }));
  return {
    estilo,
    onPressIn: () => opacidade.set(1),
    onPressOut: () => opacidade.set(withTiming(0, { duration: retornoMs, reduceMotion: SEMPRE })),
  };
}
