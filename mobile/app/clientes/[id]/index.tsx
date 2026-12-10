import { useLocalSearchParams, useRouter } from 'expo-router';
import { ReactNode } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Button } from '../../../src/components/Button';
import { EstadoErro, Esqueleto } from '../../../src/components/EstadosLista';
import { LinhaMovimento } from '../../../src/components/LinhaMovimento';
import { TelaMusgo } from '../../../src/components/TelaMusgo';
import { colors, fonts, radius } from '../../../src/constants/theme';
import { useScreenData } from '../../../src/hooks/useScreenData';
import { clientesApi, pedidosApi, recebimentosApi } from '../../../src/services/api';
import { Pedido } from '../../../src/types';
import { detalheDaEntrada, formatCurrency, formatDateTime } from '../../../src/utils/format';

/** A partir desta largura (iPad deitado), entradas e pedidos ficam lado a lado. */
const LARGURA_LADO_A_LADO = 900;

/** Detalhe do cliente: valor que deve, já pagou e falta pagar; as ações; as entradas e os pedidos dele. */
export default function ClienteDetalheScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const clienteId = Number(id);
  const { width } = useWindowDimensions();
  const ladoALado = width >= LARGURA_LADO_A_LADO;

  const { data, loading, error, reload } = useScreenData(async () => {
    const [cliente, recebimentos, pedidos] = await Promise.all([
      clientesApi.obter(clienteId),
      recebimentosApi.listar({ clienteId }),
      // Se só os pedidos falharem, o resto da tela abre e o cartão de pedidos avisa.
      pedidosApi.listar(clienteId).catch(() => null),
    ]);
    return { cliente, recebimentos, pedidos };
  }, [clienteId]);

  // As duas ações perguntam "Quem vai fazer essa alteração?" só ao salvar.
  const editar = () => router.push({ pathname: '/clientes/[id]/editar', params: { id: String(clienteId) } });
  const excluir = () => router.push({ pathname: '/clientes/[id]/excluir', params: { id: String(clienteId) } });
  const registrar = () => router.push({ pathname: '/recebimentos/novo', params: { clienteId: String(clienteId) } });
  const adicionarPedido = () => router.push({ pathname: '/clientes/[id]/pedido', params: { id: String(clienteId) } });

  if (!data) {
    return (
      <TelaMusgo titulo="Cliente">
        {error ? <EstadoErro mensagem={error} onRetry={reload} /> : loading ? <Esqueleto linhas={3} /> : null}
      </TelaMusgo>
    );
  }

  const { cliente, recebimentos, pedidos } = data;
  return (
    <TelaMusgo
      titulo={cliente.nome}
      subtitulo={cliente.outrasInformacoes || undefined}
      acao={(
        <View style={styles.acoes}>
          <Button label="Registrar entrada" onPress={registrar} compact />
          <Button label="Editar" variant="outline" onPress={editar} compact hint="Editar cliente" />
          <Button label="Excluir" variant="outline" tom="vermelho" onPress={excluir} compact hint="Excluir cliente" />
        </View>
      )}
    >
      <Rolagem ativa={!ladoALado} atualizando={loading} onAtualizar={reload}>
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

      <View style={[styles.listas, ladoALado && styles.listasLadoALado]}>
      <View style={[styles.cartao, styles.cartaoLista, ladoALado && styles.cartaoListaLado]}>
        <Text style={styles.tituloLista} accessibilityRole="header">Entradas deste cliente</Text>
        {recebimentos.length === 0 ? (
          <Text style={styles.vazio}>Nenhuma entrada registrada para este cliente.</Text>
        ) : (
          ladoALado ? (
            <FlatList
              data={recebimentos}
              keyExtractor={(r) => String(r.id)}
              refreshing={loading}
              onRefresh={reload}
              renderItem={({ item }) => (
                <LinhaMovimento tipo="entrada" valor={item.valor} data={item.data}
                  detalhe={detalheDaEntrada(item.formaPagamento, item.informacoesAdicionais)} />
              )}
            />
          ) : recebimentos.map((item) => (
            <LinhaMovimento key={item.id} tipo="entrada" valor={item.valor} data={item.data}
              detalhe={detalheDaEntrada(item.formaPagamento, item.informacoesAdicionais)} />
          ))
        )}
      </View>

      <View style={[styles.cartao, styles.cartaoLista, ladoALado && styles.cartaoListaLado]}>
        <View style={styles.topoPedidos}>
          <Text style={[styles.tituloLista, styles.tituloPedidos]} accessibilityRole="header">Pedidos</Text>
          <Button label="Adicionar pedido" variant="outline" compact onPress={adicionarPedido} />
        </View>
        {pedidos === null ? (
          <Text style={styles.vazio}>Não foi possível carregar os pedidos. Puxe a lista para tentar de novo.</Text>
        ) : pedidos.length === 0 ? (
          <Text style={styles.vazio}>Nenhum pedido anotado para este cliente.</Text>
        ) : (
          ladoALado ? (
            <FlatList
              data={pedidos}
              keyExtractor={(p) => String(p.id)}
              refreshing={loading}
              onRefresh={reload}
              renderItem={({ item }) => <LinhaPedido pedido={item} />}
            />
          ) : pedidos.map((item) => <LinhaPedido key={item.id} pedido={item} />)
        )}
      </View>
      </View>
      </Rolagem>
    </TelaMusgo>
  );
}

