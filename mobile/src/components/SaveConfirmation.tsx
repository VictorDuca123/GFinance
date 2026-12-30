import { ReactNode, useEffect } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing, FadeInUp, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { duracao, mola } from '../theme/motion';
import { canto, cor, espacamentoTitulo, fonte } from '../theme/opcaoC';
import { vibrar } from '../utils/vibrar';
import { ErrorBanner } from './ErrorBanner';
import { IconWarning } from './icons';
import { BotaoPrincipal } from './PecasOpcaoC';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const CIRCULO = 104;
const CHECK = Math.round(CIRCULO * 0.45);
const CAMINHO_CHECK = 'M5 12.25l4.5 4.5L19 7.25';
const COMPRIMENTO = 20;
const ESCONDIDO = COMPRIMENTO + 1;
const SEMPRE = { reduceMotion: ReduceMotion.Never };

/**
 * Etapas depois de "Salvar": enviando → ok | erro.
 * O sucesso só aparece depois que o servidor confirma a gravação.
 */
export type FaseEnvio = 'enviando' | 'ok' | 'erro';

interface Props {
  fase: FaseEnvio;
  /** Título depois que o servidor confirmou, ex.: "Entrada salva". */
  tituloOk: string;
  tituloEnviando?: string;
  tituloErro?: string;
  textoVoltar?: string;
  /** Dica falada do botão de voltar no erro. */
  dicaVoltar?: string;
  /** Segundo botão no erro (ex.: "Concluir sem a entrada"). */
  outraSaidaNoErro?: { rotulo: string; onPress: () => void };
  /** Linha principal, ex.: "R$ 250 de João". */
  resumo: string;
  /** Linha menor, ex.: "por Responsável 1, hoje às 14:20". */
  detalhe?: string;
  /** Selo amarelo no sucesso, ex.: "João agora deve R$ 50". */
  destaque?: string | null;
  /** Conteúdo extra só no sucesso. */
  extraOk?: ReactNode;
  erro?: string | null;
  /** Cor da tela (padrão: sálvia). */
  fundo?: string;
  onConcluir: () => void;
  /** "Registrar outra": limpa o formulário e fica na tela. */
  onOutra?: () => void;
  textoOutra?: string;
  onVoltar: () => void;
}

