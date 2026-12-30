import { Href, Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AvisoDesatualizado, EstadoErro, EstadoVazio, Esqueleto } from '../../src/components/EstadosLista';
import { IconPlus } from '../../src/components/icons';
import { ListaSuave } from '../../src/components/ListaSuave';
import { BotaoNovo, BotaoVoltar, CampoBusca, Chip } from '../../src/components/PecasOpcaoC';
import { useBarraDeStatusEscura } from '../../src/hooks/useBarraDeStatusEscura';
import { useDebounce } from '../../src/hooks/useDebounce';
import { useEstiloEscala, usePressMotion } from '../../src/hooks/usePressMotion';
import { useScreenData } from '../../src/hooks/useScreenData';
import { clientesApi } from '../../src/services/api';
import { canto, cor, espacamentoTitulo, fonte, movimento } from '../../src/theme/opcaoC';
import { Cliente } from '../../src/types';
import { filtrarPorNome } from '../../src/utils/busca';
import { formatCurrency, formatCurrencyCurto } from '../../src/utils/format';

/*
 * Clientes (novo visual): título grande, busca de 48, chips "Todos / Devendo / Em dia" com as contagens
 * e cartões coloridos (amarelo = falta pagar, verde = em dia). Mantém tudo o que havia antes:
 * busca pelo nome, filtro de quem deve, total pendente, "Novo cliente", puxar para atualizar e os estados vazios.
 * A lista vem inteira do servidor; a busca e o filtro Devendo / Em dia são feitos no aparelho, na hora.
 */

type Filtro = 'todos' | 'devendo' | 'emDia';
const LARGURA_MAXIMA = 720;

export default function ClientesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  useBarraDeStatusEscura();

  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const termo = useDebounce(busca, 160);

  const { data, loading, atualizando, error, reload } = useScreenData(() => clientesApi.listar(), []);

  const todos = filtrarPorNome(data?.itens ?? [], termo);
  const devendo = todos.filter((c) => c.valorPendente > 0);
  const emDia = todos.filter((c) => c.valorPendente <= 0);
  const lista = filtro === 'devendo' ? devendo : filtro === 'emDia' ? emDia : todos;

  const novoCliente = () => router.push('/clientes/novo' as Href);
  // Quem foi buscado e não existe: abre o cadastro já com o nome digitado.
  const cadastrarBuscado = () => router.push({ pathname: '/clientes/novo', params: { nome: termo.trim() } } as Href);
  const limparTudo = () => { setBusca(''); setFiltro('todos'); };
  const abrir = (c: Cliente) => router.push({ pathname: '/clientes/[id]', params: { id: String(c.id) } });

  const totalFalado = data ? `Total a receber de todos os clientes: ${formatCurrency(data.totalGeralPendente)}` : undefined;

  const cabecalho = (
    <View style={styles.cabecalho}>
      <View style={styles.linhaTopo}>
        <BotaoVoltar />
        <BotaoNovo onPress={novoCliente} rotuloAcessivel="Novo cliente" />
      </View>
      <View style={styles.linhaTitulo}>
        <Text style={styles.titulo} accessibilityRole="header">Clientes</Text>
        {!!data && (
          <View style={styles.resumo} accessible accessibilityLabel={totalFalado}>
            <Text style={styles.rotuloResumo}>a receber</Text>
            <Text style={styles.valorResumo}>{formatCurrencyCurto(data.totalGeralPendente)}</Text>
          </View>
        )}
      </View>

      <CampoBusca valor={busca} onMudar={setBusca} placeholder="Buscar cliente" rotuloAcessivel="Buscar cliente pelo nome" />

      <View style={styles.filtros} accessibilityRole="radiogroup" accessibilityLabel="Filtrar clientes">
        <Chip rotulo={data ? `Todos ${todos.length}` : 'Todos'} selecionado={filtro === 'todos'} onPress={() => setFiltro('todos')} />
        <Chip rotulo={data ? `Devendo ${devendo.length}` : 'Devendo'} selecionado={filtro === 'devendo'} onPress={() => setFiltro('devendo')} />
        <Chip rotulo={data ? `Em dia ${emDia.length}` : 'Em dia'} selecionado={filtro === 'emDia'} onPress={() => setFiltro('emDia')} />
      </View>
      {!!error && !!data && <AvisoDesatualizado />}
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
    ) : termo.trim() && todos.length === 0 ? (
      <EstadoVazio
        titulo="Nenhum cliente encontrado"
        texto={`“${termo.trim()}” não está na lista. Confira o nome ou cadastre agora.`}
        acao={{ rotulo: 'Cadastrar cliente', onPress: cadastrarBuscado, icone: (c) => <IconPlus size={22} color={c} strokeWidth={3} /> }}
        acaoSecundaria={{ rotulo: 'Limpar busca', onPress: limparTudo }}
      />
    ) : termo.trim() ? (
      // Existe, mas está em outro filtro: não sugere cadastrar de novo.
      <EstadoVazio
        titulo="Nenhum cliente neste filtro"
        texto="Há cliente com esse nome em outro filtro."
        acao={{ rotulo: 'Mostrar em todos', onPress: () => setFiltro('todos') }}
        acaoSecundaria={{ rotulo: 'Limpar busca', onPress: limparTudo }}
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
      <ListaSuave
        itens={lista}
        vazio={vazio}
        cabecalho={cabecalho}
        atualizando={atualizando}
        onAtualizar={reload}
        recuoIndicador={insets.top}
        estiloConteudo={[styles.conteudo, { paddingTop: insets.top + 12 }]}
        renderizar={(item) => <CartaoCliente cliente={item} onPress={() => abrir(item)} />}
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

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cor.fundo },
  conteudo: { width: '100%', maxWidth: LARGURA_MAXIMA, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 32, gap: 10 },

  cabecalho: { gap: 14, paddingBottom: 4 },
  linhaTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  linhaTitulo: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  titulo: { flex: 1, fontFamily: fonte.tituloForte, fontSize: 40, lineHeight: 46, letterSpacing: espacamentoTitulo(40), color: cor.musgo },
  resumo: { alignItems: 'flex-end', paddingBottom: 4 },
  rotuloResumo: { fontFamily: fonte.textoMedio, fontSize: 13, color: cor.textoSecundario },
  valorResumo: { fontFamily: fonte.tituloForte, fontSize: 24, letterSpacing: espacamentoTitulo(24), color: cor.receberTexto, fontVariant: ['tabular-nums'] },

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
