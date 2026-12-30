import { ReactNode, useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, FadeIn, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { canto, cor, espacamentoTitulo, fonte } from '../theme/opcaoC';
import { BotaoPrincipal } from './PecasOpcaoC';
import { IconProps, IconUsers, IconWifiOff } from './icons';

/* Estados de uma lista: carregando (esqueleto), vazia e erro. */

/** Blocos cinza no formato dos cartões. Pulsam devagar; com "Reduzir movimento" ficam parados. */
export function Esqueleto({ linhas = 5, altura = 72 }: { linhas?: number; altura?: number }) {
  const reduzir = useReduceMotion();
  const opacidade = useSharedValue(1);

  useEffect(() => {
    if (reduzir) {
      opacidade.set(1);
      return;
    }
    const passo = { duration: 900, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never };
    opacidade.set(withRepeat(withSequence(withTiming(0.5, passo), withTiming(1, passo)), -1));
    return () => cancelAnimation(opacidade);
  }, [reduzir, opacidade]);
  const estiloPulso = useAnimatedStyle(() => ({ opacity: opacidade.get() }));

  return (
    <View style={styles.esqueleto} accessible accessibilityLabel="Carregando" accessibilityLiveRegion="polite">
      {Array.from({ length: linhas }, (_, i) => (
        <Animated.View key={i} style={[styles.blocoEsqueleto, { height: altura }, estiloPulso]} />
      ))}
    </View>
  );
}

interface EstadoProps {
  Icone: (p: IconProps) => ReactNode;
  tom: 'verde' | 'vermelho';
  titulo: string;
  texto: string;
  acao?: { rotulo: string; onPress: () => void; icone?: (cor: string) => ReactNode };
  /** Botão branco abaixo do principal (ex.: "Limpar busca"). */
  acaoSecundaria?: { rotulo: string; onPress: () => void };
}

function Estado({ Icone, tom, titulo, texto, acao, acaoSecundaria }: EstadoProps) {
  const vermelho = tom === 'vermelho';
  const reduzir = useReduceMotion();
  return (
    // Entra depois que os cartões da lista terminam de sair, para os dois não se misturarem.
    <Animated.View entering={reduzir ? undefined : FadeIn.delay(140).duration(260)} style={styles.estado} accessibilityLiveRegion="polite">
      <View style={[styles.quadroIcone, { backgroundColor: vermelho ? cor.saiuFundo : cor.entrouFundo }]}>
        <Icone size={44} color={vermelho ? cor.saiuTexto : cor.musgo} strokeWidth={1.9} />
      </View>
      <Text style={styles.titulo} accessibilityRole="header">{titulo}</Text>
      <Text style={styles.texto}>{texto}</Text>
      {acao && (
        <View style={styles.acao}>
          <BotaoPrincipal rotulo={acao.rotulo} onPress={acao.onPress} icone={acao.icone} />
          {acaoSecundaria && <BotaoPrincipal rotulo={acaoSecundaria.rotulo} onPress={acaoSecundaria.onPress} secundario />}
        </View>
      )}
    </Animated.View>
  );
}

/** Lista vazia. Sem `acao`, serve para busca ou filtro sem resultado. `Icone` padrão: pessoas. */
export function EstadoVazio({ Icone = IconUsers, ...props }: Omit<EstadoProps, 'Icone' | 'tom'> & { Icone?: EstadoProps['Icone'] }) {
  return <Estado Icone={Icone} tom="verde" {...props} />;
}

/** Erro ao carregar: sem termos técnicos e sem dizer que salvou o que não salvou. */
export function EstadoErro({ mensagem, onRetry }: { mensagem: string; onRetry: () => void }) {
  const semConexao = /conex/i.test(mensagem);
  return (
    <Estado
      Icone={IconWifiOff}
      tom="vermelho"
      titulo={semConexao ? 'Sem conexão' : 'Não foi possível carregar'}
      texto={semConexao ? 'Confira a internet do aparelho e tente de novo. Nada foi perdido.' : mensagem}
      acao={{ rotulo: 'Tentar de novo', onPress: onRetry }}
    />
  );
}

/** A atualização falhou, mas há dados de antes na tela: avisa em vez de deixar parecer que está tudo em dia. */
export function AvisoDesatualizado() {
  return (
    <View style={styles.desatualizado} accessible accessibilityRole="alert">
      <IconWifiOff size={18} color={cor.receberTexto} strokeWidth={2.2} />
      <Text style={styles.textoDesatualizado}>Não foi possível atualizar. Estes são os últimos dados carregados.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  desatualizado: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 16,
    borderRadius: canto.tecla, backgroundColor: cor.receberFundo,
  },
  textoDesatualizado: { flex: 1, fontFamily: fonte.textoMedio, fontSize: 14, lineHeight: 19, color: cor.receberTexto },

  esqueleto: { gap: 12, paddingTop: 4 },
  blocoEsqueleto: { borderRadius: canto.cartao, backgroundColor: cor.esqueleto },

  estado: { alignItems: 'center', gap: 10, paddingVertical: 40, paddingHorizontal: 8 },
  quadroIcone: { width: 104, height: 104, borderRadius: canto.bloco, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  titulo: {
    fontFamily: fonte.tituloForte, fontSize: 28, letterSpacing: espacamentoTitulo(28), color: cor.musgo, textAlign: 'center',
  },
  texto: { fontFamily: fonte.texto, fontSize: 17, lineHeight: 24, color: cor.textoSecundario, textAlign: 'center', maxWidth: 340 },
  acao: { gap: 12, marginTop: 22, alignSelf: 'stretch', maxWidth: 480, width: '100%', marginHorizontal: 'auto' },
});
