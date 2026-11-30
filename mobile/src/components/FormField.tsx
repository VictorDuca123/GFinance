import { ComponentRef, ReactNode, Ref, useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import Animated, {
  interpolateColor, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { colors, fonts, radius, touch } from '../constants/theme';
import { IconWarning } from './icons';

interface Props extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string | null;
  /** Texto fixo antes do valor, ex.: "R$". */
  prefix?: string;
  /** Altura mínima do campo (padrão 56 dp). */
  minHeight?: number;
  /** Conteúdo extra abaixo do campo (ex.: botão "Valor total", atalhos de data). */
  children?: ReactNode;
  /** Elemento dentro do campo, à direita (ex.: botão de olho da senha). */
  direita?: ReactNode;
  /** Destaca o campo como errado (borda vermelha e fundo rosado) sem texto embaixo: a mensagem fica em outro lugar. */
  marcarErro?: boolean;
  /** Cantos do campo (padrão: pílula). O login usa 18. */
  raio?: number;
  /** Rótulo escuro e em negrito (login, canvas tela 14). */
  rotuloForte?: boolean;
  /** Referência do campo de texto (ex.: pular do usuário para a senha). */
  refEntrada?: Ref<ComponentRef<typeof TextInput>>;
}

/**
 * Campo (canvas): rótulo visível acima; em foco, borda musgo com um anel suave em volta
 * (os dois aparecem com transição de 180 ms; é só cor e fade, então vale igual com "Remover animações");
 * com erro, borda vermelha de 3 dp + triângulo + mensagem (nunca só a cor).
 */
export function FormField({
  label, error, prefix, minHeight = touch, children, onFocus, onBlur, multiline,
  direita, marcarErro, raio = radius.field, rotuloForte, refEntrada, ...input
}: Props) {
  const [foco, setFoco] = useState(false);
  const comErro = !!error || !!marcarErro;
  const realce = useSharedValue(0); // 0 = sem foco, 1 = em foco
  useEffect(() => {
    realce.set(withTiming(foco && !comErro ? 1 : 0, { duration: 180, reduceMotion: ReduceMotion.Never }));
  }, [foco, comErro, realce]);
  const estiloBorda = useAnimatedStyle(() => ({
    borderColor: comErro ? colors.error : interpolateColor(realce.get(), [0, 1], [colors.border, colors.moss]),
  }));
  const estiloAnel = useAnimatedStyle(() => ({ opacity: realce.get() }));

  return (
    <View style={styles.bloco}>
      <Text style={[styles.rotulo, rotuloForte && styles.rotuloForte]}>{label}</Text>
      <Animated.View
        style={[
          styles.campo,
          { minHeight, borderRadius: raio },
          comErro && styles.campoErro,
          marcarErro && styles.campoErroFundo,
          !!direita && styles.campoComDireita,
          estiloBorda,
        ]}
      >
        <Animated.View style={[styles.anel, { borderRadius: raio + 6 }, estiloAnel]} pointerEvents="none" />
        {!!prefix && <Text style={styles.prefixo} accessibilityElementsHidden importantForAccessibility="no">{prefix}</Text>}
        <TextInput
          ref={refEntrada}
          {...input}
          multiline={multiline}
          accessibilityLabel={label}
          accessibilityHint={error ?? undefined}
          placeholderTextColor={colors.placeholder}
          onFocus={(e) => { setFoco(true); onFocus?.(e); }}
          onBlur={(e) => { setFoco(false); onBlur?.(e); }}
          style={[styles.entrada, multiline && styles.entradaMultilinha, { minHeight: minHeight - 6 }]}
        />
        {direita}
      </Animated.View>
      {!!error && (
        <View style={styles.erro} accessibilityRole="alert" accessibilityLiveRegion="polite">
          <IconWarning size={20} color={colors.error} strokeWidth={2.2} />
          <Text style={styles.textoErro}>{error}</Text>
        </View>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bloco: { gap: 8 },
  rotulo: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted },
  rotuloForte: { fontFamily: fonts.bold, fontSize: 17, color: colors.ink },
  campo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 22,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  // Anel de 4 dp em volta do campo em foco (o "box-shadow" do canvas).
  anel: {
    position: 'absolute', top: -6, left: -6, right: -6, bottom: -6,
    borderRadius: radius.field + 6, borderWidth: 4, borderColor: colors.focusRing,
  },
  // Borda de 3 dp sem "pular" o texto: o recuo diminui 1 dp para compensar.
  campoErroFundo: { backgroundColor: colors.errorFieldBg },
  campoComDireita: { paddingRight: 8 },
  campoErro: { borderWidth: 3, borderColor: colors.error, paddingHorizontal: 21 },
  prefixo: { fontFamily: fonts.semibold, fontSize: 20, color: colors.muted },
  entrada: { flex: 1, fontFamily: fonts.semibold, fontSize: 20, color: colors.ink, paddingVertical: 0 },
  entradaMultilinha: { paddingVertical: 12, textAlignVertical: 'top' },
  erro: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  textoErro: { flex: 1, fontFamily: fonts.bold, fontSize: 16, color: colors.error },
});
