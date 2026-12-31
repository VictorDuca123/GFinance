import { Stack } from 'expo-router';
import { ComponentRef, ReactNode, useEffect, useRef } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing, FadeInDown, ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBarraDeStatusEscura } from '../hooks/useBarraDeStatusEscura';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { cascata, duracao, mola } from '../theme/motion';
import { canto, cor, espacamentoTitulo, fonte } from '../theme/opcaoC';
import { mostrarDigitado, Tecla } from './NumericKeypad';
import { BotaoPrincipal, BotaoVoltar, Teclado } from './PecasOpcaoC';

/*
 * Layout das telas Nova entrada e Nova saída (Opção C):
 *  - metade de cima colorida: voltar + título, "João vai pagar", o valor em 72/800, chips e a linha de resumo;
 *  - folha branca por baixo, no alcance do polegar: teclado 3x4 e o botão de salvar (58).
 * Só aparência: o que cada tecla faz e o que o botão salva continuam na tela que usa este layout.
 */

const LARGURA_MAXIMA = 560;

interface Props {
  titulo: string;
  fundo: string;
  /** Botão no canto direito do topo (ex.: calendário). */
  direita?: ReactNode;
  /** Abas acima do valor (ex.: Entrada / Pendente). */
  abas?: ReactNode;
  /** Muda quando o valor mostrado passa a ser outro (troca de aba): o número entra de novo, deslizando. */
  chaveValor?: string;
  /** Ex.: "João vai pagar". */
  rotuloValor: string;
  /** Texto digitado ("1234,5"); vazio mostra R$ 0. */
  valorTxt: string;
  erroValor?: string | null;
  /** Chips principais (cliente ou fornecedor, data). */
  chips: ReactNode;
  /** Chips opcionais, numa segunda linha mais discreta (Pix, Dinheiro, Observação...). */
  chipsOpcionais?: ReactNode;
  /** Os chips ocupam a largura toda, divididos em partes iguais (use com <Chip largo />). */
  chipsLargos?: boolean;
  /** Ao tocar no rótulo do valor (ex.: "Escolha o cliente" abre a lista). */
  onRotuloPress?: () => void;
  /** Dica falada do rótulo tocável. */
  dicaRotulo?: string;
  /** Linha de resumo abaixo dos chips ("Fica faltando R$ 50"). */
  resumo?: ReactNode;
  /** Muda a cada tentativa de salvar com algo faltando: a tela sobe até os campos marcados em vermelho. */
  tentativa?: number;
  /** Conteúdo extra abaixo do resumo (ex.: campo de observação). */
  extra?: ReactNode;
  onTecla: (t: Tecla) => void;
  onLimpar: () => void;
  botao: { rotulo: string; onPress: () => void; desabilitado: boolean; carregando: boolean; dica: string; fundo?: string };
  /** Cor do valor grande (padrão: musgo). */
  corValor?: string;
  /** Por que o botão está desabilitado (escrito logo abaixo dele). */
  motivo?: string | null;
  /** Esconde o formulário do leitor de tela (janela de confirmação aberta por cima). */
  escondido?: boolean;
  /** Janela por cima (confirmação de envio). */
  sobreposicao?: ReactNode;
}

