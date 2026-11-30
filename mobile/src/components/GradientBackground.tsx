import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import { heroGradient, heroSheen } from '../constants/theme';

interface Props {
  /** Brilho suave em cima e sombra embaixo (telas internas do canvas). Padrão: true. */
  brilho?: boolean;
}

/**
 * Fundo verde musgo da tela inteira (canvas). Fica atrás de tudo, não recebe toques
 * e o leitor de tela ignora. Use como primeiro filho de uma View com flex: 1.
 */
export function GradientBackground({ brilho = true }: Props) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <LinearGradient {...heroGradient} style={StyleSheet.absoluteFill} />
      {brilho && (
        <>
          <LinearGradient {...heroSheen.top} style={StyleSheet.absoluteFill} />
          <LinearGradient {...heroSheen.bottom} style={StyleSheet.absoluteFill} />
        </>
      )}
    </View>
  );
}
