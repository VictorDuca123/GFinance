import { useEffect } from 'react';
import {
  Easing, interpolateColor, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { colors } from '../constants/theme';

const SEMPRE = { reduceMotion: ReduceMotion.Never };
const BRANCO_22 = 'rgba(255,255,255,0.22)';

/**
 * Estado "escolhido" de um card da tela inicial (transição em círculo, canvas tela 1):
 * o degradê musgo aparece por cima do branco (fade de 300 ms, no ritmo do círculo), textos, ícone e seta ficam brancos,
 * o círculo do ícone vira branco a 22% e o card vai para escala 1,03. Ao desligar, tudo volta.
 *
 * `corCirculo`: cor normal do círculo do ícone (ex.: musgo claro, vermelho claro).
 * Os ícones ficam em duas cópias (colorida e branca); `estiloBranco` faz a branca aparecer.
 */
export function useCartaoAtivo(ativo: boolean, corCirculo: string) {
  const progresso = useSharedValue(0);
  const escala = useSharedValue(1);

  useEffect(() => {
    const curva = Easing.out(Easing.quad);
    progresso.set(withTiming(ativo ? 1 : 0, { duration: 300, easing: curva, ...SEMPRE }));
    escala.set(withTiming(ativo ? 1.03 : 1, { duration: ativo ? 220 : 250, easing: curva, ...SEMPRE }));
  }, [ativo, progresso, escala]);

  return {
    estiloEscala: useAnimatedStyle(() => ({ transform: [{ scale: escala.get() }] })),
    estiloDegrade: useAnimatedStyle(() => ({ opacity: progresso.get() })),
    estiloBranco: useAnimatedStyle(() => ({ opacity: progresso.get() })),
    estiloColorido: useAnimatedStyle(() => ({ opacity: 1 - progresso.get() })),
    estiloTitulo: useAnimatedStyle(() => ({
      color: interpolateColor(progresso.get(), [0, 1], [colors.ink, colors.onDark]),
    })),
    estiloDescricao: useAnimatedStyle(() => ({
      color: interpolateColor(progresso.get(), [0, 1], [colors.muted, colors.onDark]),
    })),
    estiloCirculo: useAnimatedStyle(() => ({
      backgroundColor: interpolateColor(progresso.get(), [0, 1], [corCirculo, BRANCO_22]),
    })),
  };
}
