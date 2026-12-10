import { Href, usePathname, useRouter } from 'expo-router';
import { ReactNode, useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  interpolate, ReduceMotion, SharedValue, useAnimatedStyle, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEstiloEscala, usePressMotion } from '../hooks/usePressMotion';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { canto, cor, fonte, movimento, sombra, tamanho } from '../theme/opcaoC';
import { IconArrowIn, IconArrowOut, IconChart, IconHome, IconPackage, IconPlus, IconProps, IconUsers } from './icons';

/*
 * Barra de abas inferior (novo visual): Início, Clientes, [+], Pagamentos, Relatórios.
 * O Histórico fica no menu de três tracinhos do Início (MenuSuperior), junto com o Sair.
 * Aparece só nas quatro telas principais. As abas trocam de tela sem animação de abertura; o "+" do meio
 * gira 45° e abre em leque "Entrada" e "Saída". Tocar fora fecha.
 * Com "Reduzir movimento" do iOS: sem escala, sem giro e sem leque; as ações só aparecem com um fade curto.
 */

type Aba = { rota: '/' | '/clientes' | '/fornecedores' | '/relatorios'; rotulo: string; Icone: (p: IconProps) => ReactNode };

const ABAS_ESQUERDA: Aba[] = [
  { rota: '/', rotulo: 'Início', Icone: IconHome },
  { rota: '/clientes', rotulo: 'Clientes', Icone: IconUsers },
];
const ABAS_DIREITA: Aba[] = [
  // "Pagamentos" é o texto da tela; a rota e a API continuam "fornecedores".
  { rota: '/fornecedores', rotulo: 'Pagamentos', Icone: IconPackage },
  { rota: '/relatorios', rotulo: 'Relatórios', Icone: IconChart },
];
const ROTAS_COM_BARRA = new Set<string>(['/', '/clientes', '/fornecedores', '/relatorios']);

/** Altura da barra sem a área segura de baixo: as telas com barra reservam este espaço + insets.bottom. */
export const ALTURA_DA_BARRA = tamanho.alturaBarraAbas;

export function rotaTemBarraDeAbas(caminho: string): boolean {
  return ROTAS_COM_BARRA.has(caminho);
}

// Onde cada ação para, em relação ao centro do "+": leque para cima, uma de cada lado.
const LEQUE = { x: 78, y: 92 };
const SEMPRE = ReduceMotion.Never; // o app decide sozinho o que fazer com "Reduzir movimento"

