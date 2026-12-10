import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSpring,
} from 'react-native-reanimated';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { cascata, mola } from '../../theme/motion';
import { cor, fonte } from '../../theme/opcaoC';
import { formatCurrency } from '../../utils/format';
import { MesGrafico } from '../../utils/relatorio';

const ALTURA = 150;
const COR_SAIU = '#E89A8C';

/**
 * Últimos 6 meses: barra "Entrou" (musgo) e "Saiu" (rosado) lado a lado. As barras crescem de baixo para cima ao abrir.
 * Tocar num mês chama `onMes`; com um mês escolhido, os outros ficam apagados.
 */
export function GraficoSeisMeses({ meses, selecionado, onMes }: {
  meses: MesGrafico[]; selecionado: string | null; onMes: (m: MesGrafico) => void;
}) {
  const maximo = Math.max(1, ...meses.flatMap((m) => [m.entradas, m.saidas]));
  return (
    <View style={styles.area} accessibilityRole="radiogroup" accessibilityLabel="Meses do gráfico">
      {meses.map((m, i) => (
        <Coluna
          key={m.chave}
          mes={m}
          indice={i}
          maximo={maximo}
          apagado={!!selecionado && selecionado !== m.chave}
          ativo={selecionado === m.chave}
          onPress={() => onMes(m)}
        />
      ))}
    </View>
  );
}

function Coluna({ mes, indice, maximo, apagado, ativo, onPress }: {
  mes: MesGrafico; indice: number; maximo: number; apagado: boolean; ativo: boolean; onPress: () => void;
}) {
  const reduzir = useReduceMotion();
  const cresce = useSharedValue(reduzir ? 1 : 0);
  useEffect(() => {
    if (reduzir) {
      cresce.set(1);
      return;
    }
    cresce.set(withDelay(indice * cascata, withSpring(1, { ...mola, reduceMotion: ReduceMotion.Never })));
  }, [reduzir, indice, cresce]);
  const estiloBarra = useAnimatedStyle(() => ({ transform: [{ scaleY: cresce.get() }] }));

  const altura = (v: number) => Math.max(v > 0 ? 8 : 0, (v / maximo) * ALTURA);
  return (
    <Pressable
      style={[styles.coluna, apagado && styles.apagado]}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: ativo, checked: ativo }}
      accessibilityLabel={`${mes.nome}: entrou ${formatCurrency(mes.entradas)}, saiu ${formatCurrency(mes.saidas)}`}
      accessibilityHint="Mostra o lucro do mês"
    >
      <View style={styles.barras}>
        <Animated.View style={[styles.barra, { height: altura(mes.entradas), backgroundColor: cor.destaque }, estiloBarra]} />
        <Animated.View style={[styles.barra, styles.barraFina, { height: altura(mes.saidas), backgroundColor: COR_SAIU }, estiloBarra]} />
      </View>
      <Text style={[styles.mes, ativo && styles.mesAtivo]}>{mes.curto.toLowerCase()}</Text>
    </Pressable>
  );
}

export const CORES_GRAFICO = { entrou: cor.destaque, saiu: COR_SAIU };

const styles = StyleSheet.create({
  area: { flexDirection: 'row', alignItems: 'flex-end', height: ALTURA + 36 },
  coluna: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 10, minHeight: 44 },
  apagado: { opacity: 0.35 },
  barras: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: ALTURA },
  barra: { width: 16, borderRadius: 8, transformOrigin: 'bottom' },
  barraFina: { width: 14 },
  mes: { fontFamily: fonte.textoMedio, fontSize: 15, color: cor.textoSecundario },
  mesAtivo: { fontFamily: fonte.textoForte, color: cor.musgo },
});
