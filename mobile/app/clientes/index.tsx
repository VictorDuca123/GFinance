import { Href, Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EstadoErro, EstadoVazio, Esqueleto } from '../../src/components/EstadosLista';
import { IconClose, IconPlus, IconSearch } from '../../src/components/icons';
import { Chip } from '../../src/components/PecasOpcaoC';
import { useBarraDeStatusEscura } from '../../src/hooks/useBarraDeStatusEscura';
import { useDebounce } from '../../src/hooks/useDebounce';
import { useEstiloEscala, usePressMotion } from '../../src/hooks/usePressMotion';
import { useScreenData } from '../../src/hooks/useScreenData';
import { clientesApi } from '../../src/services/api';
import { canto, cor, espacamentoTitulo, fonte, movimento, tamanho } from '../../src/theme/opcaoC';
import { Cliente } from '../../src/types';
import { formatCurrency, formatCurrencyCurto } from '../../src/utils/format';

/*
 * Clientes (novo visual): título grande, busca de 48, chips "Todos / Devendo / Em dia" com as contagens
 * e cartões coloridos (amarelo = falta pagar, verde = em dia). Mantém tudo o que havia antes:
 * busca pelo nome, filtro de quem deve, total pendente, "Novo cliente", puxar para atualizar e os estados vazios.
 * A busca continua no servidor; o filtro Devendo / Em dia é feito sobre a lista que voltou (para mostrar as contagens).
 */

type Filtro = 'todos' | 'devendo' | 'emDia';
const LARGURA_MAXIMA = 720;

