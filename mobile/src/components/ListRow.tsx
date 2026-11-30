import { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { colors, radius, shadow } from '../constants/theme';
import { useEstiloDesloca, usePressColor, usePressMotion } from '../hooks/usePressMotion';
import { IconChevronRight } from './icons';

interface Props {
  /** O que o leitor de tela fala ao focar a linha (ex.: "Ana Teste. Pendente: R$ 1.800,00"). */
  label: string;
  hint?: string;
  onPress: () => void;
  /** Cor da seta: musgo por padrão, vermelho em Saídas. */
  tom?: 'verde' | 'vermelho';
  children: ReactNode;
}

/** Linha de lista do canvas: cartão branco de 90 dp, conteúdo livre e seta à direita. Ao tocar, o fundo escurece. */
export function ListRow({ label, hint, onPress, tom = 'verde', children }: Props) {
  const toque = usePressMotion();
  const seta = useEstiloDesloca(toque.progresso, 'x', 6);
  const fundo = usePressColor(250);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      onPressIn={() => { toque.onPressIn(); fundo.onPressIn(); }}
      onPressOut={() => { toque.onPressOut(); fundo.onPressOut(); }}
      style={styles.linha}
    >
      {/* "Escurecer o fundo": #DCE7D6 na hora do toque, volta em 250 ms. A linha não encolhe. */}
      <Animated.View style={[styles.pressionada, fundo.estilo]} pointerEvents="none" />
      <View style={styles.conteudo}>{children}</View>
      {/* A seta avança 6 dp enquanto a linha está apertada e volta com mola. */}
      <Animated.View style={[styles.seta, seta]}>
        <IconChevronRight size={34} color={tom === 'vermelho' ? colors.red : colors.action} strokeWidth={3} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: 90,
    paddingLeft: 22,
    paddingRight: 20,
    paddingVertical: 10,
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  pressionada: { ...StyleSheet.absoluteFill, borderRadius: radius.row, backgroundColor: colors.pressedRow },
  conteudo: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 24, flexWrap: 'wrap' },
  seta: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
});
