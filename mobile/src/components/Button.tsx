import { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { colors, fonts, radius, shadow, touchMin } from '../constants/theme';
import { useEstiloEscala, usePressMotion } from '../hooks/usePressMotion';

export type ButtonVariant = 'primary' | 'outline' | 'ghost';

interface Props {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  /** Ícone à esquerda do texto (decorativo; o texto já descreve a ação). */
  icon?: (cor: string) => ReactNode;
  /** Sombra verde do botão principal de um formulário (ex.: "Salvar entrada"). */
  elevated?: boolean;
  /** Pílula menor (52 dp), para atalhos como "Hoje" e "Ontem". */
  compact?: boolean;
  /** Para filtros e atalhos que ficam marcados. */
  selected?: boolean;
  /** Dica falada pelo leitor de tela (ex.: por que o botão está desabilitado). */
  hint?: string;
  /** Vermelho nas telas de saída (canvas, tela 9). Padrão: verde musgo. */
  tom?: 'verde' | 'vermelho';
  /** Botão de 64 dp (login). */
  grande?: boolean;
}

/**
 * Botão do app (canvas): primary = musgo sólido com texto branco; outline = borda musgo;
 * ghost = borda cinza e texto cinza escuro (ações secundárias como "Cancelar").
 */
export function Button({
  label, onPress, variant = 'primary', disabled = false, loading = false, icon, elevated, compact, selected, hint, tom = 'verde',
  grande,
}: Props) {
  const inativo = disabled || loading;
  const vermelho = tom === 'vermelho';
  const toque = usePressMotion();
  const escala = useEstiloEscala(toque.progresso, 0.96); // 0,96 em 100 ms; volta com mola
  const corTexto = inativo && variant === 'primary'
    ? colors.disabledText
    : variant === 'primary' ? colors.onDark
    : variant === 'outline' ? (vermelho ? colors.red : colors.action)
    : colors.muted;

  return (
    // A mola (escala 0,96) fica num invólucro: o Pressable continua com o próprio estilo de pressionado.
    <Animated.View style={escala}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: inativo, busy: loading, ...(selected !== undefined && { selected }) }}
      onPress={onPress}
      onPressIn={toque.onPressIn}
      onPressOut={toque.onPressOut}
      disabled={inativo}
      style={({ pressed }) => [
        styles.base,
        compact ? styles.compacto : styles.normal,
        grande && styles.grande,
        styles[variant],
        vermelho && variant === 'primary' && styles.primaryVermelho,
        vermelho && variant === 'outline' && styles.outlineVermelho,
        elevated && !inativo && variant === 'primary' && (vermelho ? styles.sombraVermelha : shadow.button),
        inativo && variant === 'primary' && styles.desabilitado,
        inativo && variant !== 'primary' && styles.desabilitadoContorno,
        pressed && styles[`${variant}Pressionado` as const],
        pressed && vermelho && variant === 'primary' && styles.primaryVermelhoPressionado,
        pressed && vermelho && variant === 'outline' && styles.outlineVermelhoPressionado,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? colors.onDark : vermelho ? colors.red : colors.action} />
      ) : (
        <View style={styles.conteudo}>
          {icon?.(corTexto)}
          <Text
            style={[styles.texto, variant === 'ghost' && styles.textoGhost, compact && styles.textoCompacto, { color: corTexto }]}
            numberOfLines={1}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  normal: { minHeight: 60, borderRadius: radius.button },
  grande: { minHeight: 64 },
  compacto: { minHeight: 52, borderRadius: 26, paddingHorizontal: 20 },
  primary: { backgroundColor: colors.action },
  outline: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.action },
  ghost: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border },
  // Cor ao apertar; a "mola" (escala) vem de usePressMotion e some com "Remover animações".
  primaryPressionado: { backgroundColor: colors.deep },
  outlinePressionado: { backgroundColor: colors.tintSoft },
  ghostPressionado: { backgroundColor: colors.bg },
  // Tom vermelho (saídas): #C0392B com texto branco ≈ 5,4:1.
  primaryVermelho: { backgroundColor: colors.red },
  primaryVermelhoPressionado: { backgroundColor: colors.error },
  outlineVermelho: { borderColor: colors.red },
  outlineVermelhoPressionado: { backgroundColor: colors.redTintSoft },
  sombraVermelha: {
    shadowColor: colors.red, shadowOpacity: 0.35, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 5,
  },
  desabilitado: { backgroundColor: colors.disabledBg },
  desabilitadoContorno: { opacity: 0.5 },
  conteudo: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: touchMin },
  texto: { fontFamily: fonts.bold, fontSize: 19 },
  textoGhost: { fontFamily: fonts.semibold },
  textoCompacto: { fontSize: 17 },
});
