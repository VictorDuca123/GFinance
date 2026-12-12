import { useEffect, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSpring,
} from 'react-native-reanimated';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { cascata, mola } from '../../theme/motion';
import { canto, cor, fonte } from '../../theme/opcaoC';
import { formatCurrency } from '../../utils/format';
import { MesGrafico, valorCompacto } from '../../utils/relatorio';
import { vibrar } from '../../utils/vibrar';

export type ModoGrafico = 'lucro' | 'entrouSaiu';

const ALTURA = 170;
const TOPO = 34;
const LARGURA_EIXO = 52;
const COR_SAIU = '#E89A8C';
const COR_LUCRO_CLARO = '#CFE3C4';

export const CORES_GRAFICO = { entrou: cor.destaque, saiu: COR_SAIU };

function passoBonito(bruto: number): number {
  if (bruto <= 0) return 1;
  const ordem = 10 ** Math.floor(Math.log10(bruto));
  const n = bruto / ordem;
  const fator = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return fator * ordem;
}

/**
 * Últimos 6 meses. "Lucro": uma barra por mês (o mês escolhido em musgo, com o valor num balão) e a linha da média.
 * "Entrou × Saiu": as duas barras lado a lado. Tocar ou arrastar escolhe o mês. As barras crescem ao abrir.
 */
