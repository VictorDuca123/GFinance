import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../../src/components/Button';
import { EstadoErro, Esqueleto } from '../../../src/components/EstadosLista';
import { TelaMusgo } from '../../../src/components/TelaMusgo';
import { colors, fonts, radius, shadow } from '../../../src/constants/theme';
import { useScreenData } from '../../../src/hooks/useScreenData';
import { fornecedoresApi } from '../../../src/services/api';
import { formatCurrency } from '../../../src/utils/format';

/** Detalhe de um cadastro de Pagamentos (fornecedor): total pago, observação, "Registrar saída" e "Editar". */
export default function FornecedorDetalheScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const fornecedorId = Number(id);
  const { data, loading, error, reload } = useScreenData(() => fornecedoresApi.obter(fornecedorId), [fornecedorId]);
  // As duas ações perguntam "Quem vai fazer essa alteração?" só ao salvar.
  const editar = () => router.push({ pathname: '/fornecedores/[id]/editar', params: { id: String(fornecedorId) } });
  const excluir = () => router.push({ pathname: '/fornecedores/[id]/excluir', params: { id: String(fornecedorId) } });
  const registrarSaida = () => router.push({ pathname: '/saidas/novo', params: { fornecedorId: String(fornecedorId) } });

  if (!data) {
    return (
      <TelaMusgo titulo="Pagamento">
        {error ? <EstadoErro mensagem={error} onRetry={reload} /> : loading ? <Esqueleto linhas={2} /> : null}
      </TelaMusgo>
    );
  }

  return (
    <TelaMusgo
      titulo={data.nome}
      acao={(
        <View style={styles.acoes}>
          <Button label="Excluir fornecedor" variant="outline" tom="vermelho" onPress={excluir} />
          <Button label="Editar pagamento" variant="outline" onPress={editar} />
          <Button label="Registrar saída" tom="vermelho" onPress={registrarSaida} />
        </View>
      )}
    >
      <View
        style={[styles.cartao, styles.total]}
        accessible
        accessibilityLabel={`Total pago a ${data.nome}: ${formatCurrency(data.totalPago)}`}
      >
        <Text style={styles.rotulo}>Total pago</Text>
        <Text style={styles.valor} numberOfLines={1} adjustsFontSizeToFit>{formatCurrency(data.totalPago)}</Text>
      </View>
      <View style={styles.cartao}>
        <Text style={styles.rotulo}>Observação</Text>
        <Text style={[styles.texto, !data.outrasInformacoes && styles.textoVazio]}>
          {data.outrasInformacoes || 'Nenhuma observação.'}
        </Text>
      </View>
    </TelaMusgo>
  );
}

const styles = StyleSheet.create({
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cartao: {
    backgroundColor: colors.surface, borderRadius: radius.sheet, borderWidth: 1, borderColor: colors.borderSoft,
    paddingVertical: 24, paddingHorizontal: 28, gap: 6, ...shadow.card,
  },
  total: { backgroundColor: colors.redTint, borderColor: colors.redBorder, alignSelf: 'flex-start', minWidth: 280 },
  rotulo: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted },
  valor: { fontFamily: fonts.heavy, fontSize: 30, color: colors.error, fontVariant: ['tabular-nums'] },
  texto: { fontFamily: fonts.semibold, fontSize: 20, color: colors.ink },
  textoVazio: { color: colors.muted },
});
