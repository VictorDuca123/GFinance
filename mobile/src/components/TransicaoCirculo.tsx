import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { heroGradient } from '../constants/theme';

/** Centro (cx, cy) e raio final, em dp, relativos à tela inicial. */
export interface Circulo { cx: number; cy: number; raio: number }

/**
 * Círculo com o degradê da marca (135°: #0E2215 → #1A3A20 → #2A5530 → #3F6F3C) que nasce do centro do
 * card tocado e cresce até cobrir a tela. `progresso` vai de 0 (ponto) a 1 (tela coberta) e é animado
 * por quem usa, na thread de UI. Enquanto existe, bloqueia toques (toques repetidos são ignorados).
 */
export function TransicaoCirculo({ circulo, progresso }: { circulo: Circulo; progresso: SharedValue<number> }) {
  const { cx, cy, raio } = circulo;
  // Escala 0 trava a matriz de transformação no Android: o menor valor é quase zero.
  const estilo = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(progresso.get(), 0.001) }] }));
  return (
    <Animated.View
      style={[
        styles.circulo,
        { left: cx - raio, top: cy - raio, width: raio * 2, height: raio * 2, borderRadius: raio },
        estilo,
      ]}
      // Desenha o círculo (degradê + recorte redondo) uma vez só, numa camada da GPU; a animação
      // só amplia essa camada. Sem isso, o Android redesenha o recorte a cada quadro e a animação trava.
      renderToHardwareTextureAndroid
      shouldRasterizeIOS
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <LinearGradient
        colors={heroGradient.colors}
        locations={heroGradient.locations}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  circulo: { position: 'absolute', overflow: 'hidden', zIndex: 10, elevation: 20 },
});