/** No celular, a tela inteira rola junto (com puxar para atualizar); no iPad deitado, cada lista rola sozinha. */
function Rolagem({ ativa, atualizando, onAtualizar, children }: {
  ativa: boolean; atualizando: boolean; onAtualizar: () => void; children: ReactNode;
}) {
  if (!ativa) return <View style={styles.colunaFixa}>{children}</View>;
  return (
    <ScrollView
      style={styles.rolagem}
      contentContainerStyle={styles.conteudoRolagem}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={atualizando} onRefresh={onAtualizar} />}
    >
      {children}
    </ScrollView>
  );
}

/** Um pedido: o texto inteiro e, embaixo, quando e quem anotou. */
function LinhaPedido({ pedido }: { pedido: Pedido }) {
  const quando = formatDateTime(pedido.dataHora);
  return (
    <View style={styles.pedido} accessible accessibilityLabel={`${pedido.descricao}. Anotado em ${quando} por ${pedido.nomeResponsavel}`}>
      <Text style={styles.textoPedido}>{pedido.descricao}</Text>
      <Text style={styles.infoPedido}>{quando} · {pedido.nomeResponsavel}</Text>
    </View>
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
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  colunaFixa: { flex: 1, gap: 14 },
  rolagem: { flex: 1, marginHorizontal: -4 },
  conteudoRolagem: { gap: 14, paddingHorizontal: 4, paddingBottom: 16 },
  totais: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  cartao: {
    backgroundColor: colors.surface, borderRadius: radius.card, padding: 20,
  },
  total: { flexGrow: 1, flexBasis: 150, gap: 6, borderRadius: 26 },
  rotuloTotal: { fontFamily: fonts.bold, fontSize: 16, color: colors.muted },
  valorTotal: { fontFamily: fonts.heavy, fontSize: 28, fontVariant: ['tabular-nums'] },
  cartaoLista: { paddingHorizontal: 20, paddingBottom: 8, overflow: 'hidden' },
  cartaoListaLado: { flex: 1 },
  tituloLista: { fontFamily: fonts.bold, fontSize: 19, color: colors.ink, paddingBottom: 4 },
  vazio: { fontFamily: fonts.semibold, fontSize: 17, color: colors.muted, paddingVertical: 16 },
  listas: { gap: 14 },
  listasLadoALado: { flex: 1, flexDirection: 'row' },
  topoPedidos: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
  tituloPedidos: { paddingBottom: 0 },
  pedido: { gap: 4, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.linhaSuave },
  textoPedido: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 24, color: colors.ink },
  infoPedido: { fontFamily: fonts.medium, fontSize: 16, color: colors.muted },
});