export function GraficoSeisMeses({ meses, modo, selecionado, onSelecionar }: {
  meses: MesGrafico[]; modo: ModoGrafico; selecionado: number; onSelecionar: (i: number) => void;
}) {
  const [largura, setLargura] = useState(0);
  const medir = (e: LayoutChangeEvent) => setLargura(Math.round(e.nativeEvent.layout.width));

  const valores = modo === 'lucro' ? meses.map((m) => m.lucro) : meses.flatMap((m) => [m.entradas, m.saidas]);
  const maximoBruto = Math.max(1, ...valores);
  const minimoBruto = Math.min(0, ...valores);
  const passo = passoBonito((maximoBruto - minimoBruto) / 3);
  const topo = Math.ceil(maximoBruto / passo) * passo;
  const base = Math.floor(minimoBruto / passo) * passo;
  const util = ALTURA - TOPO;
  const y = (v: number) => TOPO + ((topo - v) / (topo - base || 1)) * util;
  const zero = y(0);
  const marcas: number[] = [];
  for (let v = base; v <= topo + passo / 2; v += passo) marcas.push(v);

  const media = meses.reduce((s, m) => s + m.lucro, 0) / Math.max(meses.length, 1);
  const larguraBarras = Math.max(largura - LARGURA_EIXO, 0);
  const coluna = larguraBarras / Math.max(meses.length, 1);

  const escolherPorX = (x: number) => {
    if (!coluna) return;
    const i = Math.min(meses.length - 1, Math.max(0, Math.floor(x / coluna)));
    if (i !== selecionado) {
      vibrar.selecao();
      onSelecionar(i);
    }
  };

  const atual = meses[selecionado];
  const valorBalao = atual ? (modo === 'lucro' ? atual.lucro : atual.entradas) : 0;

  return (
    <View onLayout={medir} style={styles.area}>
      {largura > 0 && (
        <>
          {marcas.map((v) => (
            <View key={v} style={[styles.linhaGrade, { top: y(v), right: 0, left: 0 }]} pointerEvents="none">
              <View style={[styles.traco, v === 0 && styles.tracoZero]} />
              <Text style={styles.rotuloEixo} numberOfLines={1}>{v === 0 ? '0' : valorCompacto(v)}</Text>
            </View>
          ))}

          {modo === 'lucro' && media !== 0 && (
            <View style={[styles.media, { top: y(media), width: larguraBarras }]} pointerEvents="none">
              <View style={styles.tracejado}>
                {Array.from({ length: Math.floor(larguraBarras / 9) }, (_, i) => <View key={i} style={styles.tracinho} />)}
              </View>
              <Text style={styles.textoMedia}>média {valorCompacto(media)}</Text>
            </View>
          )}

          <View
            style={[styles.barras, { width: larguraBarras }]}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderTerminationRequest={() => true}
            onResponderGrant={(e) => escolherPorX(e.nativeEvent.locationX)}
            onResponderMove={(e) => escolherPorX(e.nativeEvent.locationX)}
            accessibilityRole="adjustable"
            accessibilityLabel={atual ? `${atual.nome}: ${modo === 'lucro' ? `${atual.lucro < 0 ? 'prejuízo' : 'lucro'} de ${formatCurrency(Math.abs(atual.lucro))}` : `entrou ${formatCurrency(atual.entradas)}, saiu ${formatCurrency(atual.saidas)}`}` : 'Gráfico'}
            accessibilityHint="Deslize para cima ou para baixo para trocar o mês"
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) => {
              if (e.nativeEvent.actionName === 'increment') onSelecionar(Math.min(meses.length - 1, selecionado + 1));
              if (e.nativeEvent.actionName === 'decrement') onSelecionar(Math.max(0, selecionado - 1));
            }}
          >
            {meses.map((m, i) => (
              <Coluna
                key={m.chave}
                mes={m}
                indice={i}
                modo={modo}
                ativo={i === selecionado}
                y={y}
                zero={zero}
                largura={coluna}
              />
            ))}
          </View>

          {atual && (
            <View
              style={[styles.balao, { left: Math.min(Math.max(coluna * selecionado + coluna / 2 - 46, 0), Math.max(larguraBarras - 92, 0)), top: Math.max(0, y(Math.max(valorBalao, 0)) - 32) }]}
              pointerEvents="none"
            >
              <Text style={styles.textoBalao} numberOfLines={1}>{`${valorBalao < 0 ? '−' : ''}R$ ${valorCompacto(Math.abs(valorBalao))}`}</Text>
            </View>
          )}

          <View style={[styles.meses, { width: larguraBarras }]}>
            {meses.map((m, i) => (
              <Pressable key={m.chave} style={styles.mes} onPress={() => onSelecionar(i)} accessibilityRole="button" accessibilityLabel={m.nome}>
                <Text style={[styles.textoMes, i === selecionado && styles.textoMesAtivo]}>{m.curto.toLowerCase()}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

function Coluna({ mes, indice, modo, ativo, y, zero, largura }: {
  mes: MesGrafico; indice: number; modo: ModoGrafico; ativo: boolean;
  y: (v: number) => number; zero: number; largura: number;
}) {
  const reduzir = useReduceMotion();
  const cresce = useSharedValue(reduzir ? 1 : 0);
  useEffect(() => {
    if (reduzir) {
      cresce.set(1);
      return;
    }
    cresce.set(0);
    cresce.set(withDelay(indice * cascata, withSpring(1, { ...mola, reduceMotion: ReduceMotion.Never })));
  }, [reduzir, indice, modo, cresce]);
  const estilo = useAnimatedStyle(() => ({ transform: [{ scaleY: cresce.get() }] }));

  const barra = (v: number, cor: string, larg: number) => {
    const negativo = v < 0;
    const alto = Math.max(Math.abs(zero - y(v)), v !== 0 ? 6 : 0);
    return (
      <Animated.View
        style={[
          styles.barra,
          { width: larg, height: alto, backgroundColor: cor, top: negativo ? zero : zero - alto, transformOrigin: negativo ? 'top' : 'bottom' },
          estilo,
        ]}
      />
    );
  };

  const larg = Math.min(34, largura * 0.5);
  return (
    <View style={[styles.coluna, { width: largura }]} pointerEvents="none">
      {modo === 'lucro' ? (
        <View style={[styles.par, { width: larg }]}>
          {barra(mes.lucro, mes.lucro < 0 ? COR_SAIU : ativo ? cor.musgo : COR_LUCRO_CLARO, larg)}
        </View>
      ) : (
        <View style={[styles.par, { width: Math.min(40, largura * 0.7) }]}>
          <View style={styles.metade}>{barra(mes.entradas, ativo ? cor.musgo : cor.destaque, Math.min(16, largura * 0.3))}</View>
          <View style={styles.metade}>{barra(mes.saidas, COR_SAIU, Math.min(16, largura * 0.3))}</View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  area: { height: ALTURA + 34 },
  linhaGrade: { position: 'absolute', flexDirection: 'row', alignItems: 'center', height: 0 },
  traco: { flex: 1, height: 1, backgroundColor: cor.divisoria, marginRight: 8 },
  tracoZero: { backgroundColor: '#CDD2C8' },
  rotuloEixo: { width: LARGURA_EIXO - 8, fontFamily: fonte.textoMedio, fontSize: 12, color: cor.textoSecundario, textAlign: 'right', marginTop: -1 },
  media: { position: 'absolute', left: 0, height: 0, justifyContent: 'center' },
  tracejado: { flexDirection: 'row', gap: 4, overflow: 'hidden' },
  tracinho: { width: 5, height: 1.5, backgroundColor: cor.musgo, opacity: 0.6 },
  textoMedia: {
    position: 'absolute', left: 0, top: -9, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6,
    backgroundColor: cor.superficie, fontFamily: fonte.textoSemi, fontSize: 12, color: cor.musgo,
  },
  barras: { position: 'absolute', left: 0, top: 0, height: ALTURA, flexDirection: 'row' },
  coluna: { height: ALTURA, alignItems: 'center' },
  par: { height: ALTURA, flexDirection: 'row', justifyContent: 'center', gap: 4 },
  metade: { flex: 1, height: ALTURA, alignItems: 'center' },
  barra: { position: 'absolute', borderRadius: 8 },
  balao: {
    position: 'absolute', width: 92, minHeight: 26, borderRadius: canto.pilula, backgroundColor: cor.musgo,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8,
  },
  textoBalao: { fontFamily: fonte.textoForte, fontSize: 13, color: cor.sobreEscuro, fontVariant: ['tabular-nums'] },
  meses: { position: 'absolute', left: 0, top: ALTURA, height: 34, flexDirection: 'row' },
  mes: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 34 },
  textoMes: { fontFamily: fonte.textoMedio, fontSize: 14, color: cor.textoSecundario },
  textoMesAtivo: { fontFamily: fonte.textoForte, color: cor.musgo },
});
