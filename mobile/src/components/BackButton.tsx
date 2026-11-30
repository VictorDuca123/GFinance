import { Href, useRouter } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import { colors } from '../constants/theme';
import { IconChevronLeft } from './icons';

/** Volta para a tela anterior; se não houver (tela aberta direto), vai para a tela inicial. */
export function useVoltar() {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace('/' as Href));
}

/**
 * Voltar do canvas: seta branca, sem círculo, sobre o fundo musgo.
 * Caixa de 48 x 56 dp + folga lateral = 56 dp de área de toque.
 */
export function BackButton({ onPress, escuro = false }: { onPress?: () => void; escuro?: boolean }) {
  const voltar = useVoltar();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Voltar"
      onPress={onPress ?? voltar}
      hitSlop={{ left: 4, right: 4 }}
      style={({ pressed }) => [styles.botao, pressed && (escuro ? styles.pressionadoEscuro : styles.pressionado)]}
    >
      {/* `escuro`: seta preta para telas de fundo claro (Relatórios, no canvas). */}
      <IconChevronLeft size={36} color={escuro ? colors.ink : colors.onDark} strokeWidth={3} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  botao: { width: 48, height: 56, marginLeft: -10, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  pressionado: { backgroundColor: colors.glassButton },
  pressionadoEscuro: { backgroundColor: colors.tint },
});