export function TelaDeValor(p: Props) {
  const insets = useSafeAreaInsets();

  useBarraDeStatusEscura();

  const reduzir = useReduceMotion();
  // Conferindo ou identificando: o que vai ser salvo não muda no meio do caminho. O voltar continua funcionando.
  const toques = p.botao.carregando ? 'none' : 'auto';
  const valor = `R$ ${p.valorTxt ? mostrarDigitado(p.valorTxt) : '0'}`;

  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (p.tentativa) rolagem.current?.scrollTo({ y: 0, animated: !reduzir });
  }, [p.tentativa, reduzir]);

  // A cada tecla o número dá um pulinho (cresce 4% e volta com mola). Sem pulo com "Remover animações".
  const pulo = useSharedValue(1);
  const anterior = useRef(p.valorTxt);
  useEffect(() => {
    if (anterior.current === p.valorTxt) return;
    anterior.current = p.valorTxt;
    if (reduzir) return;
    pulo.set(withSequence(
      withTiming(1.04, { duration: 70, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never }),
      withSpring(1, { ...mola, reduceMotion: ReduceMotion.Never }),
    ));
  }, [p.valorTxt, reduzir, pulo]);
  const estiloPulo = useAnimatedStyle(() => ({ transform: [{ scale: pulo.get() }] }));
  const entrar = (ordem: number) => (reduzir ? undefined
    : FadeInDown.delay(80 + ordem * cascata).springify().damping(mola.damping + 3).stiffness(mola.stiffness));

  return (
    // KeyboardAvoidingView: o teclado do sistema (observação) não cobre o campo.
    <KeyboardAvoidingView style={styles.tela} behavior="padding">
      {/* Fundo em camada própria: ao trocar de aba (Entrada / Pendente), a cor muda aos poucos. */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: p.fundo, transitionProperty: 'backgroundColor', transitionDuration: reduzir ? 0 : 260 },
        ]}
      />
      <Stack.Screen options={{ title: p.titulo }} />
      <ScrollView
        ref={rolagem}
        contentContainerStyle={styles.rolagem}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        importantForAccessibility={p.escondido ? 'no-hide-descendants' : 'auto'}
      >
        <View style={[styles.topo, { paddingTop: insets.top + 8 }]}>
          <View style={styles.cabecalho}>
            <BotaoVoltar />
            {/* O título fica no centro da tela, seja qual for a largura do botão da direita. */}
            <View style={styles.centroTitulo} pointerEvents="none">
              <Text style={styles.titulo} accessibilityRole="header">{p.titulo}</Text>
            </View>
            <View pointerEvents={toques}>{p.direita}</View>
          </View>

          {!!p.abas && <Animated.View pointerEvents={toques} entering={entrar(0)} style={styles.abas}>{p.abas}</Animated.View>}

          <Animated.View entering={entrar(1)} style={styles.blocoValor}>
            {p.onRotuloPress ? (
              <Pressable onPress={p.onRotuloPress} accessibilityRole="button" accessibilityHint={p.dicaRotulo} hitSlop={8} style={styles.rotuloTocavel}>
                <Text style={[styles.rotuloValor, styles.rotuloLink]} numberOfLines={1}>{p.rotuloValor}</Text>
              </Pressable>
            ) : (
              <Text style={styles.rotuloValor} numberOfLines={1}>{p.rotuloValor}</Text>
            )}
            <Animated.View
              key={p.chaveValor}
              entering={reduzir ? undefined : FadeInDown.duration(duracao.media)}
              style={[styles.linhaValor, estiloPulo]}
            >
              <Text
                accessibilityLabel={`Valor: ${valor}`}
                accessibilityLiveRegion="polite"
                style={[styles.valor, !!p.corValor && { color: p.corValor }, !p.valorTxt && styles.valorVazio]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.5}
              >
                {valor}
              </Text>
            </Animated.View>
          </Animated.View>
          {!!p.erroValor && (
            <Text style={styles.erro} accessibilityRole="alert" accessibilityLiveRegion="polite">{p.erroValor}</Text>
          )}

          <Animated.View pointerEvents={toques} entering={entrar(2)} style={[styles.chips, p.chipsLargos && styles.chipsLargos]}>{p.chips}</Animated.View>
          {!!p.chipsOpcionais && <Animated.View pointerEvents={toques} entering={entrar(3)} style={[styles.chips, p.chipsLargos && styles.chipsLargos]}>{p.chipsOpcionais}</Animated.View>}
          {p.resumo}
          {p.extra}
        </View>

        <Animated.View
          pointerEvents={toques}
          entering={reduzir ? undefined : FadeInDown.delay(60).springify().damping(mola.damping + 5).stiffness(mola.stiffness)}
          style={[styles.folha, { paddingBottom: insets.bottom + 16 }]}
        >
          <View style={styles.alca} />
          <View style={styles.conteudoFolha}>
            <Teclado onTecla={p.onTecla} onLimpar={p.onLimpar} />
            <BotaoPrincipal
              rotulo={p.botao.rotulo}
              onPress={p.botao.onPress}
              desabilitado={p.botao.desabilitado}
              carregando={p.botao.carregando}
              dica={p.botao.dica}
              fundo={p.botao.fundo}
            />
            {/* Botão cinza sem explicação confunde: o motivo fica escrito logo abaixo. */}
            {!!p.motivo && <Text style={styles.motivo}>{p.motivo}</Text>}
          </View>
        </Animated.View>
      </ScrollView>
      {p.sobreposicao}
    </KeyboardAvoidingView>
  );
}

/** "Fica faltando R$ 50": texto centralizado com o valor em negrito. */
export function LinhaResumo({ children, rotuloAcessivel }: { children: ReactNode; rotuloAcessivel: string }) {
  return (
    <Text style={styles.resumo} accessibilityLabel={rotuloAcessivel} accessibilityLiveRegion="polite">{children}</Text>
  );
}

export const estiloResumoForte = { fontFamily: fonte.tituloForte } as const;

const styles = StyleSheet.create({
  tela: { flex: 1 },
  rolagem: { flexGrow: 1 },

  topo: {
    width: '100%', maxWidth: LARGURA_MAXIMA, alignSelf: 'center',
    paddingHorizontal: 20, paddingBottom: 24, gap: 14, alignItems: 'center',
  },
  cabecalho: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  centroTitulo: { position: 'absolute', left: 0, right: 0 },
  titulo: { textAlign: 'center', fontFamily: fonte.textoForte, fontSize: 17, color: cor.musgo },

  abas: { alignSelf: 'stretch', paddingTop: 4 },
  blocoValor: { alignSelf: 'stretch', alignItems: 'center', paddingTop: 12 },
  linhaValor: { alignSelf: 'stretch', alignItems: 'center' },
  rotuloValor: { fontFamily: fonte.textoMedio, fontSize: 16, color: cor.textoSecundario },
  rotuloTocavel: { minHeight: 44, justifyContent: 'center' },
  rotuloLink: { fontFamily: fonte.textoSemi, color: cor.musgo, textDecorationLine: 'underline' },
  valor: {
    fontFamily: fonte.tituloForte, fontSize: 72, lineHeight: 84, letterSpacing: espacamentoTitulo(72),
    color: cor.musgo, fontVariant: ['tabular-nums'],
  },
  valorVazio: { opacity: 0.35 },
  erro: { fontFamily: fonte.textoSemi, fontSize: 15, color: cor.negativo, textAlign: 'center' },

  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  // As duas linhas (data e pagamento) com o mesmo respiro entre si e entre os chips, formando uma grade.
  chipsLargos: { alignSelf: 'stretch', flexWrap: 'nowrap', marginBottom: -6 },
  resumo: { fontFamily: fonte.textoSemi, fontSize: 16, color: cor.musgo, textAlign: 'center' },

  folha: {
    marginTop: 'auto', backgroundColor: cor.superficie,
    borderTopLeftRadius: canto.folha, borderTopRightRadius: canto.folha, paddingTop: 10,
  },
  alca: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: '#D9DDD4', marginBottom: 14 },
  conteudoFolha: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: 16, gap: 14 },
  motivo: { fontFamily: fonte.textoMedio, fontSize: 15, color: cor.textoSecundario, textAlign: 'center' },
});