export function BarraDeAbas() {
  const caminho = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: largura } = useWindowDimensions();
  const reduzir = useReduceMotion();
  const [aberto, setAberto] = useState(false);
  const progresso = useSharedValue(0); // 0 = fechado, 1 = leque aberto
  const estiloVeu = useAnimatedStyle(() => ({ opacity: progresso.get() }));

  useEffect(() => {
    const alvo = aberto ? 1 : 0;
    progresso.set(reduzir
      ? withTiming(alvo, { duration: movimento.fadeCurto, reduceMotion: SEMPRE })
      : withSpring(alvo, { duration: movimento.leque, dampingRatio: 0.72, reduceMotion: SEMPRE }));
  }, [aberto, reduzir, progresso]);

  // Fecha o leque ao trocar de tela e com o "voltar" do Android.
  useEffect(() => { setAberto(false); }, [caminho]);
  useEffect(() => {
    if (!aberto) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setAberto(false); return true; });
    return () => sub.remove();
  }, [aberto]);

  if (!rotaTemBarraDeAbas(caminho)) return null;

  const irPara = (rota: Aba['rota']) => {
    setAberto(false);
    if (rota === caminho) return;
    if (rota === '/') {
      if (router.canDismiss()) router.dismissAll();
      return;
    }
    // A partir do Início, empilha (o "voltar" volta ao Início); entre as outras abas, troca no lugar.
    if (caminho === '/') router.push(rota);
    else router.replace(rota);
  };

  const abrirRegistro = (rota: Href) => {
    setAberto(false);
    router.push(rota);
  };

  // O "+" fica 34 acima da barra: a base dele está 30 dp abaixo do topo da barra.
  const baseDoMais = insets.bottom + ALTURA_DA_BARRA + tamanho.elevacaoBotaoMais - tamanho.botaoMais;

  return (
    <>
      {/* Véu: tocar fora fecha o leque. Sempre montado para o fade de saída; só recebe toque aberto. */}
      <Animated.View style={[StyleSheet.absoluteFill, styles.veu, estiloVeu]} pointerEvents={aberto ? 'auto' : 'none'}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => setAberto(false)}
          accessibilityRole="button"
          accessibilityLabel="Fechar opções de registro"
          accessibilityElementsHidden={!aberto}
          importantForAccessibility={aberto ? 'auto' : 'no-hide-descendants'}
        />
      </Animated.View>

      {/* No iPad as abas ficam juntas no meio (até 640 de largura), sem se espalhar pela tela toda. */}
      <View style={[styles.barra, { paddingBottom: insets.bottom, height: ALTURA_DA_BARRA + insets.bottom, paddingHorizontal: Math.max(8, (largura - 640) / 2) }]}>
        {ABAS_ESQUERDA.map((a) => <BotaoAba key={a.rota} aba={a} ativa={a.rota === caminho} onPress={() => irPara(a.rota)} />)}
        {/* Vaga do "+": o botão fica na camada de cima, para ser tocável inteiro (inclusive a parte acima da barra). */}
        <View style={styles.vaga} />
        {ABAS_DIREITA.map((a) => <BotaoAba key={a.rota} aba={a} ativa={a.rota === caminho} onPress={() => irPara(a.rota)} />)}
      </View>

      {/* Camada do "+" e do leque: não bloqueia toques fora dos botões (box-none). */}
      <View style={[styles.camadaMais, { bottom: baseDoMais }]} pointerEvents="box-none">
        <AcaoDoLeque
          progresso={progresso} lado={-1} rotulo="Entrada" fundo={cor.entrouFundo} texto={cor.entrouTexto}
          Icone={IconArrowIn} visivel={aberto} reduzir={reduzir}
          onPress={() => abrirRegistro('/recebimentos/novo')}
        />
        <AcaoDoLeque
          progresso={progresso} lado={1} rotulo="Saída" fundo={cor.saiuFundo} texto={cor.saiuTexto}
          Icone={IconArrowOut} visivel={aberto} reduzir={reduzir}
          onPress={() => abrirRegistro('/saidas/novo')}
        />
        <BotaoMais progresso={progresso} aberto={aberto} reduzir={reduzir} onPress={() => setAberto((x) => !x)} />
      </View>
    </>
  );
}

function BotaoAba({ aba, ativa, onPress }: { aba: Aba; ativa: boolean; onPress: () => void }) {
  const { onPressIn, onPressOut, progresso } = usePressMotion();
  const escala = useEstiloEscala(progresso, movimento.escalaToque);
  const corIcone = ativa ? cor.musgo : cor.iconeInativo;
  // Texto inativo um tom mais escuro que o ícone: #9AA095 tem contraste baixo demais para letra de 11 (WCAG 4,5:1).
  const corTexto = ativa ? cor.musgo : cor.textoSecundario;
  return (
    <Pressable
      style={styles.aba}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="tab"
      accessibilityState={{ selected: ativa }}
      accessibilityLabel={aba.rotulo}
    >
      <Animated.View style={[styles.conteudoAba, escala]}>
        <aba.Icone size={24} color={corIcone} strokeWidth={ativa ? 2.4 : 2} />
        {/* Como na barra do iOS: o rótulo cresce pouco com letras maiores, para a barra não quebrar. */}
        <Text style={[styles.rotuloAba, { color: corTexto }, ativa && styles.rotuloAtivo]} numberOfLines={1} maxFontSizeMultiplier={1.3}>{aba.rotulo}</Text>
      </Animated.View>
    </Pressable>
  );
}

