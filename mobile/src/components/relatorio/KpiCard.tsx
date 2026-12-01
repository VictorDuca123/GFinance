import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { colors, fonts, shadow } from '../../constants/theme';
import { useReduceMotion } from '../../hooks/useReduceMotion';

export type TomKpi = 'entradas' | 'saidas' | 'receber' | 'lucro' | 'prejuizo';

interface Props {
  tom: TomKpi;
  rotulo: string;
  valor: string;
  /** Linha de baixo: "30% a mais que em outubro", "De 2 clientes", "Entradas menos saídas". */
  rodape: string;
  /** Seta ao lado do rodapé, quando ele é uma comparação. */
  seta?: 'sobe' | 'desce';
}

// Fundo / borda / cor do rodapé por tom (canvas, tela 7).
const TONS: Record<Exclude<TomKpi, 'lucro'>, { fundo: string; borda: string; rodape: string }> = {
  entradas: { fundo: colors.tint, borda: colors.pressedBorder, rodape: colors.action },
  saidas: { fundo: colors.redTint, borda: colors.redBorder, rodape: colors.red },
  receber: { fundo: colors.pendingSoft, borda: colors.pendingBorder, rodape: colors.muted },
  prejuizo: { fundo: colors.redTint, borda: colors.redBorder, rodape: colors.red },
};

/** Cartão de total do relatório: rótulo em caixa alta, valor grande e uma linha de contexto. */
export function KpiCard({ tom, rotulo, valor, rodape, seta }: Props) {
  const escuro = tom === 'lucro';
  const t = escuro ? null : TONS[tom];
  const corRodape = escuro ? colors.onDark : t!.rodape;

  // Troca de período: valor e rodapé entram com fade + 6 dp de baixo para cima (300 ms).
  // Com "Remover animações": só fade de 150 ms. No primeiro desenho não anima.
  const reduzir = useReduceMotion();
  const entrada = useSharedValue(1);
  const primeiro = useRef(true);
  useEffect(() => {
    if (primeiro.current) {
      primeiro.current = false;
      return;
    }
    entrada.set(0);
    entrada.set(withTiming(1, {
      duration: reduzir ? 150 : 300, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never,
    }));
  }, [valor, rodape, reduzir, entrada]);
  const estiloTroca = useAnimatedStyle(() => ({
    opacity: entrada.get(),
    transform: [{ translateY: reduzir ? 0 : (1 - entrada.get()) * 6 }],
  }));

  return (
    <View
      style={[styles.cartao, escuro ? styles.cartaoLucro : { backgroundColor: t!.fundo, borderColor: t!.borda }]}
      accessible
      accessibilityLabel={`${rotulo}: ${valor}. ${rodape}`}
    >
      {escuro && (
        <LinearGradient
          colors={[colors.forest, colors.action, colors.moss]}
          locations={[0, 0.55, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      )}
      <Text style={[styles.rotulo, escuro && styles.rotuloClaro]}>{rotulo.toLocaleUpperCase('pt-BR')}</Text>
      <Animated.View style={[styles.troca, estiloTroca]}>
      <Text style={[styles.valor, escuro && styles.valorClaro]} numberOfLines={1} adjustsFontSizeToFit>{valor}</Text>
      <View style={styles.linhaRodape}>
        {seta && (
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={corRodape} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round">
            <Path d={seta === 'sobe' ? 'M12 19V5M6 11l6-6 6 6' : 'M12 5v14M6 13l6 6 6-6'} />
          </Svg>
        )}
        <Text style={[styles.rodape, { color: corRodape }]} numberOfLines={2}>{rodape}</Text>
      </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  cartao: {
    flexGrow: 1,
    flexBasis: 240,
    minHeight: 130,
    paddingVertical: 14,
    paddingHorizontal: 20,
    gap: 8,
    justifyContent: 'space-between',
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    ...shadow.card,
  },
  cartaoLucro: {
    borderWidth: 0,
    shadowColor: colors.action, shadowOpacity: 0.3, shadowRadius: 30, shadowOffset: { width: 0, height: 14 }, elevation: 6,
  },
  rotulo: { fontFamily: fonts.bold, fontSize: 16, letterSpacing: 1, color: colors.muted },
  rotuloClaro: { color: 'rgba(255,255,255,0.92)' },
  valor: { fontFamily: fonts.heavy, fontSize: 30, color: colors.ink, fontVariant: ['tabular-nums'] },
  valorClaro: { color: colors.onDark },
  troca: { gap: 8 },
  linhaRodape: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rodape: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 16 },
});
