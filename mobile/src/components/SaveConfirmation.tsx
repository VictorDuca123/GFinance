import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode, useEffect } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { colors, fonts, heroGradient, radius, shadow } from '../constants/theme';
import { Button } from './Button';
import { ErrorBanner } from './ErrorBanner';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { IconWarning } from './icons';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const CIRCULO = 104;
const CHECK = Math.round(CIRCULO * 0.45); // o check ocupa ~45% do círculo
// Check num quadro 24×24, centrado em (12, 12). Comprimento do traço ≈ 19,8.
const CAMINHO_CHECK = 'M5 12.25l4.5 4.5L19 7.25';
const COMPRIMENTO = 20;
const ESCONDIDO = COMPRIMENTO + 1; // um pouco além, para nem a ponta arredondada aparecer antes da hora
const SEMPRE = { reduceMotion: ReduceMotion.Never };

/**
 * Etapas depois de "Salvar" + identificação: enviando → ok | erro.
 * O sucesso só aparece depois que o servidor confirma a gravação (RF14).
 */
export type FaseEnvio = 'enviando' | 'ok' | 'erro';

interface Props {
  fase: FaseEnvio;
  /** Título depois que o servidor confirmou, ex.: "Registro de entrada concluído com sucesso". */
  tituloOk: string;
  /** Título enquanto espera o servidor. Padrão: "Salvando…". */
  tituloEnviando?: string;
  /** Título quando deu erro. Padrão: "Não foi possível salvar". */
  tituloErro?: string;
  /** Texto do botão no erro. Padrão: "Voltar ao formulário". */
  textoVoltar?: string;
  /** Linha principal, ex.: "R$ 800,00 de Ana Teste". */
  resumo: string;
  /** Linha menor, ex.: "Registrado por Responsável 2 · 26/11/2026". */
  detalhe?: string;
  /** Conteúdo extra só no sucesso (ex.: caixa "Saldo restante"). */
  extraOk?: ReactNode;
  erro?: string | null;
  /** Sucesso: fecha e sai da tela. */
  onConcluir: () => void;
  /** Erro: volta ao formulário com tudo preenchido. */
  onVoltar: () => void;
}