function BotaoMais({ progresso, aberto, reduzir, onPress }: {
  progresso: SharedValue<number>; aberto: boolean; reduzir: boolean; onPress: () => void;
}) {
  const toque = usePressMotion();
  const escala = useEstiloEscala(toque.progresso, movimento.escalaToque);
  const giro = useAnimatedStyle(() => ({
    transform: [{ rotate: `${reduzir ? 0 : 45 * progresso.get()}deg` }],
  }));
  return (
    <Pressable
      onPress={onPress}
      onPressIn={toque.onPressIn}
      onPressOut={toque.onPressOut}
      accessibilityRole="button"
      accessibilityLabel={aberto ? 'Fechar opções de registro' : 'Novo registro'}
      accessibilityHint={aberto ? undefined : 'Mostra as opções Entrada e Saída'}
      accessibilityState={{ expanded: aberto }}
      style={styles.mais}
    >
      <Animated.View style={[styles.circuloMais, escala]}>
        <Animated.View style={giro}>
          <IconPlus size={30} color={cor.sobreEscuro} strokeWidth={2.6} />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

function AcaoDoLeque({ progresso, lado, rotulo, fundo, texto, Icone, visivel, reduzir, onPress }: {
  progresso: SharedValue<number>; lado: -1 | 1; rotulo: string; fundo: string; texto: string;
  Icone: (p: IconProps) => ReactNode; visivel: boolean; reduzir: boolean; onPress: () => void;
}) {
  const toque = usePressMotion();
  const escala = useEstiloEscala(toque.progresso, movimento.escalaToque);
  const posicao = useAnimatedStyle(() => {
    const p = progresso.get();
    // Com "Reduzir movimento", a ação já nasce no lugar e só aparece (fade).
    const fator = reduzir ? 1 : p;
    return {
      opacity: interpolate(p, [0, 0.4, 1], [0, 1, 1]),
      transform: [
        { translateX: lado * LEQUE.x * fator },
        { translateY: -LEQUE.y * fator },
        { scale: reduzir ? 1 : interpolate(p, [0, 1], [0.6, 1]) },
      ],
    };
  });
  return (
    <Animated.View style={[styles.acao, posicao]} pointerEvents={visivel ? 'auto' : 'none'}>
      <Pressable
        onPress={onPress}
        onPressIn={toque.onPressIn}
        onPressOut={toque.onPressOut}
        accessibilityRole="button"
        accessibilityLabel={`Nova ${rotulo.toLowerCase()}`}
        accessibilityElementsHidden={!visivel}
        importantForAccessibility={visivel ? 'auto' : 'no-hide-descendants'}
      >
        <Animated.View style={[styles.pilulaAcao, { backgroundColor: fundo }, escala]}>
          <Icone size={22} color={texto} strokeWidth={2.4} />
          <Text style={[styles.textoAcao, { color: texto }]}>{rotulo}</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  veu: { backgroundColor: 'rgba(19,38,26,0.18)' },
  barra: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    flexDirection: 'row', alignItems: 'flex-start',
    backgroundColor: cor.superficie,
    borderTopLeftRadius: canto.barraAbas, borderTopRightRadius: canto.barraAbas,
    paddingHorizontal: 8,
    ...sombra.leve,
  },
  aba: { flex: 1, height: ALTURA_DA_BARRA, alignItems: 'center', justifyContent: 'center', minWidth: tamanho.toqueMinimo },
  conteudoAba: { alignItems: 'center', gap: 4 },
  rotuloAba: { fontFamily: fonte.textoMedio, fontSize: tamanho.rotuloAba },
  rotuloAtivo: { fontFamily: fonte.textoForte },
  vaga: { flex: 1, height: ALTURA_DA_BARRA },
  // Alta o bastante para conter o leque aberto (no Android, toque fora do pai não chega ao filho).
  camadaMais: {
    position: 'absolute', left: 0, right: 0, height: tamanho.botaoMais + LEQUE.y + 40,
    alignItems: 'center', justifyContent: 'flex-end',
  },
  mais: { width: tamanho.botaoMais, height: tamanho.botaoMais },
  circuloMais: {
    width: tamanho.botaoMais, height: tamanho.botaoMais, borderRadius: tamanho.botaoMais / 2,
    backgroundColor: cor.musgo, alignItems: 'center', justifyContent: 'center',
    ...sombra.botao,
  },
  // As ações saem do centro do "+" (mesma posição) e abrem para cima.
  // As ações nascem no centro do "+" e abrem para cima, uma para cada lado.
  acao: { position: 'absolute', bottom: (tamanho.botaoMais - 52) / 2, height: 52, alignItems: 'center', justifyContent: 'center' },
  pilulaAcao: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    height: 52, paddingHorizontal: 20, borderRadius: canto.pilula,
    ...sombra.botao, shadowOpacity: 0.16,
  },
  textoAcao: { fontFamily: fonte.textoForte, fontSize: 16 },
});