/** Tela de sucesso: círculo escuro que "pula", check que se desenha, resumo e os botões no alcance do polegar. */
export function SaveConfirmation(p: Props) {
  const insets = useSafeAreaInsets();
  const reduzir = useReduceMotion();

  const veu = useSharedValue(0);
  const circulo = useSharedValue(reduzir ? 1 : 0.6);
  const tracado = useSharedValue(ESCONDIDO);

  useEffect(() => {
    veu.set(withTiming(1, { duration: reduzir ? duracao.curta : duracao.media, ...SEMPRE }));
    if (!reduzir) circulo.set(withSpring(1, { ...mola, ...SEMPRE }));
    // Só ao abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ok = p.fase === 'ok';
  useEffect(() => {
    if (p.fase === 'erro') vibrar.erro();
    if (!ok) {
      tracado.set(ESCONDIDO);
      return;
    }
    vibrar.sucesso();
    if (reduzir) {
      tracado.set(0);
      return;
    }
    circulo.set(0.7);
    circulo.set(withSpring(1, { damping: 10, stiffness: 220, mass: 0.7, ...SEMPRE }));
    tracado.set(ESCONDIDO);
    tracado.set(withDelay(160, withTiming(0, { duration: 250, easing: Easing.inOut(Easing.cubic), ...SEMPRE })));
  }, [ok, p.fase, reduzir, circulo, tracado]);

  const estiloVeu = useAnimatedStyle(() => ({ opacity: veu.get() }));
  const estiloCirculo = useAnimatedStyle(() => ({ transform: [{ scale: circulo.get() }] }));
  const propsCheck = useAnimatedProps(() => ({ strokeDashoffset: tracado.get() }));

  const titulo = p.fase === 'ok' ? p.tituloOk
    : p.fase === 'enviando' ? (p.tituloEnviando ?? 'Salvando…')
    : (p.tituloErro ?? 'Não foi possível salvar');
  const fundo = p.fase === 'erro' ? cor.saiuFundo : (p.fundo ?? cor.entrouFundo);
  const entrar = (ordem: number) => (reduzir ? undefined : FadeInUp.delay(200 + ordem * 60).duration(duracao.media));

  return (
    <Animated.View style={[styles.tela, { backgroundColor: fundo }, estiloVeu]} accessibilityViewIsModal>
      <ScrollView
        contentContainerStyle={[styles.corpo, { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 20 }]}
        bounces={false}
      >
        <View style={styles.centro}>
          <Animated.View style={[styles.circulo, p.fase === 'erro' && styles.circuloErro, estiloCirculo]}>
            {ok && (
              <Svg width={CHECK} height={CHECK} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <AnimatedPath
                  d={CAMINHO_CHECK}
                  stroke={cor.sobreEscuro}
                  strokeWidth={3.25}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={[COMPRIMENTO, COMPRIMENTO * 2]}
                  animatedProps={propsCheck}
                />
              </Svg>
            )}
            {p.fase === 'enviando' && <ActivityIndicator size="large" color={cor.sobreEscuro} />}
            {p.fase === 'erro' && <IconWarning size={44} color={cor.saiuTexto} strokeWidth={2.4} />}
          </Animated.View>

          <Text style={styles.titulo} accessibilityRole="header" accessibilityLiveRegion="polite">{titulo}</Text>
          <Animated.Text entering={entrar(0)} style={styles.resumo}>{p.resumo}</Animated.Text>
          {!!p.detalhe && <Animated.Text entering={entrar(1)} style={styles.detalhe}>{p.detalhe}</Animated.Text>}
          {ok && !!p.destaque && (
            <Animated.View entering={entrar(2)} style={[styles.selo, fundo === cor.receberFundo && styles.seloSobreAmarelo]}>
              <Text style={styles.textoSelo}>{p.destaque}</Text>
            </Animated.View>
          )}
          {ok && p.extraOk}
        </View>

        {ok && (
          <View style={styles.acoes}>
            <BotaoPrincipal rotulo="Concluir" onPress={p.onConcluir} />
            {!!p.onOutra && <BotaoPrincipal rotulo={p.textoOutra ?? 'Registrar outra'} onPress={p.onOutra} secundario />}
          </View>
        )}

        {p.fase === 'erro' && (
          <View style={styles.acoes}>
            {!!p.erro && <ErrorBanner message={p.erro} />}
            <BotaoPrincipal rotulo={p.textoVoltar ?? 'Voltar ao formulário'} onPress={p.onVoltar} dica={p.dicaVoltar ?? 'O que você preencheu continua lá.'} />
            {p.outraSaidaNoErro && <BotaoPrincipal rotulo={p.outraSaidaNoErro.rotulo} onPress={p.outraSaidaNoErro.onPress} secundario />}
          </View>
        )}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tela: { ...StyleSheet.absoluteFill },
  corpo: { flexGrow: 1, paddingHorizontal: 24, width: '100%', maxWidth: 560, alignSelf: 'center' },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 24 },
  circulo: {
    width: CIRCULO, height: CIRCULO, borderRadius: CIRCULO / 2, backgroundColor: cor.musgo,
    alignItems: 'center', justifyContent: 'center', marginBottom: 20,
    shadowColor: cor.musgo, shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 8,
  },
  circuloErro: { backgroundColor: cor.superficie },
  titulo: {
    fontFamily: fonte.tituloForte, fontSize: 40, lineHeight: 46, letterSpacing: espacamentoTitulo(40),
    color: cor.musgo, textAlign: 'center',
  },
  resumo: { fontFamily: fonte.textoForte, fontSize: 19, color: cor.musgo, textAlign: 'center', fontVariant: ['tabular-nums'] },
  detalhe: { fontFamily: fonte.texto, fontSize: 15, color: cor.textoSecundario, textAlign: 'center' },
  selo: { marginTop: 14, backgroundColor: cor.receberFundo, borderRadius: canto.pilula, paddingHorizontal: 18, paddingVertical: 10 },
  seloSobreAmarelo: { backgroundColor: cor.superficie },
  textoSelo: { fontFamily: fonte.textoForte, fontSize: 16, color: cor.receberTexto, textAlign: 'center' },
  acoes: { gap: 12 },
});
