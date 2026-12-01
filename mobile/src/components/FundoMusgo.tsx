import { LinearGradient } from 'expo-linear-gradient';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { heroGradient, heroSheen } from '../constants/theme';

/**
 * O fundo verde do app inteiro (sempre este, para todas as telas verdes terem exatamente a mesma cor).
 * Três camadas, nesta ordem:
 *  1. base: degradê musgo de 115° (#0E2215 → #1A3A20 → #2A5530 → #3F6F3C, em 0 / 35 / 68 / 100%);
 *  2. luz no alto: branco 12% no topo, sumindo até 38% da altura;
 *  3. sombra embaixo: preto 12% na base, sumindo até 40% da altura (de baixo para cima).
 * Fica atrás de tudo, não recebe toques e o leitor de tela ignora. Use como primeiro filho de uma View com flex: 1.
 * `style` serve para posicionar de outro jeito (ex.: do tamanho da tela, dentro do círculo da transição).
 */
export function FundoMusgo({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View
      style={style ?? StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <LinearGradient {...heroGradient} style={StyleSheet.absoluteFill} />
      <LinearGradient {...heroSheen.top} style={StyleSheet.absoluteFill} />
      <LinearGradient {...heroSheen.bottom} style={StyleSheet.absoluteFill} />
    </View>
  );
}