/** Janela sobre o formulário (canvas, telas 4 e 6): círculo em degradê, resumo e Concluir. */
export function SaveConfirmation(p: Props) {
  const { height } = useWindowDimensions();
  const reduzir = useReduceMotion();

  /*
   * Ao aparecer: véu com fade de 250 ms; cartão sobe 10 dp e vai de 0,98 a 1 em 300 ms; círculo entra
   * com mola de 0,6 a 1. No sucesso, o círculo dá a mola de novo e o check se desenha da esquerda para a
   * direita (300 ms) logo depois. Com "Remover animações": tudo aparece direto, só com fade de 150 ms.
   */
  const veu = useSharedValue(0);
  const cartao = useSharedValue(0);
  const circulo = useSharedValue(reduzir ? 1 : 0.6);
  const tracado = useSharedValue(ESCONDIDO);

  useEffect(() => {
    if (reduzir) {
      veu.set(withTiming(1, { duration: 150, ...SEMPRE }));
      cartao.set(withTiming(1, { duration: 150, ...SEMPRE }));
      circulo.set(1);
      return;
    }
    veu.set(withTiming(1, { duration: 250, easing: Easing.out(Easing.quad), ...SEMPRE }));
    cartao.set(withTiming(1, { duration: 300, easing: Easing.out(Easing.cubic), ...SEMPRE }));
    circulo.set(withSpring(1, { damping: 11, stiffness: 220, mass: 0.7, ...SEMPRE }));
    // Só ao abrir a janela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ok = p.fase === 'ok';
  useEffect(() => {
    if (!ok) {
      tracado.set(ESCONDIDO);
      return;
    }
    if (reduzir) {
      tracado.set(0);
      return;
    }
    circulo.set(0.6);
    circulo.set(withSpring(1, { damping: 11, stiffness: 220, mass: 0.7, ...SEMPRE }));
    tracado.set(ESCONDIDO);
    tracado.set(withDelay(180, withTiming(0, { duration: 300, easing: Easing.inOut(Easing.cubic), ...SEMPRE })));
  }, [ok, reduzir, circulo, tracado]);

  const estiloVeu = useAnimatedStyle(() => ({ opacity: veu.get() }));
  const estiloCartao = useAnimatedStyle(() => ({
    opacity: cartao.get(),
    transform: reduzir ? [] : [{ translateY: (1 - cartao.get()) * 10 }, { scale: 0.98 + cartao.get() * 0.02 }],
  }));
  const estiloCirculo = useAnimatedStyle(() => ({ transform: [{ scale: circulo.get() }] }));
  const propsCheck = useAnimatedProps(() => ({ strokeDashoffset: tracado.get() }));

  // "Não foi possível salvar" (canvas, tela 13). A mensagem abaixo vem do servidor ou da falta de conexão
  // e diz se é preciso conferir a lista antes de tentar de novo (gravação nunca é repetida sozinha, RF14).
  const titulo = p.fase === 'ok' ? p.tituloOk
    : p.fase === 'enviando' ? (p.tituloEnviando ?? 'Salvando…')
    : (p.tituloErro ?? 'Não foi possível salvar');

  return (
    <View style={styles.fundo} accessibilityViewIsModal>
      <Animated.View style={[styles.veu, estiloVeu]} pointerEvents="none" />
      <Animated.View style={[styles.cartao, { maxHeight: height - 48 }, estiloCartao]}>
        <ScrollView contentContainerStyle={styles.corpo} bounces={false}>
          <Animated.View style={[styles.circulo, estiloCirculo]}>
            {/* Fundo numa camada própria e o ícone numa camada por cima: o check nunca fica escondido. */}
            <View style={styles.camadaFundo}>
              {p.fase === 'erro'
                ? <View style={[StyleSheet.absoluteFill, styles.circuloErro]} />
                : <LinearGradient {...heroGradient} style={StyleSheet.absoluteFill} />}
            </View>
            <View style={styles.camadaIcone}>
              {ok && (
                <Svg
                  width={CHECK} height={CHECK} viewBox="0 0 24 24" fill="none"
                  accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
                >
                  <AnimatedPath
                    d={CAMINHO_CHECK}
                    stroke={colors.onDark}
                    strokeWidth={3.25}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={[COMPRIMENTO, COMPRIMENTO * 2]}
                    animatedProps={propsCheck}
                  />
                </Svg>
              )}
              {p.fase === 'enviando' && <ActivityIndicator size="large" color={colors.onDark} />}
              {p.fase === 'erro' && <IconWarning size={48} color={colors.error} strokeWidth={2.4} />}
            </View>
          </Animated.View>

          <Text style={styles.titulo} accessibilityRole="header" accessibilityLiveRegion="polite">{titulo}</Text>
          <Text style={styles.resumo}>{p.resumo}</Text>
          {!!p.detalhe && <Text style={styles.detalhe}>{p.detalhe}</Text>}

          {p.fase === 'ok' && p.extraOk}

          {p.fase === 'ok' && (
            <View style={styles.acoes}>
              <Button label="Concluir" onPress={p.onConcluir} elevated />
            </View>
          )}

          {p.fase === 'erro' && (
            <View style={styles.acoes}>
              {!!p.erro && <ErrorBanner message={p.erro} />}
              <Button label={p.textoVoltar ?? 'Voltar ao formulário'} onPress={p.onVoltar} hint="O que você preencheu continua lá." />
            </View>
          )}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fundo: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  veu: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrimMoss },
  cartao: {
    width: '100%',
    maxWidth: 600,
    backgroundColor: colors.surface,
    borderRadius: radius.sheet,
    overflow: 'hidden',
    ...shadow.dialog,
  },
  corpo: { alignItems: 'center', gap: 10, paddingHorizontal: 40, paddingTop: 40, paddingBottom: 28 },
  circulo: { width: CIRCULO, height: CIRCULO, borderRadius: CIRCULO / 2, overflow: 'hidden', marginBottom: 8 },
  camadaFundo: { ...StyleSheet.absoluteFill, zIndex: 0 },
  camadaIcone: { ...StyleSheet.absoluteFill, zIndex: 1, elevation: 1, alignItems: 'center', justifyContent: 'center' },
  circuloErro: { backgroundColor: colors.redTint },
  titulo: { fontFamily: fonts.heavy, fontSize: 28, lineHeight: 34, color: colors.ink, textAlign: 'center' },
  resumo: { fontFamily: fonts.bold, fontSize: 20, color: colors.ink, textAlign: 'center', fontVariant: ['tabular-nums'] },
  detalhe: { fontFamily: fonts.semibold, fontSize: 17, color: colors.muted, textAlign: 'center' },
  acoes: { alignSelf: 'stretch', gap: 12, marginTop: 14 },
});
