import { Href, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BotaoApagar } from '../../../src/components/BotaoApagar';
import { AvisoDesatualizado, EstadoErro, Esqueleto } from '../../../src/components/EstadosLista';
import { IconArrowOut } from '../../../src/components/icons';
import { BotaoPrincipal, BotaoVoltar } from '../../../src/components/PecasOpcaoC';
import { useBarraDeStatusEscura } from '../../../src/hooks/useBarraDeStatusEscura';
import { useScreenData } from '../../../src/hooks/useScreenData';
import { fornecedoresApi, saidasApi } from '../../../src/services/api';
import { canto, cor, espacamentoTitulo, fonte } from '../../../src/theme/opcaoC';
import { Saida } from '../../../src/types';
import { comHora, formatCurrency, formatCurrencyCurto, formatDate } from '../../../src/utils/format';

const LARGURA_MAXIMA = 720;

/**
 * Detalhe do fornecedor, no mesmo desenho do detalhe do cliente: total pago, botão direto para registrar a saída
 * e a lista do que já foi pago a ele. Editar e Excluir ficam no topo.
 */
export default function FornecedorDetalheScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  useBarraDeStatusEscura();
  const { id } = useLocalSearchParams<{ id: string }>();
  const fornecedorId = Number(id);
  const { data, atualizando, error, reload } = useScreenData(async () => {
    const [fornecedor, saidas] = await Promise.all([
      fornecedoresApi.obter(fornecedorId),
      saidasApi.listar().then((l) => l.filter((s) => s.fornecedorId === fornecedorId)).catch(() => null),
    ]);
    return { fornecedor, saidas };
  }, [fornecedorId]);

  // As ações perguntam "Quem vai fazer essa alteração?" só ao salvar.
  const params = { id: String(fornecedorId) };
  const editar = () => router.push({ pathname: '/fornecedores/[id]/editar', params });
  const excluir = () => router.push({ pathname: '/fornecedores/[id]/excluir', params });
  const apagar = (registro: number) => router.push(`/fornecedores/${fornecedorId}/apagar-saida?saidaId=${registro}` as Href);
  const registrar = () => router.push({ pathname: '/saidas/novo', params: { fornecedorId: String(fornecedorId) } });

  return (
    <View style={styles.tela}>
      <Stack.Screen options={{ headerShown: false, title: data?.fornecedor.nome ?? 'Fornecedor' }} />
      <ScrollView
        contentContainerStyle={[styles.conteudo, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={atualizando} onRefresh={reload} progressViewOffset={insets.top} tintColor={cor.musgo} colors={[cor.musgo]} />}
      >
        <View style={styles.topo}>
          <BotaoVoltar />
          {!!data && (
            <View style={styles.acoesTopo}>
              <LinkTopo rotulo="Excluir" onPress={excluir} perigo dica="Excluir fornecedor" />
              <LinkTopo rotulo="Editar" onPress={editar} dica="Editar fornecedor" />
            </View>
          )}
        </View>

        {!data ? (
          error ? <EstadoErro mensagem={error} onRetry={reload} /> : <Esqueleto linhas={3} altura={120} />
        ) : (
          <>
            <View style={styles.cabecalho}>
              <Text style={styles.nome} accessibilityRole="header">{data.fornecedor.nome}</Text>
              {!!data.fornecedor.outrasInformacoes && <Text style={styles.subtitulo}>{data.fornecedor.outrasInformacoes}</Text>}
            </View>

            {!!error && <AvisoDesatualizado />}
            <View style={styles.total} accessible accessibilityLabel={`Total pago: ${formatCurrency(data.fornecedor.totalPago)}`}>
              <Text style={styles.rotuloTotal}>Total pago</Text>
              <Text style={styles.valorTotal} numberOfLines={1} adjustsFontSizeToFit>{formatCurrencyCurto(data.fornecedor.totalPago)}</Text>
              {!!data.saidas?.length && (
                <Text style={styles.rotuloTotal}>{data.saidas.length === 1 ? 'em 1 pagamento' : `em ${data.saidas.length} pagamentos`}</Text>
              )}
            </View>

            <BotaoPrincipal
              rotulo="Registrar saída"
              fundo={cor.saiuTexto}
              icone={(c) => <IconArrowOut size={20} color={c} strokeWidth={2.3} />}
              onPress={registrar}
            />

            <Text style={styles.tituloLista} accessibilityRole="header">Saídas</Text>
            {data.saidas === null ? (
              <Text style={styles.vazio}>Não foi possível carregar as saídas. Puxe a tela para tentar de novo.</Text>
            ) : data.saidas.length === 0 ? (
              <Text style={styles.vazio}>Nenhuma saída registrada para este fornecedor.</Text>
            ) : (
              <View style={styles.cartao}>
                {data.saidas.map((s, i) => <LinhaSaida key={s.id} saida={s} primeira={i === 0} onApagar={() => apagar(s.id)} />)}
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

function LinhaSaida({ saida, primeira, onApagar }: { saida: Saida; primeira: boolean; onApagar: () => void }) {
  return (
    <View style={[styles.linha, !primeira && styles.divisoria]}>
      <View
        style={styles.dadosLinha}
        accessible
        accessibilityLabel={`Pagamento de ${formatCurrency(saida.valor)} em ${comHora(formatDate(saida.data), saida.data, saida.dataHora)}${saida.descricao ? `. ${saida.descricao}` : ''}`}
      >
        <View style={styles.icone}><IconArrowOut size={18} color={cor.saiuTexto} strokeWidth={2.3} /></View>
        <View style={styles.textosLinha}>
          <Text style={styles.tituloLinha}>Pagamento</Text>
          <Text style={styles.detalheLinha} numberOfLines={2}>{comHora(formatDate(saida.data), saida.data, saida.dataHora)}{saida.descricao ? ` · ${saida.descricao}` : ''}</Text>
        </View>
        <Text style={styles.valorLinha}>− {formatCurrencyCurto(saida.valor)}</Text>
      </View>
      <BotaoApagar rotulo={`Apagar saída de ${formatCurrency(saida.valor)} de ${formatDate(saida.data)}`} onPress={onApagar} />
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

  total: { borderRadius: canto.bloco, paddingVertical: 20, paddingHorizontal: 22, gap: 6, backgroundColor: cor.saiuFundo },
  rotuloTotal: { fontFamily: fonte.textoSemi, fontSize: 15, color: cor.saiuTexto },
  valorTotal: {
    fontFamily: fonte.tituloForte, fontSize: 56, lineHeight: 62, letterSpacing: espacamentoTitulo(56), color: cor.saiuTexto,
    fontVariant: ['tabular-nums'],
  },

  tituloLista: { fontFamily: fonte.textoForte, fontSize: 17, color: cor.musgo, marginTop: 8 },
  vazio: { fontFamily: fonte.textoMedio, fontSize: 15, color: cor.textoSecundario },
  cartao: { backgroundColor: cor.superficie, borderRadius: canto.cartao, paddingHorizontal: 16 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 68, paddingVertical: 10 },
  dadosLinha: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  divisoria: { borderTopWidth: 1, borderTopColor: cor.divisoria },
  icone: { width: 40, height: 40, borderRadius: 20, backgroundColor: cor.saiuFundo, alignItems: 'center', justifyContent: 'center' },
  textosLinha: { flex: 1, gap: 2 },
  tituloLinha: { fontFamily: fonte.textoSemi, fontSize: 17, color: cor.musgo },
  detalheLinha: { fontFamily: fonte.texto, fontSize: 14, color: cor.textoSecundario },
  valorLinha: { fontFamily: fonte.textoForte, fontSize: 17, color: cor.negativo, fontVariant: ['tabular-nums'] },
});
