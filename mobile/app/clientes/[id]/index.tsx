import { Href, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BotaoApagar } from '../../../src/components/BotaoApagar';
import { AvisoDesatualizado, EstadoErro, Esqueleto } from '../../../src/components/EstadosLista';
import { IconArrowIn } from '../../../src/components/icons';
import { BotaoPrincipal, BotaoVoltar } from '../../../src/components/PecasOpcaoC';
import { useBarraDeStatusEscura } from '../../../src/hooks/useBarraDeStatusEscura';
import { useReduceMotion } from '../../../src/hooks/useReduceMotion';
import { useScreenData } from '../../../src/hooks/useScreenData';
import { clientesApi, pedidosApi, recebimentosApi } from '../../../src/services/api';
import { curva, duracao } from '../../../src/theme/motion';
import { canto, cor, espacamentoTitulo, fonte } from '../../../src/theme/opcaoC';
import { Cliente, Pedido, Recebimento } from '../../../src/types';
import { comHora, detalheDaEntrada, formatCurrency, formatCurrencyCurto, formatDate, formatDateTime } from '../../../src/utils/format';

const LARGURA_MAXIMA = 720;

/**
 * Detalhe do cliente: bloco amarelo "Falta pagar" com a barra do quanto já foi pago, o botão direto para
 * registrar a entrada dele, a lista de entradas e os pedidos anotados. Editar e Excluir ficam no topo.
 */
