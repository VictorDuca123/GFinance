import { useLocalSearchParams, useRouter } from 'expo-router';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../../src/components/Button';
import { EstadoErro, Esqueleto } from '../../../src/components/EstadosLista';
import { LinhaMovimento } from '../../../src/components/LinhaMovimento';
import { TelaMusgo } from '../../../src/components/TelaMusgo';
import { colors, fonts, radius, shadow } from '../../../src/constants/theme';
import { useScreenData } from '../../../src/hooks/useScreenData';
import { clientesApi, recebimentosApi } from '../../../src/services/api';
import { formatCurrency } from '../../../src/utils/format';

/** Detalhe do cliente: valor que deve, já pagou e falta pagar; as ações; e as entradas dele. */
export default function ClienteDetalheScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const clienteId = Number(id);

  const { data, loading, error, reload } = useScreenData(async () => {
    const [cliente, recebimentos] = await Promise.all([
      clientesApi.obter(clienteId),
      recebimentosApi.listar({ clienteId }),
    ]);
    return { cliente, recebimentos };
  }, [clienteId]);

  // As duas ações perguntam "Quem vai fazer essa alteração?" só ao salvar.
  const editar = () => router.push({ pathname: '/clientes/[id]/editar', params: { id: String(clienteId) } });
  const excluir = () => router.push({ pathname: '/clientes/[id]/excluir', params: { id: String(clienteId) } });
  const registrar = () => router.push({ pathname: '/recebimentos/novo', params: { clienteId: String(clienteId) } });

  if (!data) {
    return (
      <TelaMusgo titulo="Cliente">
        {error ? <EstadoErro mensagem={error} onRetry={reload} /> : loading ? <Esqueleto linhas={3} /> : null}
      </TelaMusgo>
    );
  }

  const { cliente, recebimentos } = data;
  return (
    <TelaMusgo
      titulo={cliente.nome}
      subtitulo={cliente.outrasInformacoes || undefined}
      acao={(
        <View style={styles.acoes}>
          <Button label="Excluir cliente" variant="outline" tom="vermelho" onPress={excluir} />
          <Button label="Editar cliente" variant="outline" onPress={editar} />
          <Button label="Registrar entrada" onPress={registrar} elevated />
        </View>
      )}
    >
      <View style={styles.totais}>
        {/* Falta pagar = max(valor que deve - já pagou, 0), vindo do servidor. Pagar a mais não vira crédito. */}
        <Total rotulo="Valor que deve" valor={cliente.totalAReceber} fundo={colors.surface} />
        <Total rotulo="Já pagou" valor={cliente.totalRecebido} fundo={colors.tint} cor={colors.action} />
        <Total
          rotulo={cliente.valorPendente > 0 ? 'Falta pagar' : 'Falta pagar (em dia)'}
          valor={cliente.valorPendente}
          fundo={cliente.valorPendente > 0 ? colors.pendingBg : colors.surface}
        />
      </View>

      <View style={[styles.cartao, styles.cartaoLista]}>
        <Text style={styles.tituloLista} accessibilityRole="header">Entradas deste cliente</Text>
        {recebimentos.length === 0 ? (
          <Text style={styles.vazio}>Nenhuma entrada registrada para este cliente.</Text>
        ) : (
          <FlatList
            data={recebimentos}
            keyExtractor={(r) => String(r.id)}
            refreshing={loading}
            onRefresh={reload}
            renderItem={({ item }) => (
              <LinhaMovimento tipo="entrada" valor={item.valor} data={item.data} detalhe={item.informacoesAdicionais} />
            )}
          />
        )}
      </View>
    </TelaMusgo>
  );
}

/** Cartão de um total: rótulo pequeno e valor grande (cor de fundo + palavra, nunca só a cor). */
function Total({ rotulo, valor, fundo, cor = colors.ink }: { rotulo: string; valor: number; fundo: string; cor?: string }) {
  return (
    <View style={[styles.cartao, styles.total, { backgroundColor: fundo }]} accessible accessibilityLabel={`${rotulo}: ${formatCurrency(valor)}`}>
      <Text style={styles.rotuloTotal}>{rotulo}</Text>
      <Text style={[styles.valorTotal, { color: cor }]} numberOfLines={1} adjustsFontSizeToFit>{formatCurrency(valor)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  totais: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  cartao: {
    backgroundColor: colors.surface, borderRadius: radius.sheet, borderWidth: 1, borderColor: colors.borderSoft,
    padding: 20, ...shadow.card,
  },
  total: { flexGrow: 1, flexBasis: 220, gap: 6, borderRadius: 18 },
  rotuloTotal: { fontFamily: fonts.bold, fontSize: 16, color: colors.muted },
  valorTotal: { fontFamily: fonts.heavy, fontSize: 28, fontVariant: ['tabular-nums'] },
  cartaoLista: { flex: 1, paddingHorizontal: 28, paddingBottom: 8, overflow: 'hidden' },
  tituloLista: { fontFamily: fonts.bold, fontSize: 19, color: colors.ink, paddingBottom: 4 },
  vazio: { fontFamily: fonts.semibold, fontSize: 17, color: colors.muted, paddingVertical: 16 },
});
