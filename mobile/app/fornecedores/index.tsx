import { Href, Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AvisoDesatualizado, EstadoErro, EstadoVazio, Esqueleto } from '../../src/components/EstadosLista';
import { IconPackage, IconPlus } from '../../src/components/icons';
import { ListaSuave } from '../../src/components/ListaSuave';
import { BotaoNovo, BotaoVoltar, CampoBusca, Chip } from '../../src/components/PecasOpcaoC';
import { useBarraDeStatusEscura } from '../../src/hooks/useBarraDeStatusEscura';
import { useDebounce } from '../../src/hooks/useDebounce';
import { useEstiloEscala, usePressMotion } from '../../src/hooks/usePressMotion';
import { useScreenData } from '../../src/hooks/useScreenData';
import { fornecedoresApi, relatoriosApi } from '../../src/services/api';
import { canto, cor, espacamentoTitulo, fonte, movimento } from '../../src/theme/opcaoC';
import { Fornecedor } from '../../src/types';
import { filtrarPorNome } from '../../src/utils/busca';
import { formatCurrency, formatCurrencyCurto, todayISO } from '../../src/utils/format';
import { NOMES_MESES } from '../../src/utils/relatorio';

/*
 * "Pagamentos" é o nome na tela; rota, código e API continuam "fornecedores".
 * Cartão rosado com o total já pago a cada fornecedor; quem ainda não recebeu nada fica branco.
 * No topo, o total que saiu no mês (mesmo número do Início e de Relatórios).
 */

type Filtro = 'todos' | 'com' | 'sem';
const LARGURA_MAXIMA = 720;

export default function PagamentosScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  useBarraDeStatusEscura();

  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const termo = useDebounce(busca, 160);
  // A lista vem inteira do servidor; a busca é feita no aparelho, na hora.
  const { data, loading, atualizando, error, reload } = useScreenData(() => fornecedoresApi.listar(), []);
  const mes = useScreenData(() => {
    const hoje = todayISO();
    return relatoriosApi.periodo(`${hoje.slice(0, 7)}-01`, hoje);
  }, []);

  const todos = filtrarPorNome(data ?? [], termo);
  const comPagamento = todos.filter((f) => f.totalPago > 0);
  const semPagamento = todos.filter((f) => f.totalPago <= 0);
  const lista = filtro === 'com' ? comPagamento : filtro === 'sem' ? semPagamento : todos;

  const novo = () => router.push('/fornecedores/novo' as Href);
  // Quem foi buscado e não existe: abre o cadastro já com o nome digitado.
  const cadastrarBuscado = () => router.push({ pathname: '/fornecedores/novo', params: { nome: termo.trim() } } as Href);
  const limparTudo = () => { setBusca(''); setFiltro('todos'); };
  const abrir = (f: Fornecedor) => router.push({ pathname: '/fornecedores/[id]', params: { id: String(f.id) } });

  const nomeDoMes = NOMES_MESES[new Date().getMonth()].toLowerCase();
  const recarregar = () => { reload(); mes.reload(); };

  const cabecalho = (
    <View style={styles.cabecalho}>
      <View style={styles.linhaTopo}>
        <BotaoVoltar />
        <BotaoNovo onPress={novo} rotuloAcessivel="Novo fornecedor" />
      </View>
      <View style={styles.linhaTitulo}>
        <Text style={styles.titulo} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>Pagamentos</Text>
        {!!mes.data && (
          <View style={styles.resumo} accessible accessibilityLabel={`Pago em ${nomeDoMes}: ${formatCurrency(mes.data.totalSaidas)}`}>
            <Text style={styles.rotuloResumo}>pago em{'\n'}{nomeDoMes}</Text>
            <Text style={styles.valorResumo}>{formatCurrencyCurto(mes.data.totalSaidas)}</Text>
          </View>
        )}
      </View>

      <CampoBusca valor={busca} onMudar={setBusca} placeholder="Buscar fornecedor" rotuloAcessivel="Buscar fornecedor pelo nome" />

      <View style={styles.filtros} accessibilityRole="radiogroup" accessibilityLabel="Filtrar fornecedores">
        <Chip rotulo={data ? `Todos ${todos.length}` : 'Todos'} selecionado={filtro === 'todos'} onPress={() => setFiltro('todos')} />
        <Chip rotulo={data ? `Com pagamentos ${comPagamento.length}` : 'Com pagamentos'} selecionado={filtro === 'com'} onPress={() => setFiltro('com')} />
        <Chip rotulo={data ? `Sem pagamentos ${semPagamento.length}` : 'Sem pagamentos'} selecionado={filtro === 'sem'} onPress={() => setFiltro('sem')} />
      </View>
      {!!error && !!data && <AvisoDesatualizado />}
    </View>
  );

  let vazio = null;
  if (loading && !data) vazio = <Esqueleto linhas={4} />;
  else if (error && !data) vazio = <EstadoErro mensagem={error} onRetry={recarregar} />;
  else if (data && lista.length === 0) {
    vazio = !termo.trim() && filtro === 'todos' ? (
      <EstadoVazio
        Icone={IconPackage}
        titulo="Nenhum fornecedor ainda"
        texto="Cadastre o primeiro fornecedor para registrar o que você paga."
        acao={{ rotulo: 'Cadastrar fornecedor', onPress: novo, icone: (c) => <IconPlus size={22} color={c} strokeWidth={3} /> }}
      />
    ) : termo.trim() && todos.length === 0 ? (
      <EstadoVazio
        Icone={IconPackage}
        titulo="Nenhum fornecedor encontrado"
        texto={`“${termo.trim()}” não está na lista. Confira o nome ou cadastre agora.`}
        acao={{ rotulo: 'Cadastrar fornecedor', onPress: cadastrarBuscado, icone: (c) => <IconPlus size={22} color={c} strokeWidth={3} /> }}
        acaoSecundaria={{ rotulo: 'Limpar busca', onPress: limparTudo }}
      />
    ) : termo.trim() ? (
      // Existe, mas está em outro filtro: não sugere cadastrar de novo.
      <EstadoVazio
        Icone={IconPackage}
        titulo="Nenhum fornecedor neste filtro"
        texto="Há fornecedor com esse nome em outro filtro."
        acao={{ rotulo: 'Mostrar em todos', onPress: () => setFiltro('todos') }}
        acaoSecundaria={{ rotulo: 'Limpar busca', onPress: limparTudo }}
      />
    ) : (
      <EstadoVazio
        Icone={IconPackage}
        titulo={filtro === 'com' ? 'Nenhum pagamento ainda' : 'Todos já receberam'}
        texto={filtro === 'com' ? 'Quando você registrar uma saída, o fornecedor aparece aqui.' : 'Todos os fornecedores têm algum pagamento.'}
        acao={{ rotulo: 'Mostrar todos', onPress: limparTudo }}
      />
    );
  }

  return (
    <View style={styles.tela}>
      <Stack.Screen options={{ headerShown: false, title: 'Pagamentos' }} />
      <ListaSuave
        itens={lista}
        vazio={vazio}
        cabecalho={cabecalho}
        atualizando={atualizando}
        onAtualizar={recarregar}
        recuoIndicador={insets.top}
        estiloConteudo={[styles.conteudo, { paddingTop: insets.top + 12 }]}
        renderizar={(item) => <CartaoFornecedor fornecedor={item} onPress={() => abrir(item)} />}
      />
    </View>
  );
}

