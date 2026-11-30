import { LinearGradient } from 'expo-linear-gradient';
import { ComponentRef, ReactNode, Ref } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { colors, fonts, heroGradient, radius, shadow } from '../constants/theme';
import { useCartaoAtivo } from '../hooks/useCartaoAtivo';
import { useEstiloDesloca, usePressMotion } from '../hooks/usePressMotion';
import { IconChevronRight, IconProps } from './icons';

type ElementoView = ComponentRef<typeof View>;

export type TomModulo = 'verde' | 'vermelho';

interface Props {
  titulo: string;
  descricao: string;
  Icone: (p: IconProps) => ReactNode;
  tom?: TomModulo;
  /** Card tocado durante a transição em círculo: degradê musgo, tudo branco, escala 1,03. */
  ativo?: boolean;
  onPress: () => void;
  /** Usado para medir o card: o círculo da transição nasce do centro dele. */
  ref?: Ref<ElementoView>;
}

// Círculo do ícone / traço do ícone / seta, por tom (valores do canvas).
const TONS: Record<TomModulo, { circulo: string; traco: string; seta: string }> = {
  verde: { circulo: colors.tint, traco: colors.action, seta: colors.action },
  vermelho: { circulo: colors.redTint, traco: colors.redSoft, seta: colors.red },
};

/** Card de módulo da tela inicial: ícone em círculo, título, descrição e seta no canto. */
export function ModuleCard({ titulo, descricao, Icone, tom = 'verde', ativo = false, onPress, ref }: Props) {
  const t = TONS[tom];
  const toque = usePressMotion();
  const desce = useEstiloDesloca(toque.progresso, 'y', 3);
  const seta = useEstiloDesloca(toque.progresso, 'x', 6);
  const a = useCartaoAtivo(ativo, t.circulo);

  return (
    <View ref={ref} collapsable={false}>
      {/* "Sombra que abaixa" do canvas: o card desce 3 dp e a sombra fica curta; ao soltar, volta com mola. */}
      <Animated.View style={desce}>
        <Animated.View style={a.estiloEscala}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${titulo}. ${descricao}`}
            accessibilityHint={`Abre ${titulo}`}
            onPress={onPress}
            onPressIn={toque.onPressIn}
            onPressOut={toque.onPressOut}
            style={({ pressed }) => [styles.card, ativo ? styles.cardAtivo : pressed ? shadow.modulePressed : shadow.module]}
          >
            {/* Degradê musgo por cima do branco (fade de 500 ms). */}
            <Animated.View style={[StyleSheet.absoluteFill, a.estiloDegrade]} pointerEvents="none">
              <LinearGradient {...heroGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            </Animated.View>
            <Animated.View style={[styles.circulo, a.estiloCirculo]}>
              <Animated.View style={a.estiloColorido}>
                <Icone size={28} color={t.traco} strokeWidth={1.9} />
              </Animated.View>
              <Animated.View style={[styles.sobreposto, a.estiloBranco]}>
                <Icone size={28} color={colors.onDark} strokeWidth={1.9} />
              </Animated.View>
            </Animated.View>
            <Animated.Text style={[styles.titulo, a.estiloTitulo]}>{titulo}</Animated.Text>
            <Animated.Text style={[styles.descricao, a.estiloDescricao]}>{descricao}</Animated.Text>
            {/* "Seta que avança": anda 6 dp para a direita enquanto o card está apertado. */}
            <Animated.View style={[styles.seta, seta]}>
              <Animated.View style={a.estiloColorido}>
                <IconChevronRight size={36} color={t.seta} strokeWidth={3} />
              </Animated.View>
              <Animated.View style={[styles.sobreposto, a.estiloBranco]}>
                <IconChevronRight size={36} color={colors.onDark} strokeWidth={3} />
              </Animated.View>
            </Animated.View>
          </Pressable>
        </Animated.View>
      </Animated.View>
    </View>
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
  // Sombra do card escolhido: 0 14 34 rgba(42,85,48,0,40).
  cardAtivo: {
    shadowColor: colors.action, shadowOpacity: 0.4, shadowRadius: 34,
    shadowOffset: { width: 0, height: 14 }, elevation: 8,
  },
  circulo: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  // Cópia branca do ícone exatamente por cima da colorida (as duas trocam com fade).
  sobreposto: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  titulo: { fontFamily: fonts.bold, fontSize: 24, color: colors.ink, paddingRight: 64 },
  descricao: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22, color: colors.muted, paddingRight: 64 },
  seta: { position: 'absolute', right: 20, top: 20, width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
});
