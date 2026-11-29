import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, fonts, radius, touchMin, visualMin } from '../constants/theme';

interface Props {
  rotulo: string;
  ativo: boolean;
  onPress: () => void;
}

/**
 * Chip de filtro (canvas): 40 dp visíveis; ativo = musgo sólido com texto branco,
 * inativo = branco com borda cinza. A área de toque é completada até 48 dp.
 * Use dentro de um View com accessibilityRole="radiogroup".
 */
export function FilterChip({ rotulo, ativo, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: ativo, checked: ativo }}
      accessibilityLabel={rotulo}
      onPress={onPress}
      hitSlop={(touchMin - visualMin) / 2}
      android_ripple={{ color: colors.ripple, borderless: false }}
      style={({ pressed }) => [styles.chip, ativo ? styles.ativo : styles.inativo, pressed && !ativo && styles.pressionado]}
    >
      <Text style={[styles.texto, ativo && styles.textoAtivo]}>{rotulo}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: visualMin,
    paddingHorizontal: 16,
    borderRadius: radius.filter,
    justifyContent: 'center',
    overflow: 'hidden', // mantém a onda do toque dentro do chip
  },
  ativo: { backgroundColor: colors.action },
  inativo: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border },
  pressionado: { borderColor: colors.pressedBorder },
  texto: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted },
  textoAtivo: { fontFamily: fonts.bold, color: colors.onDark },
});
