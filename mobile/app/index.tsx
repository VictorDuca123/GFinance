import { LinearGradient } from 'expo-linear-gradient';
import { Href, Stack, useFocusEffect, useRouter } from 'expo-router';
import { ComponentRef, ReactNode, Ref, RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FundoMusgo } from '../src/components/FundoMusgo';
import {
  IconArrowIn, IconArrowOut, IconChart, IconChevronRight, IconHistory, IconLogout, IconPackage, IconProps, IconUsers,
} from '../src/components/icons';
import { LogoMark } from '../src/components/LogoMark';
import { useSessao } from '../src/components/SessaoProvider';
import { ModuleCard } from '../src/components/ModuleCard';
import { Circulo, TransicaoCirculo } from '../src/components/TransicaoCirculo';
import { marcarChegadaPorCirculo } from '../src/components/EntradaPorCirculo';
import { APP_NAME } from '../src/constants/config';
import { colors, fonts, gutter, radius } from '../src/constants/theme';
import { useCartaoAtivo } from '../src/hooks/useCartaoAtivo';
import { useEstiloDesloca, useEstiloEscala, usePressMotion } from '../src/hooks/usePressMotion';
import { useReduceMotion } from '../src/hooks/useReduceMotion';

interface Modulo {
  id: string;
  titulo: string;
  descricao: string;
  rota: string;
  Icone: (p: IconProps) => ReactNode;
}

// Ordem do canvas (2 colunas): Clientes, Relatórios / Pagamentos, Histórico.
// "Pagamentos" é só o texto da tela; a rota e a API continuam "fornecedores".
const MODULOS: Modulo[] = [
  { id: 'clientes', titulo: 'Clientes', descricao: 'Cadastro e valores pendentes', rota: '/clientes', Icone: IconUsers },
  { id: 'relatorios', titulo: 'Relatórios', descricao: 'Totais e resultado por período', rota: '/relatorios', Icone: IconChart },
  { id: 'fornecedores', titulo: 'Pagamentos', descricao: 'Cadastro e consulta', rota: '/fornecedores', Icone: IconPackage },
  { id: 'historico', titulo: 'Histórico', descricao: 'Quem alterou o quê e quando', rota: '/historico', Icone: IconHistory },
];

type ElementoView = ComponentRef<typeof View>;

const LARGURA_LARGA = 900; // abaixo disso (tablet em pé, tela dividida) os atalhos empilham
const LARGURA_DUAS_COLUNAS = 600;

/*
 * Transição em círculo (canvas, tela 1). Só acontece ao tocar num card; não é animação de abertura.
 *  0 ms    card escolhido: o <FundoMusgo /> aparece por cima (fade 300 ms), tudo branco, escala 1,03 (useCartaoAtivo)
 *  30 ms   o círculo (o próprio <FundoMusgo /> recortado) nasce do centro do card e cobre a tela em 380 ms,
 *          com uma curva que sai rápida e desacelera sem tranco
 *  300 ms  a tela do módulo aparece por cima com fade de 200 ms (EntradaPorCirculo)
 *  volta   a tela some com fade; o círculo encolhe até o card em 300 ms (mesma curva) e o card volta ao normal
 * Com "Remover animações": sem círculo e sem escala; a tela aparece com fade de 150 ms.
 */