export default function ClientesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  useBarraDeStatusEscura();

  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const termo = useDebounce(busca);

  const { data, loading, error, reload } = useScreenData(() => clientesApi.listar({ busca: termo }), [termo]);

  const todos = data?.itens ?? [];
  const devendo = todos.filter((c) => c.valorPendente > 0);
  const emDia = todos.filter((c) => c.valorPendente <= 0);
  const lista = filtro === 'devendo' ? devendo : filtro === 'emDia' ? emDia : todos;

  const novoCliente = () => router.push('/clientes/novo' as Href);
  const limparTudo = () => { setBusca(''); setFiltro('todos'); };
  const abrir = (c: Cliente) => router.push({ pathname: '/clientes/[id]', params: { id: String(c.id) } });

  // Sem resposta da API o total não mostra número (nem fica "carregando" para sempre).
  const total = data
    ? data.totalGeralPendente > 0 ? `${formatCurrencyCurto(data.totalGeralPendente)} a receber no total` : 'Ninguém devendo'
    : error ? 'Total pendente indisponível agora' : ' ';
  const totalFalado = data ? `Total pendente de todos os clientes: ${formatCurrency(data.totalGeralPendente)}` : total;

  const cabecalho = (
    <View style={styles.cabecalho}>
      <View style={styles.linhaTitulo}>
        <View style={styles.textosTitulo}>
          <Text style={styles.titulo} accessibilityRole="header">Clientes</Text>
          <Text style={styles.total} accessible accessibilityLabel={totalFalado}>{total}</Text>
        </View>
        <BotaoNovo onPress={novoCliente} />
      </View>

      <View style={styles.busca}>
        <IconSearch size={20} color={cor.textoSecundario} strokeWidth={2.2} />
        <TextInput
          value={busca}
          onChangeText={setBusca}
          placeholder="Buscar cliente"
          placeholderTextColor={cor.textoSecundario}
          accessibilityLabel="Buscar cliente pelo nome"
          returnKeyType="search"
          autoCorrect={false}
          maxLength={150}
          style={styles.campoBusca}
        />
        {!!busca && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Limpar busca"
            onPress={() => setBusca('')}
            hitSlop={6}
            style={styles.limpar}
          >
            <IconClose size={18} color={cor.textoSecundario} strokeWidth={2.4} />
          </Pressable>
        )}
      </View>

      <View style={styles.filtros} accessibilityRole="radiogroup" accessibilityLabel="Filtrar clientes">
        <Chip rotulo={data ? `Todos ${todos.length}` : 'Todos'} selecionado={filtro === 'todos'} onPress={() => setFiltro('todos')} />
        <Chip rotulo={data ? `Devendo ${devendo.length}` : 'Devendo'} selecionado={filtro === 'devendo'} onPress={() => setFiltro('devendo')} />
        <Chip rotulo={data ? `Em dia ${emDia.length}` : 'Em dia'} selecionado={filtro === 'emDia'} onPress={() => setFiltro('emDia')} />
      </View>
    </View>
  );

  let vazio = null;
  if (loading && !data) vazio = <Esqueleto linhas={5} />;
  else if (error && !data) vazio = <EstadoErro mensagem={error} onRetry={reload} />;
  else if (data && lista.length === 0) {
    vazio = !termo.trim() && filtro === 'todos' ? (
      <EstadoVazio
        titulo="Nenhum cliente ainda"
        texto="Cadastre o primeiro cliente para começar a registrar entradas."
        acao={{ rotulo: 'Cadastrar cliente', onPress: novoCliente, icone: (c) => <IconPlus size={22} color={c} strokeWidth={3} /> }}
      />
    ) : termo.trim() ? (
      <EstadoVazio
        titulo="Nenhum cliente encontrado"
        texto={filtro === 'todos' ? 'Confira o nome digitado na busca.' : 'Ninguém com esse nome neste filtro. Confira o nome ou mostre todos.'}
        acao={{ rotulo: 'Limpar busca', onPress: limparTudo }}
      />
    ) : filtro === 'devendo' ? (
      <EstadoVazio titulo="Ninguém devendo" texto="Todos os clientes estão em dia." acao={{ rotulo: 'Mostrar todos', onPress: limparTudo }} />
    ) : (
      <EstadoVazio titulo="Ninguém em dia" texto="Todos os clientes têm algum valor pendente." acao={{ rotulo: 'Mostrar todos', onPress: limparTudo }} />
    );
  }

  return (
    <View style={styles.tela}>
      <Stack.Screen options={{ title: 'Clientes' }} />
      <FlatList
        data={vazio ? [] : lista}
        keyExtractor={(c) => String(c.id)}
        ListHeaderComponent={cabecalho}
        ListEmptyComponent={vazio ?? undefined}
        contentContainerStyle={[styles.conteudo, { paddingTop: insets.top + 12 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        // Puxar para baixo atualiza; o mesmo indicador aparece enquanto a busca nova carrega.
        refreshing={loading && !!data}
        onRefresh={reload}
        renderItem={({ item }) => <CartaoCliente cliente={item} onPress={() => abrir(item)} />}
      />
    </View>
  );
}

/** Cartão do cliente: amarelo se falta pagar (com o valor), verde se está em dia. Encolhe ao tocar. */
function CartaoCliente({ cliente, onPress }: { cliente: Cliente; onPress: () => void }) {
  const { onPressIn, onPressOut, progresso } = usePressMotion();
  const escala = useEstiloEscala(progresso, movimento.escalaToque);
  const deve = cliente.valorPendente > 0;
  const semEntrada = !deve && cliente.totalRecebido <= 0;
  const legenda = deve ? 'falta pagar' : semEntrada ? 'nenhuma entrada ainda' : 'tudo pago';
  const texto = deve ? cor.receberTexto : cor.entrouTexto;
  const falado = deve
    ? `${cliente.nome}. Falta pagar ${formatCurrency(cliente.valorPendente)}`
    : `${cliente.nome}. Em dia${semEntrada ? ', nenhuma entrada ainda' : `, ${formatCurrency(cliente.totalRecebido)} recebido`}`;
  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel={falado}
      accessibilityHint="Abre os detalhes do cliente"
    >
      <Animated.View style={[styles.cartao, { backgroundColor: deve ? cor.receberFundo : cor.entrouFundo }, escala]}>
        <View style={styles.textosCartao}>
          <Text style={[styles.nome, { color: texto }]} numberOfLines={2}>{cliente.nome}</Text>
          <Text style={[styles.legenda, { color: texto }]}>{legenda}</Text>
        </View>
        <Text style={[styles.valor, { color: texto }]} numberOfLines={1}>
          {deve ? formatCurrencyCurto(cliente.valorPendente) : 'Em dia'}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

function BotaoNovo({ onPress }: { onPress: () => void }) {
  const { onPressIn, onPressOut, progresso } = usePressMotion();
  const escala = useEstiloEscala(progresso, movimento.escalaToque);
  return (
    <Pressable onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} accessibilityRole="button" accessibilityLabel="Novo cliente">
      <Animated.View style={[styles.novo, escala]}>
        <IconPlus size={18} color={cor.sobreEscuro} strokeWidth={3} />
        <Text style={styles.textoNovo}>Novo</Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cor.fundo },
  conteudo: { width: '100%', maxWidth: LARGURA_MAXIMA, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 32, gap: 10 },

  cabecalho: { gap: 14, paddingBottom: 4 },
  linhaTitulo: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12 },
  textosTitulo: { flex: 1, gap: 2 },
  titulo: { fontFamily: fonte.tituloForte, fontSize: 40, lineHeight: 46, letterSpacing: espacamentoTitulo(40), color: cor.musgo },
  total: { fontFamily: fonte.textoSemi, fontSize: 15, color: cor.textoSecundario },
  novo: {
    minHeight: tamanho.toqueMinimo, borderRadius: canto.pilula, backgroundColor: cor.musgo,
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16,
  },
  textoNovo: { fontFamily: fonte.textoForte, fontSize: 15, color: cor.sobreEscuro },

  busca: {
    minHeight: tamanho.busca, borderRadius: canto.pilula, backgroundColor: cor.superficie,
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 18, paddingRight: 8,
  },
  campoBusca: { flex: 1, minHeight: tamanho.busca, fontFamily: fonte.textoMedio, fontSize: 16, color: cor.musgo },
  limpar: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: cor.tecla },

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
