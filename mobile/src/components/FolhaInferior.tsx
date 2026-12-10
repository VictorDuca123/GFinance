import { ReactNode, useEffect, useMemo, useState } from 'react';
import { Modal, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { curva, duracao, mola } from '../theme/motion';
import { canto, cor } from '../theme/opcaoC';

const SEMPRE = ReduceMotion.Never;
const DISTANCIA_FORA = 600;

/**
 * Folha que sobe de baixo, com véu escuro. Fecha ao tocar fora, no "voltar" do sistema ou ao arrastar para baixo.
 * Com "Reduzir movimento": aparece e some com fade curto, sem mola.
 */
export function FolhaInferior({ visivel, onFechar, children, rotulo }: {
  visivel: boolean; onFechar: () => void; children: ReactNode; rotulo: string;
}) {
  const insets = useSafeAreaInsets();
  const reduzir = useReduceMotion();
  const [montada, setMontada] = useState(visivel);
  const desloc = useSharedValue(DISTANCIA_FORA);
  const veu = useSharedValue(0);
  if (visivel && !montada) setMontada(true);

  useEffect(() => {
    if (visivel) {
      veu.set(withTiming(1, { duration: duracao.media, easing: curva, reduceMotion: SEMPRE }));
      desloc.set(reduzir ? 0 : withSpring(0, { ...mola, reduceMotion: SEMPRE }));
    } else if (montada) {
      const terminar = () => setMontada(false);
      veu.set(withTiming(0, { duration: duracao.curta, easing: curva, reduceMotion: SEMPRE }, (ok) => { if (ok) runOnJS(terminar)(); }));
      desloc.set(reduzir ? 0 : withTiming(DISTANCIA_FORA, { duration: duracao.media, easing: curva, reduceMotion: SEMPRE }));
    }
  }, [visivel, reduzir, montada, desloc, veu]);

  const arrasto = useMemo(() => PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => { desloc.set(Math.max(0, g.dy)); },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 110 || g.vy > 0.9) onFechar();
        else desloc.set(withSpring(0, { ...mola, reduceMotion: SEMPRE }));
      },
      onPanResponderTerminate: () => { desloc.set(withSpring(0, { ...mola, reduceMotion: SEMPRE })); },
  }), [desloc, onFechar]);

  const estiloVeu = useAnimatedStyle(() => ({ opacity: veu.get() }));
  const estiloFolha = useAnimatedStyle(() => ({
    opacity: reduzir ? veu.get() : 1,
    transform: [{ translateY: desloc.get() }],
  }));

  if (!montada) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onFechar} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, styles.veu, estiloVeu]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onFechar} accessibilityRole="button" accessibilityLabel="Fechar" />
      </Animated.View>
      <View style={styles.base} pointerEvents="box-none">
      <Animated.View
        style={[styles.folha, { paddingBottom: insets.bottom + 20 }, estiloFolha]}
        accessibilityViewIsModal
        accessibilityLabel={rotulo}
        {...arrasto.panHandlers}
      >
        <View style={styles.alca} />
        {children}
      </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  veu: { backgroundColor: cor.veu },
  base: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  folha: {
    width: '100%', maxWidth: 720,
    backgroundColor: cor.superficie,
    borderTopLeftRadius: canto.folha, borderTopRightRadius: canto.folha,
    paddingHorizontal: 20, paddingTop: 10, gap: 14,
  },
  alca: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: cor.divisoria, marginBottom: 4 },
});