export default function ClienteDetalheScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  useBarraDeStatusEscura();
  const { id } = useLocalSearchParams<{ id: string }>();
  const clienteId = Number(id);

  const { data, atualizando, error, reload } = useScreenData(async () => {
    const [cliente, recebimentos, pedidos] = await Promise.all([
      clientesApi.obter(clienteId),
      recebimentosApi.listar({ clienteId }),
      pedidosApi.listar(clienteId).catch(() => null),
    ]);
    return { cliente, recebimentos, pedidos };
  }, [clienteId]);

  const editar = () => router.push({ pathname: '/clientes/[id]/editar', params: { id: String(clienteId) } });
  const excluir = () => router.push({ pathname: '/clientes/[id]/excluir', params: { id: String(clienteId) } });
  const apagar = (registro: number) => router.push(`/clientes/${clienteId}/apagar-entrada?entradaId=${registro}` as Href);
  const registrar = () => router.push({ pathname: '/recebimentos/valor', params: { clienteId: String(clienteId) } } as Href);
  const adicionarPedido = () => router.push({ pathname: '/clientes/[id]/pedido', params: { id: String(clienteId) } });

  return (
    <View style={styles.tela}>
      <Stack.Screen options={{ headerShown: false, title: data?.cliente.nome ?? 'Cliente' }} />
      <ScrollView
        contentContainerStyle={[styles.conteudo, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={atualizando} onRefresh={reload} progressViewOffset={insets.top} tintColor={cor.musgo} colors={[cor.musgo]} />}
      >
        <View style={styles.topo}>
          <BotaoVoltar />
          {!!data && (
            <View style={styles.acoesTopo}>
              <LinkTopo rotulo="Excluir" onPress={excluir} perigo dica="Excluir cliente" />
              <LinkTopo rotulo="Editar" onPress={editar} dica="Editar cliente" />
            </View>
          )}
        </View>

        {!data ? (
          error ? <EstadoErro mensagem={error} onRetry={reload} /> : <Esqueleto linhas={3} altura={120} />
        ) : (
          <>
            <View style={styles.cabecalho}>
              <Text style={styles.nome} accessibilityRole="header">{data.cliente.nome}</Text>
              {!!data.cliente.outrasInformacoes && <Text style={styles.subtitulo}>{data.cliente.outrasInformacoes}</Text>}
            </View>

            {!!error && <AvisoDesatualizado />}
            <BlocoSaldo cliente={data.cliente} />

            <BotaoPrincipal
              rotulo="Registrar entrada"
              icone={(c) => <IconArrowIn size={20} color={c} strokeWidth={2.3} />}
              onPress={registrar}
            />

            <Text style={styles.tituloLista} accessibilityRole="header">Entradas</Text>
            {data.recebimentos.length === 0 ? (
              <Text style={styles.vazio}>Nenhuma entrada registrada para este cliente.</Text>
            ) : (
              <View style={styles.cartao}>
                {data.recebimentos.map((r, i) => <LinhaEntrada key={r.id} entrada={r} primeira={i === 0} onApagar={() => apagar(r.id)} />)}
              </View>
            )}

            <View style={styles.topoPedidos}>
              <Text style={styles.tituloLista} accessibilityRole="header">Pedidos</Text>
              <LinkTopo rotulo="+ Adicionar pedido" onPress={adicionarPedido} dica="Anota um pedido deste cliente" />
            </View>
            {data.pedidos === null ? (
              <Text style={styles.vazio}>Não foi possível carregar os pedidos. Puxe a tela para tentar de novo.</Text>
            ) : data.pedidos.length === 0 ? (
              <Text style={styles.vazio}>Nenhum pedido anotado para este cliente.</Text>
            ) : (
              <View style={styles.cartao}>
                {data.pedidos.map((p, i) => <LinhaPedido key={p.id} pedido={p} primeira={i === 0} />)}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function LinkTopo({ rotulo, onPress, perigo, dica }: { rotulo: string; onPress: () => void; perigo?: boolean; dica: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityHint={dica}
      hitSlop={6}
      style={({ pressed }) => [styles.link, pressed && styles.linkPressionado]}
    >
      <Text style={[styles.textoLink, perigo && { color: cor.negativo }]}>{rotulo}</Text>
    </Pressable>
  );
}

/** Amarelo "Falta pagar" com a barra do quanto já foi pago; verde "Em dia" quando não deve nada. */
function BlocoSaldo({ cliente }: { cliente: Cliente }) {
  const reduzir = useReduceMotion();
  const deve = cliente.valorPendente > 0;
  const total = Math.max(cliente.totalAReceber, cliente.totalRecebido + cliente.valorPendente);
  const fracao = total > 0 ? Math.min(cliente.totalRecebido / total, 1) : deve ? 0 : 1;
  const enche = useSharedValue(reduzir ? fracao : 0);
  useEffect(() => {
    enche.set(reduzir ? fracao : withDelay(120, withTiming(fracao, { duration: duracao.longa, easing: curva, reduceMotion: ReduceMotion.Never })));
  }, [fracao, reduzir, enche]);
  const estiloBarra = useAnimatedStyle(() => ({ transform: [{ scaleX: enche.get() }] }));

  const fundo = deve ? cor.receberFundo : cor.entrouFundo;
  const texto = deve ? cor.receberTexto : cor.entrouTexto;
  const legenda = total > 0
    ? `pagou ${formatCurrencyCurto(cliente.totalRecebido)} de ${formatCurrencyCurto(total)}`
    : 'nenhum valor combinado';
  return (
    <View
      style={[styles.saldo, { backgroundColor: fundo }]}
      accessible
      accessibilityLabel={deve ? `Falta pagar ${formatCurrency(cliente.valorPendente)}. ${legenda}` : `Em dia. ${legenda}`}
    >
      <Text style={[styles.rotuloSaldo, { color: texto }]}>{deve ? 'Falta pagar' : 'Situação'}</Text>
      <Text style={[styles.valorSaldo, { color: texto }]} numberOfLines={1} adjustsFontSizeToFit>
        {deve ? formatCurrencyCurto(cliente.valorPendente) : 'Em dia'}
      </Text>
      {total > 0 && (
        <View style={styles.trilho}>
          <Animated.View style={[styles.barra, estiloBarra]} />
        </View>
      )}
      <Text style={[styles.legendaSaldo, { color: texto }]}>{legenda}</Text>
    </View>
  );
}

function LinhaEntrada({ entrada, primeira, onApagar }: { entrada: Recebimento; primeira: boolean; onApagar: () => void }) {
  const detalhe = detalheDaEntrada(entrada.formaPagamento, entrada.informacoesAdicionais);
  const dia = comHora(`${entrada.data.slice(8, 10)}/${entrada.data.slice(5, 7)}`, entrada.data, entrada.dataHora);
  return (
    <View style={[styles.linha, !primeira && styles.divisoria]}>
      <View
        style={styles.dadosLinha}
        accessible
        accessibilityLabel={`Pagamento de ${formatCurrency(entrada.valor)} em ${dia}${detalhe ? `. ${detalhe}` : ''}`}
      >
        <View style={styles.icone}><IconArrowIn size={18} color={cor.musgo} strokeWidth={2.3} /></View>
        <View style={styles.textosLinha}>
          <Text style={styles.tituloLinha}>Pagamento</Text>
          <Text style={styles.detalheLinha} numberOfLines={2}>{dia}{detalhe ? ` · ${detalhe}` : ''}</Text>
        </View>
        <Text style={styles.valorLinha}>+ {formatCurrencyCurto(entrada.valor)}</Text>
      </View>
      <BotaoApagar rotulo={`Apagar entrada de ${formatCurrency(entrada.valor)} de ${formatDate(entrada.data)}`} onPress={onApagar} />
    </View>
  );
}

function LinhaPedido({ pedido, primeira }: { pedido: Pedido; primeira: boolean }) {
  const quando = formatDateTime(pedido.dataHora);
  return (
    <View
      style={[styles.pedido, !primeira && styles.divisoria]}
      accessible
      accessibilityLabel={`${pedido.descricao}. Anotado em ${quando} por ${pedido.nomeResponsavel}`}
    >
      <Text style={styles.textoPedido}>{pedido.descricao}</Text>
      <Text style={styles.detalheLinha}>{quando} · {pedido.nomeResponsavel}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cor.fundo },
  conteudo: { width: '100%', maxWidth: LARGURA_MAXIMA, alignSelf: 'center', paddingHorizontal: 20, gap: 14 },

  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  acoesTopo: { flexDirection: 'row', gap: 4 },
  link: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center', borderRadius: 12 },
  linkPressionado: { opacity: 0.6 },
  textoLink: { fontFamily: fonte.textoSemi, fontSize: 17, color: cor.destaque },

  cabecalho: { gap: 4, marginTop: 4 },
  nome: { fontFamily: fonte.tituloForte, fontSize: 40, lineHeight: 46, letterSpacing: espacamentoTitulo(40), color: cor.musgo },
  subtitulo: { fontFamily: fonte.texto, fontSize: 15, color: cor.textoSecundario },

  saldo: { borderRadius: canto.bloco, paddingVertical: 20, paddingHorizontal: 22, gap: 6 },
  rotuloSaldo: { fontFamily: fonte.textoSemi, fontSize: 15 },
  valorSaldo: { fontFamily: fonte.tituloForte, fontSize: 56, lineHeight: 62, letterSpacing: espacamentoTitulo(56), fontVariant: ['tabular-nums'] },
  trilho: { height: 10, borderRadius: 5, backgroundColor: 'rgba(19,38,26,0.1)', overflow: 'hidden', marginTop: 6 },
  barra: { height: 10, width: '100%', borderRadius: 5, backgroundColor: cor.destaque, transformOrigin: 'left' },
  legendaSaldo: { fontFamily: fonte.textoSemi, fontSize: 15 },

  tituloLista: { fontFamily: fonte.textoForte, fontSize: 17, color: cor.musgo, marginTop: 8 },
  topoPedidos: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  vazio: { fontFamily: fonte.textoMedio, fontSize: 15, color: cor.textoSecundario },
  cartao: { backgroundColor: cor.superficie, borderRadius: canto.cartao, paddingHorizontal: 16 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 68, paddingVertical: 10 },
  dadosLinha: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  divisoria: { borderTopWidth: 1, borderTopColor: cor.divisoria },
  icone: { width: 40, height: 40, borderRadius: 20, backgroundColor: cor.entrouFundo, alignItems: 'center', justifyContent: 'center' },
  textosLinha: { flex: 1, gap: 2 },
  tituloLinha: { fontFamily: fonte.textoSemi, fontSize: 17, color: cor.musgo },
  detalheLinha: { fontFamily: fonte.texto, fontSize: 14, color: cor.textoSecundario },
  valorLinha: { fontFamily: fonte.textoForte, fontSize: 17, color: cor.destaque, fontVariant: ['tabular-nums'] },
  pedido: { gap: 4, paddingVertical: 14 },
  textoPedido: { fontFamily: fonte.textoMedio, fontSize: 17, lineHeight: 24, color: cor.musgo },
});
