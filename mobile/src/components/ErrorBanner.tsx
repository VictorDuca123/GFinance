import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../constants/theme';
import { IconWarning } from './icons';

/** Faixa de erro (canvas): fundo vermelho-claro, triângulo e texto forte. Nunca só a cor. */
export function ErrorBanner({ message }: { message: string }) {
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.box}>
      <IconWarning size={22} color={colors.error} strokeWidth={2.2} />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.redTintSoft,
    borderColor: colors.redBorder,
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  text: { flex: 1, fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, color: colors.error },
});
