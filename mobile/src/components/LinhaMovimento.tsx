import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../constants/theme';
import { formatCurrency, formatDate } from '../utils/format';

interface Props {
  tipo: 'entrada' | 'saida';
  /** Cliente da entrada ou descrição da saída. Opcional quando a lista já é de um cliente só. */
  titulo?: string;
  valor: number;
  data: string; // ISO
  detalhe?: string;
}

/**
 * Linha de entrada ou saída (só leitura) dentro de um cartão branco: valor em destaque com a palavra
 * "recebido" ou "pago" (nunca só a cor), data e observação.
 */
export function LinhaMovimento({ tipo, titulo, valor, data, detalhe }: Props) {
  const entrada = tipo === 'entrada';
  const valorTexto = formatCurrency(valor);
  const palavra = entrada ? 'recebido' : 'pago';
  return (
    <View
      style={styles.linha}
      accessible
      accessibilityLabel={`${titulo ? `${titulo}. ` : ''}${valorTexto} ${palavra} em ${formatDate(data)}${detalhe ? `. ${detalhe}` : ''}`}
    >
      <View style={styles.textos}>
        {!!titulo && <Text style={styles.titulo} numberOfLines={2}>{titulo}</Text>}
        <Text style={styles.data}>{formatDate(data)}{detalhe ? ` · ${detalhe}` : ''}</Text>
      </View>
      <View style={[styles.selo, { backgroundColor: entrada ? colors.tint : colors.redTint }]}>
        <Text style={[styles.valor, { color: entrada ? colors.action : colors.error }]}>{valorTexto}</Text>
        <Text style={[styles.palavra, { color: entrada ? colors.action : colors.error }]}>{palavra}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  linha: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    minHeight: 78, paddingVertical: 10, paddingHorizontal: 4,
    borderBottomWidth: 1, borderBottomColor: colors.borderSoft,
  },
  textos: { flex: 1, minWidth: 220, gap: 4 },
  titulo: { fontFamily: fonts.bold, fontSize: 20, color: colors.ink },
  data: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted },
  selo: { flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingVertical: 3, paddingHorizontal: 14, borderRadius: 14 },
  valor: { fontFamily: fonts.heavy, fontSize: 20, fontVariant: ['tabular-nums'] },
  palavra: { fontFamily: fonts.semibold, fontSize: 16 },
});
