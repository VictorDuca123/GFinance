import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { APP_NAME } from '../constants/config';
import { colors, fonts } from '../constants/theme';

/** Marca do canvas (carteira em degradê) + nome "GFinance" em Philosopher. `grande`: versão do login. */
export function LogoMark({ grande = false }: { grande?: boolean }) {
  const lado = grande ? 64 : 44;
  return (
    <View style={[styles.linha, grande && styles.linhaGrande]} accessible accessibilityRole="header" accessibilityLabel={APP_NAME}>
      <Svg width={lado} height={lado} viewBox="0 0 48 48" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Defs>
          <LinearGradient id="gfMarca" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.forest} />
            <Stop offset="0.55" stopColor={colors.action} />
            <Stop offset="1" stopColor={colors.mossLight} />
          </LinearGradient>
        </Defs>
        <Rect x={0.75} y={0.75} width={46.5} height={46.5} rx={12.5} fill="url(#gfMarca)" stroke="rgba(255,255,255,0.4)" strokeWidth={1.5} />
        <Path
          d="M37 16.5V15.5A4.5 4.5 0 0 0 32.5 11H15.5A5.5 5.5 0 0 0 10 16.5V31.5A5.5 5.5 0 0 0 15.5 37H32.5A5.5 5.5 0 0 0 38 31.5V29"
          fill="none" stroke={colors.onDark} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round"
        />
        <Rect x={23} y={20} width={17} height={9} rx={4.5} fill="#C5D9BC" />
        <Circle cx={28} cy={24.5} r={1.9} fill={colors.action} />
      </Svg>
      <Text style={[styles.nome, grande && styles.nomeGrande]}>{APP_NAME}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nome: { fontFamily: fonts.logo, fontSize: 28, color: colors.onDark },
  linhaGrande: { gap: 16 },
  nomeGrande: { fontSize: 42 },
});
