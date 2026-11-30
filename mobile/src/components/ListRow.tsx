import { ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, shadow } from '../constants/theme';
import { usePressMotion } from '../hooks/usePressMotion';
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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      onPressIn={toque.onPressIn}
      onPressOut={toque.onPressOut}
      // "Escurecer o fundo" do canvas: troca de cor imediata (vale também com "Remover animações").
      style={({ pressed }) => [styles.linha, pressed && styles.pressionada]}
    >
      <View style={styles.conteudo}>{children}</View>
      {/* A seta avança 6 dp enquanto a linha está apertada. */}
      <Animated.View style={[styles.seta, { transform: [{ translateX: toque.desloca(6) }] }]}>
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
  pressionada: { backgroundColor: colors.pressedRow },
  conteudo: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 24, flexWrap: 'wrap' },
  seta: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
});
