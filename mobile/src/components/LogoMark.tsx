import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { APP_NAME } from '../constants/config';
import { colors, fonts } from '../constants/theme';
import { cor } from '../theme/opcaoC';

/**
 * Símbolo oficial (carteira em forma de "G") com os verdes do novo visual:
 * degradê musgo -> destaque, fecho verde-claro (o mesmo das entradas) com o botão musgo.
 */
export function SimboloCarteira({ tamanho = 44 }: { tamanho?: number }) {
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 48 48" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id="gfMarca" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={cor.musgo} />
          <Stop offset="0.6" stopColor={cor.destaque} />
          <Stop offset="1" stopColor="#3E7442" />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={48} height={48} rx={13} fill="url(#gfMarca)" />
      <Path
        d="M37 16.5V15.5A4.5 4.5 0 0 0 32.5 11H15.5A5.5 5.5 0 0 0 10 16.5V31.5A5.5 5.5 0 0 0 15.5 37H32.5A5.5 5.5 0 0 0 38 31.5V29"
        fill="none" stroke={cor.sobreEscuro} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round"
      />
      <Rect x={23} y={20} width={17} height={9} rx={4.5} fill={cor.entrouFundo} />
      <Circle cx={28} cy={24.5} r={1.9} fill={cor.musgo} />
    </Svg>
  );
}

/** Símbolo + nome "GFinance" em Philosopher. `escuro`: nome escuro, para fundo claro. */
export function LogoMark({ escuro = false }: { escuro?: boolean }) {
  return (
    <View style={styles.linha} accessible accessibilityRole="header" accessibilityLabel={APP_NAME}>
      <SimboloCarteira />
      <Text style={[styles.nome, escuro && styles.nomeEscuro]}>{APP_NAME}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nome: { fontFamily: fonts.logo, fontSize: 28, color: colors.onDark },
  nomeEscuro: { color: colors.ink },
});
