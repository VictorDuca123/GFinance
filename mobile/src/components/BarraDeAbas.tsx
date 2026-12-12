import { Href, usePathname, useRouter } from 'expo-router';
import { ReactNode, useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  interpolate, ReduceMotion, SharedValue, useAnimatedStyle, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEstiloEscala, usePressMotion } from '../hooks/usePressMotion';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { curva, duracao, mola } from '../theme/motion';
import { vibrar } from '../utils/vibrar';
import { canto, cor, fonte, movimento, sombra, tamanho } from '../theme/opcaoC';
import { IconArrowIn, IconArrowOut, IconCard, IconChart, IconHome, IconPlus, IconProps, IconUser, IconUsers } from './icons';

/*
 * Barra de abas inferior: Início, Clientes, [+], Pagamentos, Relatórios.
 * O "+" gira 45° e abre Entrada e Saída em blocos, com Novo cliente e Novo fornecedor em pílulas logo abaixo.
 * Tocar fora fecha. Com "Reduzir movimento": sem giro nem mola, só um fade curto.
 */

type Aba = { rota: '/' | '/clientes' | '/fornecedores' | '/relatorios'; rotulo: string; Icone: (p: IconProps) => ReactNode };

const ABAS_ESQUERDA: Aba[] = [
  { rota: '/', rotulo: 'Início', Icone: IconHome },
  { rota: '/clientes', rotulo: 'Clientes', Icone: IconUsers },
];
const ABAS_DIREITA: Aba[] = [
  // "Pagamentos" é o texto da tela; a rota e a API continuam "fornecedores".
  { rota: '/fornecedores', rotulo: 'Pagamentos', Icone: IconCard },
  { rota: '/relatorios', rotulo: 'Relatórios', Icone: IconChart },
];
const ROTAS_COM_BARRA = new Set<string>(['/', '/clientes', '/fornecedores', '/relatorios']);

/** Altura da barra sem a área segura de baixo: as telas com barra reservam este espaço + insets.bottom. */
export const ALTURA_DA_BARRA = tamanho.alturaBarraAbas;

export function rotaTemBarraDeAbas(caminho: string): boolean {
  return ROTAS_COM_BARRA.has(caminho);
}