function CartaoFornecedor({ fornecedor, onPress }: { fornecedor: Fornecedor; onPress: () => void }) {
  const { onPressIn, onPressOut, progresso } = usePressMotion();
  const escala = useEstiloEscala(progresso, movimento.escalaToque);
  const pago = fornecedor.totalPago > 0;
  const texto = pago ? cor.saiuTexto : cor.musgo;
  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel={`${fornecedor.nome}. ${pago ? `${formatCurrency(fornecedor.totalPago)} pago no total` : 'Sem pagamentos ainda'}`}
      accessibilityHint="Abre os detalhes do fornecedor"
    >
      <Animated.View style={[styles.cartao, { backgroundColor: pago ? cor.saiuFundo : cor.superficie }, escala]}>
        <View style={styles.textosCartao}>
          <Text style={[styles.nome, { color: texto }]} numberOfLines={2}>{fornecedor.nome}</Text>
          <Text style={[styles.legenda, { color: texto }]}>{pago ? 'total pago' : 'sem pagamentos ainda'}</Text>
        </View>
        <Text style={[styles.valor, { color: texto }]} numberOfLines={1}>{formatCurrencyCurto(fornecedor.totalPago)}</Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cor.fundo },
  conteudo: { width: '100%', maxWidth: LARGURA_MAXIMA, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 32, gap: 10 },

  cabecalho: { gap: 14, paddingBottom: 4 },
  linhaTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  linhaTitulo: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  titulo: { flex: 1, fontFamily: fonte.tituloForte, fontSize: 40, lineHeight: 46, letterSpacing: espacamentoTitulo(40), color: cor.musgo },
  resumo: { alignItems: 'flex-end', paddingBottom: 4 },
  rotuloResumo: { fontFamily: fonte.textoMedio, fontSize: 13, lineHeight: 15, color: cor.textoSecundario, textAlign: 'right' },
  valorResumo: { fontFamily: fonte.tituloForte, fontSize: 24, letterSpacing: espacamentoTitulo(24), color: cor.saiuTexto, fontVariant: ['tabular-nums'] },

  filtros: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

  cartao: {
    borderRadius: canto.cartao, paddingVertical: 16, paddingHorizontal: 20, minHeight: 76,
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  textosCartao: { flex: 1, gap: 2 },
  nome: { fontFamily: fonte.textoForte, fontSize: 17 },
  legenda: { fontFamily: fonte.textoMedio, fontSize: 15, opacity: 0.8 },
  valor: { fontFamily: fonte.tituloForte, fontSize: 24, letterSpacing: espacamentoTitulo(24), fontVariant: ['tabular-nums'] },
});
