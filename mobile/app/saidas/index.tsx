import { Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Button } from '../../src/components/Button';
import { EstadoErro, EstadoVazio, Esqueleto } from '../../src/components/EstadosLista';
import { IconArrowOut, IconPlus } from '../../src/components/icons';
import { LinhaMovimento } from '../../src/components/LinhaMovimento';
import { PeriodFilter } from '../../src/components/PeriodFilter';
import { TelaMusgo } from '../../src/components/TelaMusgo';
import { colors, radius, shadow } from '../../src/constants/theme';
import { useScreenData } from '../../src/hooks/useScreenData';
import { saidasApi } from '../../src/services/api';
import { Periodo } from '../../src/types';

/** Lista de saídas (despesas) registradas, com filtro de período. */
export default function SaidasScreen() {
  const router = useRouter();
  const [periodo, setPeriodo] = useState<Periodo>({ dataInicio: null, dataFim: null });
  const { data, loading, error, reload } = useScreenData(() => saidasApi.listar({ ...periodo }), [periodo]);
  // "Quem vai fazer essa alteração?" aparece ao salvar a saída, não antes.
  const registrar = () => router.push('/saidas/novo' as Href);
  const filtrado = !!periodo.dataInicio || !!periodo.dataFim;

  return (
    <TelaMusgo
      titulo="Saídas"
      acao={(
        <Button
          label="Registrar saída"
          tom="vermelho"
          icon={(cor) => <IconPlus size={22} color={cor} strokeWidth={3} />}
          onPress={registrar}
          elevated
        />
      )}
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
            Icone={IconArrowOut}
            titulo={filtrado ? 'Nenhuma saída no período' : 'Nenhuma saída ainda'}
            texto={filtrado ? 'Confira as datas ou limpe o filtro.' : 'Cada despesa registrada aparece aqui.'}
            acao={filtrado ? undefined : { rotulo: 'Registrar saída', onPress: registrar }}
          />
        ) : (
          <View style={[styles.cartao, styles.cartaoLista]}>
            <FlatList
              data={data ?? []}
              keyExtractor={(s) => String(s.id)}
              refreshing={loading && !!data}
              onRefresh={reload}
              contentContainerStyle={styles.itens}
              renderItem={({ item }) => (
                <LinhaMovimento tipo="saida" titulo={item.fornecedorNome} valor={item.valor} data={item.data} detalhe={item.descricao} />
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