// Sai rápido e desacelera até parar, sem tranco (vale para crescer e para encolher).
const CURVA = Easing.bezier(0.22, 1, 0.36, 1);
const SEMPRE = { reduceMotion: ReduceMotion.Never };
const ATRASO_CIRCULO_MS = 30;
const CRESCER_MS = 380;
const ABRIR_TELA_MS = 300;
const ENCOLHER_MS = 300;
const CARD_VOLTA_MS = 300;

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduzir = useReduceMotion();

  const largo = width >= LARGURA_LARGA;
  const duasColunas = width >= LARGURA_DUAS_COLUNAS;
  const margem = largo ? gutter.wide : width >= LARGURA_DUAS_COLUNAS ? gutter.medium : gutter.narrow;

  const raiz = useRef<ElementoView>(null);
  const cards = useRef<Record<string, ElementoView | null>>({});
  const refCard = (id: string): Ref<ElementoView> => (v: ElementoView | null) => { cards.current[id] = v; };

  const [ativo, setAtivo] = useState<string | null>(null); // card escolhido
  const [circulo, setCirculo] = useState<Circulo | null>(null);
  const progresso = useSharedValue(0); // 0 = círculo no centro do card, 1 = tela coberta
  const ocupado = useRef(false); // toques durante a transição são ignorados
  const abriuTela = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const depois = (ms: number, fn: () => void) => { timers.current.push(setTimeout(fn, ms)); };

  // A identificação ("Quem vai fazer essa alteração?") acontece ao salvar, dentro do formulário.
  function abrir(id: string, rota: string) {
    if (ocupado.current) return;
    ocupado.current = true;
    if (reduzir) {
      marcarChegadaPorCirculo(true); // sem círculo e sem escala: a tela aparece com fade de 150 ms
      router.push(rota as Href);
      depois(600, () => { ocupado.current = false; }); // ignora o segundo toque de um toque duplo
      return;
    }
    setAtivo(id);
    // Mede o card e a tela para o círculo nascer do centro do card tocado.
    medirCentro(cards.current[id], raiz).then((c) => {
      if (!c) return; // sem medida: segue sem o círculo (a tela abre com fade mesmo assim)
      progresso.set(0);
      setCirculo(c);
      progresso.set(withDelay(ATRASO_CIRCULO_MS, withTiming(1, { duration: CRESCER_MS, easing: CURVA, ...SEMPRE })));
    });
    depois(ABRIR_TELA_MS, () => {
      abriuTela.current = true;
      marcarChegadaPorCirculo(false);
      router.push(rota as Href);
    });
  }

  // Volta para a tela inicial: o círculo encolhe até o card de origem e o card volta ao normal.
  useFocusEffect(
    useCallback(() => {
      if (!abriuTela.current) return;
      abriuTela.current = false;
      // A tela do módulo já sumiu com fade (EntradaPorCirculo); agora o círculo encolhe até o card.
      progresso.set(withTiming(0, { duration: ENCOLHER_MS, easing: CURVA, ...SEMPRE }));
      depois(ENCOLHER_MS, () => {
        setCirculo(null);
        setAtivo(null);
      });
      depois(ENCOLHER_MS + CARD_VOLTA_MS, () => { ocupado.current = false; });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  return (
    <View style={styles.tela} ref={raiz} collapsable={false}>
      <Stack.Screen options={{ headerShown: false, title: APP_NAME }} />
      <FundoMusgo />
      <ScrollView
        contentContainerStyle={[
          styles.conteudo,
          { paddingHorizontal: margem, paddingTop: largo ? Math.max(insets.top + 24, 70) : insets.top + 24, paddingBottom: insets.bottom + 40 },
        ]}
      >
        <View style={styles.topo}>
          <LogoMark />
          <BotaoSair />
        </View>

        <Text style={[styles.titulo, !largo && styles.tituloEstreito]} accessibilityRole="header">
          Olá! O que vamos fazer hoje?
        </Text>

        <View style={[styles.atalhos, !largo && styles.atalhosEmPe]}>
          <Atalho
            titulo="Registrar entrada"
            descricao="Quando um cliente pagar"
            ref={refCard('entrada')}
            circulo={colors.tint}
            Icone={IconArrowIn}
            corIcone={colors.action}
            ativo={ativo === 'entrada'}
            onPress={() => abrir('entrada', '/recebimentos/novo')}
            empilhado={!largo}
          />
          <Atalho
            titulo="Registrar saída"
            descricao="Quando você pagar um fornecedor"
            ref={refCard('saida')}
            circulo={colors.redTint}
            Icone={IconArrowOut}
            corIcone={colors.red}
            vermelho
            ativo={ativo === 'saida'}
            onPress={() => abrir('saida', '/saidas/novo')}
            empilhado={!largo}
          />
        </View>

        <View style={styles.grade}>
          {MODULOS.map((m) => (
            <View key={m.id} style={[styles.celula, { flexBasis: duasColunas ? '45%' : '100%' }]}>
              <ModuleCard
                ref={refCard(m.id)}
                titulo={m.titulo}
                descricao={m.descricao}
                Icone={m.Icone}
                ativo={ativo === m.id}
                onPress={() => abrir(m.id, m.rota)}
              />
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Durante a transição, nada abaixo recebe toque. */}
      {!!ativo && <View style={StyleSheet.absoluteFill} />}
      {circulo && <TransicaoCirculo circulo={circulo} progresso={progresso} />}
    </View>
  );
}

/** Centro do card e raio que cobre a tela inteira a partir dele, relativos à tela inicial. */
function medirCentro(card: ElementoView | null | undefined, raiz: RefObject<ElementoView | null>): Promise<Circulo | null> {
  return new Promise((resolver) => {
    const tela = raiz.current;
    if (!card || !tela) {
      resolver(null);
      return;
    }
    tela.measureInWindow((tx, ty, tw, th) => {
      card.measureInWindow((x, y, w, h) => {
        if (!tw || !th || !w || !h) {
          resolver(null);
          return;
        }
        const cx = x + w / 2 - tx;
        const cy = y + h / 2 - ty;
        // Distância até o canto mais longe da tela: com esse raio, o círculo cobre tudo.
        const raio = Math.ceil(Math.max(
          Math.hypot(cx, cy), Math.hypot(tw - cx, cy), Math.hypot(cx, th - cy), Math.hypot(tw - cx, th - cy),
        )) + 2;
        resolver({ cx, cy, raio, largura: tw, altura: th });
      });
    });
  });
}

/** Pergunta "Sair do GFinance?" antes de encerrar (um toque sem querer não desconecta o tablet). */
function confirmarSaida(sair: () => void) {
  // Na web, o Alert do React Native não mostra botões: usa a confirmação do navegador.
  if (Platform.OS === 'web') {
    if (window.confirm('Sair do GFinance?')) sair();
    return;
  }
  Alert.alert('Sair do GFinance?', undefined, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Sair', style: 'destructive', onPress: sair },
  ]);
}

/** "Sair" discreto (ícone + texto): pede confirmação, encerra a sessão e volta ao login. */
function BotaoSair() {
  const { sair } = useSessao();
  const [saindo, setSaindo] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Sair"
      accessibilityHint="Encerra a sessão neste aparelho e volta para a tela de entrar"
      accessibilityState={{ busy: saindo, disabled: saindo }}
      disabled={saindo}
      onPress={() => confirmarSaida(async () => {
        setSaindo(true);
        await sair();
        setSaindo(false);
      })}
      style={({ pressed }) => [styles.sair, pressed && styles.sairPressionado]}
    >
      <IconLogout size={22} color="rgba(255,255,255,0.82)" strokeWidth={2.2} />
      <Text style={styles.textoSair}>Sair</Text>
    </Pressable>
  );
}

interface AtalhoProps {
  titulo: string;
  descricao: string;
  circulo: string;
  Icone: (p: IconProps) => ReactNode;
  corIcone: string;
  /** Registrar saída: escolhido, o botão fica com degradê vermelho (o círculo da transição segue musgo). */
  vermelho?: boolean;
  ativo: boolean;
  onPress: () => void;
  empilhado: boolean;
  ref?: Ref<ElementoView>;
}

// Degradê do botão de saída escolhido (vermelho escuro → vermelho das saídas).
const DEGRADE_SAIDA = [colors.error, colors.red] as const;

/** Atalho grande e branco do canvas (112 dp): leva direto ao formulário. */
function Atalho({ titulo, descricao, circulo, Icone, corIcone, vermelho, ativo, onPress, empilhado, ref }: AtalhoProps) {
  const toque = usePressMotion();
  const escala = useEstiloEscala(toque.progresso, 0.96);
  const seta = useEstiloDesloca(toque.progresso, 'x', 6);
  const a = useCartaoAtivo(ativo, circulo);
  return (
    // Botão grande: mesma mola dos botões (afunda para 96%) e a seta avança 6 dp.
    <View ref={ref} collapsable={false} style={[styles.celulaAtalho, empilhado && styles.celulaAtalhoEmPe]}>
      <Animated.View style={[styles.preenche, escala]}>
        <Animated.View style={[styles.preenche, a.estiloEscala]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${titulo}. ${descricao}`}
            onPress={onPress}
            onPressIn={toque.onPressIn}
            onPressOut={toque.onPressOut}
            style={({ pressed }) => [
              styles.atalho,
              pressed && !ativo && styles.atalhoPressionado,
              ativo && (vermelho ? styles.atalhoAtivoVermelho : styles.atalhoAtivo),
            ]}
          >
            <Animated.View style={[StyleSheet.absoluteFill, a.estiloDegrade]} pointerEvents="none">
              {vermelho
                ? <LinearGradient colors={DEGRADE_SAIDA} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                : <FundoMusgo />}
            </Animated.View>
            <Animated.View style={[styles.circuloAtalho, a.estiloCirculo]}>
              <Animated.View style={a.estiloColorido}><Icone size={38} color={corIcone} strokeWidth={2} /></Animated.View>
              <Animated.View style={[styles.sobreposto, a.estiloBranco]}><Icone size={38} color={colors.onDark} strokeWidth={2} /></Animated.View>
            </Animated.View>
            <View style={styles.textosAtalho}>
              <Animated.Text style={[styles.tituloAtalho, a.estiloTitulo]}>{titulo}</Animated.Text>
              <Animated.Text style={[styles.descricaoAtalho, a.estiloDescricao]}>{descricao}</Animated.Text>
            </View>
            <Animated.View style={[styles.setaAtalho, seta]}>
              <Animated.View style={a.estiloColorido}>
                <IconChevronRight size={36} color={vermelho ? colors.red : colors.action} strokeWidth={3} />
              </Animated.View>
              <Animated.View style={[styles.sobreposto, a.estiloBranco]}>
                <IconChevronRight size={36} color={colors.onDark} strokeWidth={3} />
              </Animated.View>
            </Animated.View>
          </Pressable>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.forest },
  conteudo: { width: '100%', maxWidth: 1280, alignSelf: 'center', gap: 28 },

  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  sair: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    minHeight: 48, paddingHorizontal: 16, borderRadius: 24,
  },
  sairPressionado: { backgroundColor: 'rgba(255,255,255,0.12)' },
  textoSair: { fontFamily: fonts.semibold, fontSize: 17, color: 'rgba(255,255,255,0.82)' },
  titulo: { fontFamily: fonts.heavy, fontSize: 40, lineHeight: 46, color: colors.onDark, marginTop: 2 },
  tituloEstreito: { fontSize: 34, lineHeight: 40 },

  atalhos: { flexDirection: 'row', gap: 20, marginTop: 4 },
  atalhosEmPe: { flexDirection: 'column', gap: 16 },
  // Lado a lado (deitado), as duas células dividem a largura por igual; empilhadas, cada uma tem a própria altura.
  celulaAtalho: { flexGrow: 1, flexBasis: 0 },
  celulaAtalhoEmPe: { flexGrow: 0, flexBasis: 'auto' },
  atalho: {
    flexGrow: 1,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    minHeight: 112,
    paddingLeft: 18,
    paddingRight: 16,
    paddingVertical: 14,
    borderRadius: radius.sheet,
    backgroundColor: colors.surface,
    shadowColor: '#000000', shadowOpacity: 0.22, shadowRadius: 30, shadowOffset: { width: 0, height: 14 }, elevation: 6,
  },
  atalhoPressionado: { backgroundColor: colors.tintSoft },
  // Sombra do botão escolhido: 0 14 34 rgba(42,85,48,0.40) (vermelha na saída).
  atalhoAtivo: { shadowColor: colors.action, shadowOpacity: 0.4, shadowRadius: 34, shadowOffset: { width: 0, height: 14 }, elevation: 8 },
  atalhoAtivoVermelho: { shadowColor: colors.red, shadowOpacity: 0.4, shadowRadius: 34, shadowOffset: { width: 0, height: 14 }, elevation: 8 },
  preenche: { flexGrow: 1 },
  sobreposto: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  circuloAtalho: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  textosAtalho: { flex: 1, gap: 4 },
  tituloAtalho: { fontFamily: fonts.heavy, fontSize: 27, color: colors.ink },
  descricaoAtalho: { fontFamily: fonts.semibold, fontSize: 17, color: colors.muted },
  setaAtalho: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },

  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 24, marginTop: 4 },
  celula: { flexGrow: 1 },
});
