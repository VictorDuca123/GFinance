import { Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Button } from '../../src/components/Button';
import { EstadoErro, EstadoVazio, Esqueleto } from '../../src/components/EstadosLista';
import { IconArrowIn, IconPlus } from '../../src/components/icons';
import { LinhaMovimento } from '../../src/components/LinhaMovimento';
import { PeriodFilter } from '../../src/components/PeriodFilter';
import { TelaMusgo } from '../../src/components/TelaMusgo';
import { colors, radius, shadow } from '../../src/constants/theme';
import { useScreenData } from '../../src/hooks/useScreenData';
import { recebimentosApi } from '../../src/services/api';
import { detalheDaEntrada } from '../../src/utils/format';
import { Periodo } from '../../src/types';

/** Lista de entradas registradas, com filtro de período. */
export default function RecebimentosScreen() {
  const router = useRouter();
  const [periodo, setPeriodo] = useState<Periodo>({ dataInicio: null, dataFim: null });
  const { data, loading, error, reload } = useScreenData(() => recebimentosApi.listar({ ...periodo }), [periodo]);
  // "Quem vai fazer essa alteração?" aparece ao salvar a entrada, não antes.
  const registrar = () => router.push('/recebimentos/novo' as Href);
  const filtrado = !!periodo.dataInicio || !!periodo.dataFim;

  return (
    <TelaMusgo
      titulo="Entradas"
      acao={<Button label="Registrar entrada" icon={(cor) => <IconPlus size={22} color={cor} strokeWidth={3} />} onPress={registrar} elevated />}
    >
      <View style={styles.cartao}>
        <PeriodFilter onApply={setPeriodo} />
      </View>
      <View style={styles.lista}>
        {loading && !data ? (
          <Esqueleto linhas={5} />
        ) : error ? (
          <EstadoErro mensagem={error} onRetry={reload} />
        ) : data && data.length === 0 ? (
          <EstadoVazio
            Icone={IconArrowIn}
            titulo={filtrado ? 'Nenhuma entrada no período' : 'Nenhuma entrada ainda'}
            texto={filtrado ? 'Confira as datas ou limpe o filtro.' : 'Cada pagamento de cliente registrado aparece aqui.'}
            acao={filtrado ? undefined : { rotulo: 'Registrar entrada', onPress: registrar }}
          />
        ) : (
          <View style={[styles.cartao, styles.cartaoLista]}>
            <FlatList
              data={data ?? []}
              keyExtractor={(r) => String(r.id)}
              refreshing={loading && !!data}
              onRefresh={reload}
              contentContainerStyle={styles.itens}
              renderItem={({ item }) => (
                <LinhaMovimento tipo="entrada" titulo={item.clienteNome} valor={item.valor} data={item.data} detalhe={detalheDaEntrada(item.formaPagamento, item.informacoesAdicionais)} />
              )}
            />
          </View>
        )}
      </View>
    </TelaMusgo>
  );
}

const styles = StyleSheet.create({
  cartao: {
    backgroundColor: colors.surface, borderRadius: radius.sheet, borderWidth: 1, borderColor: colors.borderSoft,
    padding: 20, ...shadow.card,
  },
  cartaoLista: { flex: 1, paddingVertical: 4, paddingHorizontal: 28, overflow: 'hidden' },
  lista: { flex: 1 },
  itens: { paddingBottom: 16 },
});