const BLOCO = { largura: 184, altura: 104 };
const ALTURA_DO_LEQUE = BLOCO.altura + 12 + tamanho.toqueMinimo + 20;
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
    if (reduzir || !aberto) {
      progresso.set(withTiming(alvo, { duration: duracao.curta, easing: curva, reduceMotion: SEMPRE }));
    } else {
      progresso.set(withSpring(alvo, { ...mola, reduceMotion: SEMPRE }));
    }
  }, [aberto, reduzir, progresso]);

  // Fecha o leque ao trocar de tela (ajuste durante o desenho, sem um quadro com o leque ainda aberto).
  const [caminhoAnterior, setCaminhoAnterior] = useState(caminho);
  if (caminho !== caminhoAnterior) {
    setCaminhoAnterior(caminho);
    setAberto(false);
  }
  // E com o "voltar" do Android.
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

  const alternar = () => {
    if (!aberto) vibrar.leve();
    setAberto((x) => !x);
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
        <View style={styles.leque} pointerEvents="box-none">
          <View style={styles.linhaBlocos} pointerEvents="box-none">
            <BlocoDoLeque
              progresso={progresso} lado={-1} rotulo="Entrada" fundo={cor.entrouFundo} texto={cor.entrouTexto}
              Icone={IconArrowIn} visivel={aberto} reduzir={reduzir}
              onPress={() => abrirRegistro('/recebimentos/novo')}
            />
            <BlocoDoLeque
              progresso={progresso} lado={1} rotulo="Saída" fundo={cor.saiuFundo} texto={cor.saiuTexto}
              Icone={IconArrowOut} visivel={aberto} reduzir={reduzir}
              onPress={() => abrirRegistro('/saidas/novo')}
            />
          </View>
          <View style={styles.linhaPilulas} pointerEvents="box-none">
            <PilulaDoLeque progresso={progresso} rotulo="Novo cliente" Icone={IconUser} visivel={aberto} onPress={() => abrirRegistro('/clientes/novo')} />
            <PilulaDoLeque progresso={progresso} rotulo="Novo fornecedor" Icone={IconCard} visivel={aberto} onPress={() => abrirRegistro('/fornecedores/novo')} />
          </View>
        </View>
        <BotaoMais progresso={progresso} aberto={aberto} reduzir={reduzir} onPress={alternar} />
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
      accessibilityHint={aberto ? undefined : 'Mostra Entrada, Saída, Novo cliente e Novo fornecedor'}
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

function BlocoDoLeque({ progresso, lado, rotulo, fundo, texto, Icone, visivel, reduzir, onPress }: {
  progresso: SharedValue<number>; lado: -1 | 1; rotulo: string; fundo: string; texto: string;
  Icone: (p: IconProps) => ReactNode; visivel: boolean; reduzir: boolean; onPress: () => void;
}) {
  const toque = usePressMotion();
  const escala = useEstiloEscala(toque.progresso, movimento.escalaToque);
  const posicao = useAnimatedStyle(() => {
    const p = progresso.get();
    const fator = reduzir ? 0 : 1 - p;
    return {
      opacity: interpolate(p, [0, 0.35, 1], [0, 1, 1]),
      transform: [
        { translateX: -lado * 60 * fator },
        { translateY: (BLOCO.altura + 40) * fator },
        { scale: reduzir ? 1 : interpolate(p, [0, 1], [0.4, 1]) },
      ],
    };
  });
  return (
    <Animated.View style={[styles.celulaBloco, posicao]} pointerEvents={visivel ? 'auto' : 'none'}>
      <Pressable
        onPress={onPress}
        onPressIn={toque.onPressIn}
        onPressOut={toque.onPressOut}
        accessibilityRole="button"
        accessibilityLabel={`Nova ${rotulo.toLowerCase()}`}
        accessibilityElementsHidden={!visivel}
        importantForAccessibility={visivel ? 'auto' : 'no-hide-descendants'}
      >
        <Animated.View style={[styles.bloco, { backgroundColor: fundo }, escala]}>
          <Icone size={24} color={texto} strokeWidth={2.4} />
          <Text style={[styles.textoBloco, { color: texto }]} numberOfLines={1}>{rotulo}</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

function PilulaDoLeque({ progresso, rotulo, Icone, visivel, onPress }: {
  progresso: SharedValue<number>; rotulo: string; Icone: (p: IconProps) => ReactNode; visivel: boolean; onPress: () => void;
}) {
  const toque = usePressMotion();
  const escala = useEstiloEscala(toque.progresso, movimento.escalaToque);
  const estilo = useAnimatedStyle(() => {
    const p = progresso.get();
    return {
      opacity: interpolate(p, [0.5, 1], [0, 1], 'clamp'),
      transform: [{ translateY: interpolate(p, [0.5, 1], [10, 0], 'clamp') }],
    };
  });
  return (
    <Animated.View style={[styles.celulaPilula, estilo]} pointerEvents={visivel ? 'auto' : 'none'}>
      <Pressable
        onPress={onPress}
        onPressIn={toque.onPressIn}
        onPressOut={toque.onPressOut}
        accessibilityRole="button"
        accessibilityLabel={rotulo}
        accessibilityElementsHidden={!visivel}
        importantForAccessibility={visivel ? 'auto' : 'no-hide-descendants'}
      >
        <Animated.View style={[styles.pilula, escala]}>
          <Icone size={18} color={cor.musgo} strokeWidth={2.2} />
          <Text style={styles.textoPilula} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{rotulo}</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  veu: { backgroundColor: cor.veu },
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
  camadaMais: {
    position: 'absolute', left: 0, right: 0, height: tamanho.botaoMais + ALTURA_DO_LEQUE,
    alignItems: 'center', justifyContent: 'flex-end',
  },
  mais: { width: tamanho.botaoMais, height: tamanho.botaoMais },
  circuloMais: {
    width: tamanho.botaoMais, height: tamanho.botaoMais, borderRadius: tamanho.botaoMais / 2,
    backgroundColor: cor.musgo, alignItems: 'center', justifyContent: 'center',
    ...sombra.botao,
  },
  leque: { position: 'absolute', bottom: tamanho.botaoMais + 14, left: 0, right: 0, paddingHorizontal: 12, alignItems: 'center', gap: 12 },
  linhaBlocos: { flexDirection: 'row', justifyContent: 'center', gap: 14, width: '100%', maxWidth: BLOCO.largura * 2 + 14 },
  bloco: {
    minHeight: BLOCO.altura, borderRadius: canto.bloco, padding: 16,
    alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  celulaBloco: { flex: 1 },
  textoBloco: { fontFamily: fonte.textoForte, fontSize: 18 },
  linhaPilulas: { flexDirection: 'row', gap: 10, width: '100%', maxWidth: BLOCO.largura * 2 + 14 },
  celulaPilula: { flex: 1 },
  pilula: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    minHeight: tamanho.toqueMinimo, paddingHorizontal: 10, borderRadius: canto.pilula, backgroundColor: cor.superficie,
  },
  textoPilula: { flexShrink: 1, fontFamily: fonte.textoSemi, fontSize: 15, color: cor.musgo },
});
