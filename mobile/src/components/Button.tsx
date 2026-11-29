import { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, shadow, touchMin } from '../constants/theme';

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
}

/**
 * Botão do app (canvas): primary = musgo sólido com texto branco; outline = borda musgo;
 * ghost = borda cinza e texto cinza escuro (ações secundárias como "Cancelar").
 */
export function Button({
  label, onPress, variant = 'primary', disabled = false, loading = false, icon, elevated, compact, selected, hint,
}: Props) {
  const inativo = disabled || loading;
  const corTexto = inativo && variant === 'primary'
    ? colors.disabledText
    : variant === 'primary' ? colors.onDark : variant === 'outline' ? colors.action : colors.muted;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: inativo, busy: loading, ...(selected !== undefined && { selected }) }}
      onPress={onPress}
      disabled={inativo}
      style={({ pressed }) => [
        styles.base,
        compact ? styles.compacto : styles.normal,
        styles[variant],
        elevated && !inativo && variant === 'primary' && shadow.button,
        inativo && variant === 'primary' && styles.desabilitado,
        inativo && variant !== 'primary' && styles.desabilitadoContorno,
        pressed && styles[`${variant}Pressionado` as const],
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? colors.onDark : colors.action} />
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
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  normal: { minHeight: 60, borderRadius: radius.button },
  compacto: { minHeight: 52, borderRadius: 26, paddingHorizontal: 20 },
  primary: { backgroundColor: colors.action },
  outline: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.action },
  ghost: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border },
  // Retorno básico ao toque; a "mola" entra na Etapa 4.
  primaryPressionado: { backgroundColor: colors.deep },
  outlinePressionado: { backgroundColor: colors.tintSoft },
  ghostPressionado: { backgroundColor: colors.bg },
  desabilitado: { backgroundColor: colors.disabledBg },
  desabilitadoContorno: { opacity: 0.5 },
  conteudo: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: touchMin },
  texto: { fontFamily: fonts.bold, fontSize: 19 },
  textoGhost: { fontFamily: fonts.semibold },
  textoCompacto: { fontSize: 17 },
});
