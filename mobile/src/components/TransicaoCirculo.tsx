import { StyleSheet } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { FundoMusgo } from './FundoMusgo';

/** Centro (cx, cy) e raio final, em dp, relativos à tela inicial, e o tamanho dessa tela. */
export interface Circulo { cx: number; cy: number; raio: number; largura: number; altura: number }

const MENOR_ESCALA = 0.01;

/**
 * Círculo da transição: é o próprio <FundoMusgo /> recortado em círculo, para a tela de destino (que tem o
 * mesmo fundo) parecer continuação dele, sem salto de cor. `progresso` vai de 0 (ponto no centro do card)
 * a 1 (tela coberta) e é animado por quem usa, na thread de UI.
 *
 * Como funciona o recorte (sem biblioteca de máscara):
 *  - o círculo é uma View redonda (cantos = raio) que corta o que está dentro, e cresce por escala;
 *  - dentro dele, o fundo tem o tamanho da tela e fica alinhado com ela;
 *  - esse fundo é ampliado ao contrário (1 / escala), em volta do mesmo centro: na tela ele fica parado
 *    e só a "janela" redonda cresce.
 */
export function TransicaoCirculo({ circulo, progresso }: { circulo: Circulo; progresso: SharedValue<number> }) {
  const { cx, cy, raio, largura, altura } = circulo;
  const estiloCirculo = useAnimatedStyle(() => ({
    transform: [{ scale: Math.max(progresso.get(), MENOR_ESCALA) }],
  }));
  const estiloFundo = useAnimatedStyle(() => ({
    transform: [{ scale: 1 / Math.max(progresso.get(), MENOR_ESCALA) }],
  }));
  return (
    <Animated.View
      style={[
        styles.circulo,
        { left: cx - raio, top: cy - raio, width: raio * 2, height: raio * 2, borderRadius: raio },
        estiloCirculo,
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        style={[
          // A tela inteira, na posição dela: o canto (0, 0) da tela fica em (raio − cx, raio − cy) aqui dentro.
          { position: 'absolute', left: raio - cx, top: raio - cy, width: largura, height: altura },
          // Ampliação ao contrário em volta do centro do card (cx, cy), nas coordenadas da tela.
          { transformOrigin: [cx, cy, 0] },
          estiloFundo,
        ]}
      >
        <FundoMusgo />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  circulo: { position: 'absolute', overflow: 'hidden', zIndex: 10, elevation: 20 },
});
