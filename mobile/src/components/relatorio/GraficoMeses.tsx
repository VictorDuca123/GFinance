import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import Animated, {
  Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { colors, fonts } from '../../constants/theme';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { formatCurrency } from '../../utils/format';
import { MesGrafico, valorCompacto } from '../../utils/relatorio';

const COR_ENTROU = colors.action;
const COR_SAIU = colors.redSoft;
const COR_LUCRO = colors.forest;

const ALTURA = 400;
const TOPO = 76; // espaço para o destaque do mês e os rótulos acima das barras
const BASE = 44; // espaço para os nomes dos meses

/**
 * Gráfico do canvas (tela 7): por mês, barra "Entrou" e barra "Saiu" lado a lado, e a linha do lucro.
 * Tocar num mês mostra o lucro exato dele. Cores nunca sozinhas: legenda com texto e rótulo em cada barra.
 */
export function GraficoMeses({ meses }: { meses: MesGrafico[] }) {
  const [largura, setLargura] = useState(0);
  const [selecionado, setSelecionado] = useState(meses.length - 1);
  const medir = (e: LayoutChangeEvent) => setLargura(Math.round(e.nativeEvent.layout.width));

  const maximo = Math.max(1, ...meses.flatMap((m) => [m.entradas, m.saidas, m.lucro]));
  const minimo = Math.min(0, ...meses.map((m) => m.lucro)); // prejuízo desenha abaixo da linha do zero
  const util = ALTURA - TOPO - BASE;
  const y = (v: number) => TOPO + ((maximo - v) / (maximo - minimo)) * util;
  const zero = y(0);

  const coluna = largura / Math.max(meses.length, 1);
  const barra = Math.min(40, coluna * 0.24);
  const centro = (i: number) => coluna * i + coluna / 2;
  const pontosLucro = meses.map((m, i) => `${centro(i)},${y(m.lucro)}`).join(' ');

  // Tocar num mês: o balão do lucro aparece com um pequeno "pop" (220 ms, passa um pouco de 1 e assenta).
  // Com "Remover animações": só fade de 150 ms. No primeiro desenho não anima.
  const reduzir = useReduceMotion();
  const pop = useSharedValue(1);
  const primeiro = useRef(true);
  useEffect(() => {
    if (primeiro.current) {
      primeiro.current = false;
      return;
    }
    pop.set(0);
    pop.set(withTiming(1, {
      duration: reduzir ? 150 : 220,
      easing: reduzir ? Easing.linear : Easing.out(Easing.back(2.2)),
      reduceMotion: ReduceMotion.Never,
    }));
  }, [selecionado, reduzir, pop]);
  const estiloPop = useAnimatedStyle(() => ({
    opacity: Math.min(1, 0.35 + pop.get() * 0.65),
    transform: [{ scale: reduzir ? 1 : 0.86 + pop.get() * 0.14 }],
  }));

  const atual = meses[selecionado];
  const prejuizo = atual && atual.lucro < 0;

  return (
    <View style={styles.bloco}>
      <View style={styles.legenda} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <ItemLegenda cor={COR_ENTROU} texto="Entrou" />
        <ItemLegenda cor={COR_SAIU} texto="Saiu" />
        <ItemLegenda cor={COR_LUCRO} texto="Lucro" linha />
      </View>

      <View style={styles.area} onLayout={medir}>
        {largura > 0 && (
          <Svg width={largura} height={ALTURA} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Line x1={0} x2={largura} y1={zero} y2={zero} stroke={colors.border} strokeWidth={1.5} />
            {meses.map((m, i) => {
              const xE = centro(i) - barra - 4;
              const xS = centro(i) + 4;
              const ativo = i === selecionado;
              return (
                <G key={m.chave}>
                  {ativo && (
                    <Rect x={coluna * i + 6} y={TOPO - 12} width={coluna - 12} height={util + 24} rx={16} fill={colors.tintSoft} />
                  )}
                  <Rect x={xE} y={y(m.entradas)} width={barra} height={Math.max(zero - y(m.entradas), 0)} rx={8} fill={COR_ENTROU} />
                  <Rect x={xS} y={y(m.saidas)} width={barra} height={Math.max(zero - y(m.saidas), 0)} rx={8} fill={COR_SAIU} />
                  <SvgText x={xE + barra / 2} y={y(m.entradas) - 8} fontSize={16} fontFamily={fonts.bold} fill={COR_ENTROU} textAnchor="middle">
                    {valorCompacto(m.entradas)}
                  </SvgText>
                  <SvgText x={xS + barra / 2} y={y(m.saidas) - 8} fontSize={16} fontFamily={fonts.bold} fill={colors.error} textAnchor="middle">
                    {valorCompacto(m.saidas)}
                  </SvgText>
                  <SvgText x={centro(i)} y={ALTURA - 14} fontSize={17} fontFamily={ativo ? fonts.heavy : fonts.semibold} fill={ativo ? colors.ink : colors.muted} textAnchor="middle">
                    {m.curto}
                  </SvgText>
                </G>
              );
            })}
            <Polyline points={pontosLucro} fill="none" stroke={COR_LUCRO} strokeWidth={2.6} strokeLinejoin="round" />
            {meses.map((m, i) => (
              <Circle key={m.chave} cx={centro(i)} cy={y(m.lucro)} r={i === selecionado ? 8 : 6} fill={COR_LUCRO} stroke={colors.surface} strokeWidth={3} />
            ))}
          </Svg>
        )}

        {/* Destaque do mês escolhido, no alto da coluna (canvas: pílula em degradê). */}
        {largura > 0 && atual && (
          <Animated.View
            style={[styles.destaque, { left: Math.min(Math.max(centro(selecionado) - 120, 0), Math.max(largura - 240, 0)) }, estiloPop]}
            pointerEvents="none"
          >
            <LinearGradient colors={[colors.forest, colors.action]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            <Text style={styles.destaqueRotulo}>{prejuizo ? 'Prejuízo' : 'Lucro'} de {atual.nome}</Text>
            <Text style={styles.destaqueValor}>{formatCurrency(Math.abs(atual.lucro))}</Text>
          </Animated.View>
        )}

        {/* Uma área de toque por mês, por cima do desenho. */}
        <View style={StyleSheet.absoluteFill} accessibilityRole="radiogroup" accessibilityLabel="Meses do gráfico">
          <View style={styles.colunas}>
            {meses.map((m, i) => (
              <Pressable
                key={m.chave}
                style={styles.colunaToque}
                onPress={() => setSelecionado(i)}
                accessibilityRole="radio"
                accessibilityState={{ selected: i === selecionado, checked: i === selecionado }}
                accessibilityLabel={`${m.nome}: entrou ${formatCurrency(m.entradas)}, saiu ${formatCurrency(m.saidas)}, ${m.lucro < 0 ? 'prejuízo' : 'lucro'} de ${formatCurrency(Math.abs(m.lucro))}`}
              />
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

function ItemLegenda({ cor, texto, linha }: { cor: string; texto: string; linha?: boolean }) {
  return (
    <View style={styles.itemLegenda}>
      <View style={linha ? [styles.marcaLinha, { backgroundColor: cor }] : [styles.marca, { backgroundColor: cor }]} />
      <Text style={styles.textoLegenda}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bloco: { gap: 8 },
  legenda: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 18 },
  itemLegenda: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  marca: { width: 14, height: 14, borderRadius: 4 },
  marcaLinha: { width: 18, height: 4, borderRadius: 2 },
  textoLegenda: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted },
  area: { height: ALTURA },
  destaque: {
    position: 'absolute',
    top: 0,
    width: 240,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    overflow: 'hidden',
  },
  destaqueRotulo: { fontFamily: fonts.semibold, fontSize: 16, color: colors.onDark },
  destaqueValor: { fontFamily: fonts.heavy, fontSize: 18, color: colors.onDark, fontVariant: ['tabular-nums'] },
  colunas: { flex: 1, flexDirection: 'row' },
  colunaToque: { flex: 1 },
});
