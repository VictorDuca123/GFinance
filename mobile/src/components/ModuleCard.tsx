import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { colors, fonts, heroGradient, radius, shadow } from '../constants/theme';
import { useEstiloDesloca, usePressMotion } from '../hooks/usePressMotion';
import { IconChevronRight, IconProps } from './icons';

export type TomModulo = 'verde' | 'vermelho';

interface Props {
  titulo: string;
  descricao: string;
  Icone: (p: IconProps) => ReactNode;
  tom?: TomModulo;
  /** Card escolhido: ganha o degradê musgo e o texto fica branco. */
  destacado?: boolean;
  onPress: () => void;
}

// Círculo do ícone / traço do ícone / seta, por tom (valores do canvas).
const TONS: Record<TomModulo, { circulo: string; traco: string; seta: string }> = {
  verde: { circulo: colors.tint, traco: colors.action, seta: colors.action },
  vermelho: { circulo: colors.redTint, traco: colors.redSoft, seta: colors.red },
};

/** Card de módulo da tela inicial: ícone em círculo, título, descrição e seta no canto. */
export function ModuleCard({ titulo, descricao, Icone, tom = 'verde', destacado = false, onPress }: Props) {
  const t = TONS[tom];
  const toque = usePressMotion();
  const desce = useEstiloDesloca(toque.progresso, 'y', 3);
  const seta = useEstiloDesloca(toque.progresso, 'x', 6);
  return (
    // "Sombra que abaixa" do canvas: o card desce 3 dp e a sombra fica curta; ao soltar, volta com mola.
    <Animated.View style={desce}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${titulo}. ${descricao}`}
      accessibilityHint={`Abre ${titulo}`}
      onPress={onPress}
      onPressIn={toque.onPressIn}
      onPressOut={toque.onPressOut}
      style={({ pressed }) => [styles.card, destacado ? styles.cardDestacado : pressed ? shadow.modulePressed : shadow.module]}
    >
      {destacado && (
        <LinearGradient {...heroGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      )}
      <View style={[styles.circulo, { backgroundColor: destacado ? colors.glassLight : t.circulo }]}>
        <Icone size={28} color={destacado ? colors.onDark : t.traco} strokeWidth={1.9} />
      </View>
      <Text style={[styles.titulo, destacado && styles.claro]}>{titulo}</Text>
      <Text style={[styles.descricao, destacado && styles.claro]}>{descricao}</Text>
      {/* "Seta que avança": anda 6 dp para a direita enquanto o card está apertado. */}
      <Animated.View style={[styles.seta, seta]}>
        <IconChevronRight size={36} color={destacado ? colors.onDark : t.seta} strokeWidth={3} />
      </Animated.View>
    </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 176,
    paddingVertical: 24,
    paddingHorizontal: 28,
    gap: 4,
    borderRadius: radius.module,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  cardDestacado: {
    shadowColor: colors.action, shadowOpacity: 0.4, shadowRadius: 34,
    shadowOffset: { width: 0, height: 14 }, elevation: 8,
  },
  circulo: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  titulo: { fontFamily: fonts.bold, fontSize: 24, color: colors.ink, paddingRight: 64 },
  descricao: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22, color: colors.muted, paddingRight: 64 },
  claro: { color: colors.onDark },
  seta: { position: 'absolute', right: 20, top: 20, width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
});
