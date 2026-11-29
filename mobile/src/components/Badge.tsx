import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius } from '../constants/theme';
import { formatCurrency } from '../utils/format';
import { IconCheck, IconClock } from './icons';

type Props =
  /** Selos do canvas: valor em destaque + palavra que diz o que ele é (nunca só a cor). */
  | { tipo: 'recebido'; valor: number }
  | { tipo: 'pendente'; valor: number }
  | { tipo: 'neutro'; texto: string }
  /** Formatos anteriores, ainda usados por algumas telas. */
  | { tipo: 'pending'; valor: number }
  | { tipo: 'ok' };

export function Badge(props: Props) {
  if (props.tipo === 'recebido' || props.tipo === 'pendente') {
    const recebido = props.tipo === 'recebido';
    const valor = formatCurrency(props.valor);
    return (
      <View
        style={[styles.pilula, recebido ? styles.recebido : styles.pendente]}
        accessible
        accessibilityLabel={`${valor} ${props.tipo}`}
      >
        <Text style={[styles.valor, { color: recebido ? colors.action : colors.ink }]}>{valor}</Text>
        <Text style={[styles.sufixo, { color: recebido ? colors.action : colors.ink }]}>{props.tipo}</Text>
      </View>
    );
  }

  if (props.tipo === 'neutro') {
    return (
      <View style={[styles.pilula, styles.neutro]}>
        <Text style={styles.textoNeutro}>{props.texto}</Text>
      </View>
    );
  }

  const pendente = props.tipo === 'pending';
  const texto = pendente ? formatCurrency(props.valor) : 'Em dia';
  return (
    <View
      style={[styles.selo, pendente ? styles.pendente : styles.recebido]}
      accessible
      accessibilityLabel={pendente ? `Valor pendente: ${texto}` : 'Em dia, sem valor pendente'}
    >
      {pendente ? <IconClock size={20} color={colors.ink} /> : <IconCheck size={20} color={colors.action} strokeWidth={2.6} />}
      <Text style={[styles.textoSelo, { color: pendente ? colors.ink : colors.action }]}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pilula: {
    flexDirection: 'row',
    alignItems: 'baseline',
    alignSelf: 'flex-start',
    gap: 8,
    paddingVertical: 3,
    paddingHorizontal: 14,
    borderRadius: radius.chip,
  },
  recebido: { backgroundColor: colors.tint },
  pendente: { backgroundColor: colors.pendingBg },
  neutro: { backgroundColor: colors.neutralChip, paddingVertical: 5 },
  valor: { fontFamily: fonts.heavy, fontSize: 20, fontVariant: ['tabular-nums'] },
  sufixo: { fontFamily: fonts.semibold, fontSize: 16 },
  textoNeutro: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted },

  selo: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36, paddingHorizontal: 14, borderRadius: radius.chip },
  textoSelo: { fontFamily: fonts.bold, fontSize: 18, fontVariant: ['tabular-nums'] },
});
