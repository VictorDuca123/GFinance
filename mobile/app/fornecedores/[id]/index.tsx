import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../../src/components/Button';
import { EstadoErro, Esqueleto } from '../../../src/components/EstadosLista';
import { TelaMusgo } from '../../../src/components/TelaMusgo';
import { colors, fonts, radius, shadow } from '../../../src/constants/theme';
import { useScreenData } from '../../../src/hooks/useScreenData';
import { fornecedoresApi } from '../../../src/services/api';

/** Detalhe de um cadastro de Pagamentos (fornecedor): nome, observação e "Editar". */
export default function FornecedorDetalheScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const fornecedorId = Number(id);
  const { data, loading, error, reload } = useScreenData(() => fornecedoresApi.obter(fornecedorId), [fornecedorId]);
  // "Quem vai fazer essa alteração?" aparece ao salvar a edição.
  const editar = () => router.push({ pathname: '/fornecedores/[id]/editar', params: { id: String(fornecedorId) } });

  if (!data) {
    return (
      <TelaMusgo titulo="Pagamento">
        {error ? <EstadoErro mensagem={error} onRetry={reload} /> : loading ? <Esqueleto linhas={2} /> : null}
      </TelaMusgo>
    );
  }

  return (
    <TelaMusgo titulo={data.nome} acao={<Button label="Editar pagamento" onPress={editar} elevated />}>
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
  cartao: {
    backgroundColor: colors.surface, borderRadius: radius.sheet, borderWidth: 1, borderColor: colors.borderSoft,
    paddingVertical: 24, paddingHorizontal: 28, gap: 6, ...shadow.card,
  },
  rotulo: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted },
  texto: { fontFamily: fonts.semibold, fontSize: 20, color: colors.ink },
  textoVazio: { color: colors.muted },
});
