import { ReactNode, useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import { colors, fonts, radius, shadow } from '../constants/theme';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { Button } from './Button';
import { IconProps, IconUsers, IconWifiOff } from './icons';

/* Estados de uma lista: carregando (esqueleto), vazia e erro. */

/** Linhas cinza no formato da lista enquanto os dados chegam. Pulsam, a não ser que o sistema peça menos movimento. */
export function Esqueleto({ linhas = 6 }: { linhas?: number }) {
  const reduzir = useReduceMotion();
  const opacidade = useSharedValue(1);

  useEffect(() => {
    if (reduzir) {
      opacidade.set(1);
      return;
    }
    const passo = { duration: 700, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never };
    opacidade.set(withRepeat(withSequence(withTiming(0.45, passo), withTiming(1, passo)), -1));
    return () => cancelAnimation(opacidade);
  }, [reduzir, opacidade]);
  const estiloPulso = useAnimatedStyle(() => ({ opacity: opacidade.get() }));

  return (
    <View style={styles.esqueleto} accessible accessibilityLabel="Carregando" accessibilityLiveRegion="polite">
      {Array.from({ length: linhas }, (_, i) => (
        <Animated.View key={i} style={[styles.linhaEsqueleto, estiloPulso]}>
          <View style={styles.barras}>
            <View style={[styles.barra, { width: '40%' }]} />
          </View>
          <View style={styles.selos}>
            <View style={styles.selo} />
            <View style={[styles.selo, { width: 120 }]} />
          </View>
          <View style={styles.seta} />
        </Animated.View>
      ))}
    </View>
  );
}

interface EstadoProps {
  Icone: (p: IconProps) => ReactNode;
  tom: 'verde' | 'vermelho';
  titulo: string;
  texto: string;
  /** `icone`: ícone opcional no botão, ex.: "+" em "Cadastrar cliente" (canvas, tela 5). */
  acao?: { rotulo: string; onPress: () => void; icone?: (cor: string) => ReactNode };
}

function Estado({ Icone, tom, titulo, texto, acao }: EstadoProps) {
  const vermelho = tom === 'vermelho';
  return (
    <View style={styles.estado} accessibilityLiveRegion="polite">
      <View style={[styles.circuloEstado, { backgroundColor: vermelho ? colors.redTint : colors.tint }]}>
        <Icone size={44} color={vermelho ? colors.red : colors.action} strokeWidth={1.9} />
      </View>
      <Text style={styles.titulo} accessibilityRole="header">{titulo}</Text>
      <Text style={styles.texto}>{texto}</Text>
      {acao && (
        <View style={styles.acao}>
          <Button label={acao.rotulo} onPress={acao.onPress} icon={acao.icone} />
        </View>
      )}
    </View>
  );
}

/** Lista vazia. Sem `acao`, serve para busca ou filtro sem resultado. `Icone` padrão: pessoas. */
export function EstadoVazio({ Icone = IconUsers, ...props }: Omit<EstadoProps, 'Icone' | 'tom'> & { Icone?: EstadoProps['Icone'] }) {
  return <Estado Icone={Icone} tom="verde" {...props} />;
}

/**
 * Erro ao carregar. Falha de conexão ganha o texto do design;
 * outros erros mostram a mensagem que veio do servidor.
 */
export function EstadoErro({ mensagem, onRetry }: { mensagem: string; onRetry: () => void }) {
  const semConexao = /conex/i.test(mensagem);
  return (
    <Estado
      Icone={IconWifiOff}
      tom="vermelho"
      titulo={semConexao ? 'Sem conexão com o servidor' : 'Não foi possível carregar'}
      texto={semConexao ? 'Confira se o tablet está na mesma rede e tente de novo.' : mensagem}
      acao={{ rotulo: 'Tentar de novo', onPress: onRetry }}
    />
  );
}

const styles = StyleSheet.create({
  esqueleto: { gap: 12, paddingTop: 4 },
  // Mesmo formato da linha de lista do canvas (90 dp, cantos 18), para nada "pular" quando os dados chegam.
  linhaEsqueleto: {
    flexDirection: 'row', alignItems: 'center', gap: 24,
    minHeight: 90, borderRadius: radius.row, paddingLeft: 22, paddingRight: 30,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft,
  },
  barras: { flex: 1, maxWidth: 300 },
  barra: { height: 20, borderRadius: 10, backgroundColor: colors.skeleton },
  selos: { flex: 1, gap: 6 },
  selo: { width: 170, height: 30, borderRadius: 14, backgroundColor: colors.skeleton },
  seta: { width: 20, height: 34, borderRadius: 8, backgroundColor: colors.skeleton },

  // Cartão branco: o estado aparece sobre o fundo musgo e precisa de superfície própria para ser lido.
  estado: {
    alignItems: 'center', gap: 14, paddingVertical: 48, paddingHorizontal: 36,
    backgroundColor: colors.surface, borderRadius: radius.sheet, ...shadow.card,
  },
  circuloEstado: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  titulo: { fontFamily: fonts.heavy, fontSize: 24, color: colors.ink, textAlign: 'center' },
  texto: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 26, color: colors.muted, textAlign: 'center', maxWidth: 460 },
  acao: { marginTop: 8, minWidth: 260 },
});
