import { Href, Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '../../src/components/BackButton';
import { Badge } from '../../src/components/Badge';
import { Button } from '../../src/components/Button';
import { EstadoErro, EstadoVazio, Esqueleto } from '../../src/components/EstadosLista';
import { FilterChip } from '../../src/components/FilterChip';
import { FundoMusgo } from '../../src/components/FundoMusgo';
import { IconClose, IconPlus, IconSearch } from '../../src/components/icons';
import { ListRow } from '../../src/components/ListRow';
import { colors, fonts, gutter, radius, shadow, touch } from '../../src/constants/theme';
import { useDebounce } from '../../src/hooks/useDebounce';
import { useScreenData } from '../../src/hooks/useScreenData';
import { clientesApi } from '../../src/services/api';
import { Cliente } from '../../src/types';
import { formatCurrency } from '../../src/utils/format';
import { EntradaPorCirculo } from '../../src/components/EntradaPorCirculo';

const LARGURA_LARGA = 900;
const LARGURA_ESTREITA = 600; // abaixo disso o nome fica em cima dos selos

function ClientesScreenConteudo() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const margem = width >= LARGURA_LARGA ? gutter.wide : width >= LARGURA_ESTREITA ? gutter.medium : gutter.narrow;
  const estreita = width < LARGURA_ESTREITA;

  const [busca, setBusca] = useState('');
  const [somentePendentes, setSomentePendentes] = useState(false);
  const termo = useDebounce(busca);

  const { data, loading, error, reload } = useScreenData(
    () => clientesApi.listar({ busca: termo, somentePendentes }),
    [termo, somentePendentes],
  );

  // Sem busca e sem filtro, lista vazia quer dizer que ainda não há nenhum cliente cadastrado.
  const semFiltro = !termo.trim() && !somentePendentes;
  // "Quem vai fazer essa alteração?" aparece ao salvar o cadastro, não antes.
  const novoCliente = () => router.push('/clientes/novo' as Href);
  const limparTudo = () => {
    setBusca('');
    setSomentePendentes(false);
  };
  // Sem resposta da API o total não mostra número (nem fica "carregando" para sempre).
  const totalVisivel = data ? formatCurrency(data.totalGeralPendente) : error ? 'Indisponível' : '…';
  const totalFalado = data
    ? `Total pendente de todos os clientes: ${formatCurrency(data.totalGeralPendente)}`
    : error ? 'Total pendente indisponível agora' : 'Carregando o total pendente';
  const abrir = (c: Cliente) => router.push({ pathname: '/clientes/[id]', params: { id: String(c.id) } });

  return (
    <View style={styles.tela}>
      <Stack.Screen options={{ headerShown: false, title: 'Clientes' }} />
      <FundoMusgo />

      <View style={[styles.conteudo, { paddingHorizontal: margem, paddingTop: insets.top + 24 }]}>
        <View style={styles.linhaTitulo}>
          <BackButton />
          <Text style={styles.titulo} accessibilityRole="header">Clientes</Text>
        </View>

        <View style={styles.linhaBusca}>
          <View style={styles.busca}>
            <IconSearch size={24} color={colors.muted} strokeWidth={2.2} />
            <TextInput
              value={busca}
              onChangeText={setBusca}
              placeholder="Buscar cliente pelo nome"
              // O texto de exemplo é o único rótulo visível da busca: usa muted para ter contraste de leitura.
              placeholderTextColor={colors.muted}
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
                hitSlop={8}
                style={({ pressed }) => [styles.limpar, pressed && styles.limparPressionado]}
              >
                <IconClose size={22} color={colors.muted} strokeWidth={2.4} />
              </Pressable>
            )}
          </View>
          <View style={styles.novo}>
            <Button
              label="Novo cliente"
              icon={(cor) => <IconPlus size={22} color={cor} strokeWidth={3} />}
              onPress={novoCliente}
              elevated
            />
          </View>
        </View>

        <View style={styles.linhaFiltros}>
          <View style={styles.filtros} accessibilityRole="radiogroup" accessibilityLabel="Filtrar clientes">
            <FilterChip rotulo="Todos" ativo={!somentePendentes} onPress={() => setSomentePendentes(false)} />
            <FilterChip rotulo="Só com valor pendente" ativo={somentePendentes} onPress={() => setSomentePendentes(true)} />
          </View>
          <View style={styles.total} accessible accessibilityLabel={totalFalado}>
            <Text style={styles.rotuloTotal}>Total pendente</Text>
            <Text style={[styles.valorTotal, !data && styles.valorSemDado]}>{totalVisivel}</Text>
          </View>
        </View>

        <View style={styles.lista}>
          {loading && !data ? (
            <Esqueleto linhas={5} />
          ) : error ? (
            <EstadoErro mensagem={error} onRetry={reload} />
          ) : data && data.itens.length === 0 ? (
            semFiltro ? (
              <EstadoVazio
                titulo="Nenhum cliente ainda"
                texto="Cadastre o primeiro cliente para começar a registrar entradas."
                acao={{
                  rotulo: 'Cadastrar cliente',
                  onPress: novoCliente,
                  icone: (cor) => <IconPlus size={22} color={cor} strokeWidth={3} />,
                }}
              />
            ) : termo.trim() ? (
              <EstadoVazio
                titulo="Nenhum cliente encontrado"
                texto={somentePendentes
                  ? 'Nenhum cliente com valor pendente tem esse nome. Confira o nome ou mostre todos.'
                  : 'Confira o nome digitado na busca.'}
                acao={{ rotulo: 'Limpar busca', onPress: limparTudo }}
              />
            ) : (
              <EstadoVazio
                titulo="Nenhum cliente com valor pendente"
                texto="Todos os clientes estão em dia."
                acao={{ rotulo: 'Mostrar todos', onPress: limparTudo }}
              />
            )
          ) : (
            <FlatList
              data={data?.itens ?? []}
              keyExtractor={(c) => String(c.id)}
              contentContainerStyle={[styles.itens, { paddingBottom: 24 + insets.bottom }]}
              keyboardShouldPersistTaps="handled"
              // Puxar para baixo atualiza; o mesmo indicador aparece enquanto a busca nova carrega.
              refreshing={loading && !!data}
              onRefresh={reload}
              renderItem={({ item }) => <LinhaCliente cliente={item} empilhar={estreita} onPress={() => abrir(item)} />}
            />
          )}
        </View>
      </View>
    </View>
  );
}

/** Linha do canvas: nome numa coluna de 300 dp e, ao lado, os selos "recebido" e "pendente" empilhados. */
function LinhaCliente({ cliente, empilhar, onPress }: { cliente: Cliente; empilhar: boolean; onPress: () => void }) {
  const recebido = cliente.totalRecebido > 0;
  const pendente = cliente.valorPendente > 0;
  const partes = [
    recebido && `${formatCurrency(cliente.totalRecebido)} recebido`,
    pendente && `${formatCurrency(cliente.valorPendente)} pendente`,
    !recebido && !pendente && 'Nenhuma entrada ainda',
  ].filter(Boolean);

  return (
    <ListRow label={`${cliente.nome}. ${partes.join(', ')}`} hint="Abre os detalhes do cliente" onPress={onPress}>
      <Text style={[styles.nome, empilhar && styles.nomeEmpilhado]} numberOfLines={2}>{cliente.nome}</Text>
      <View style={styles.selos}>
        {recebido && <Badge tipo="recebido" valor={cliente.totalRecebido} />}
        {pendente && <Badge tipo="pendente" valor={cliente.valorPendente} />}
        {!recebido && !pendente && <Badge tipo="neutro" texto="Nenhuma entrada ainda" />}
      </View>
    </ListRow>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.forest },
  conteudo: { flex: 1, width: '100%', maxWidth: 1280, alignSelf: 'center', gap: 18 },

  linhaTitulo: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  titulo: { flex: 1, fontFamily: fonts.heavy, fontSize: 32, color: colors.onDark },

  linhaBusca: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 },
  busca: {
    flexGrow: 1, flexBasis: 320,
    flexDirection: 'row', alignItems: 'center', gap: 12,
    // 60 dp, a mesma altura do botão "Novo cliente" ao lado (o canvas usa 56 nos dois).
    minHeight: 60, borderRadius: radius.button, paddingHorizontal: 24,
    backgroundColor: colors.surface, ...shadow.floating,
  },
  campoBusca: { flex: 1, minHeight: touch, fontFamily: fonts.semibold, fontSize: 19, color: colors.ink },
  // 40 dp visíveis + 8 dp de folga em volta = 56 dp de área de toque.
  limpar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  limparPressionado: { backgroundColor: colors.pressedRow },
  novo: { flexShrink: 0 },

  linhaFiltros: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 6 },
  filtros: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  total: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rotuloTotal: { fontFamily: fonts.bold, fontSize: 16, color: colors.onDark },
  valorTotal: {
    fontFamily: fonts.heavy, fontSize: 18, color: colors.ink, fontVariant: ['tabular-nums'],
    backgroundColor: colors.pendingBg, borderRadius: 18, paddingVertical: 4, paddingHorizontal: 12, overflow: 'hidden',
  },
  valorSemDado: { fontFamily: fonts.semibold, fontSize: 16, backgroundColor: colors.glassLight, color: colors.onDark },

  lista: { flex: 1, marginTop: 6 },
  itens: { gap: 12, paddingTop: 4 },
  // Encolhe se faltar espaço (iPhone deitado, tela dividida no iPad); com espaço, fica nos 300 do canvas.
  nome: { width: 300, flexShrink: 1, fontFamily: fonts.bold, fontSize: 22, color: colors.ink },
  nomeEmpilhado: { width: '100%' },
  selos: { gap: 6, alignItems: 'flex-start' },
});

/** Aberta pela transição em círculo da tela inicial: fade de entrada e de saída por cima do fundo musgo. */
export default function ClientesScreen() {
  return (
    <EntradaPorCirculo>
      <ClientesScreenConteudo />
    </EntradaPorCirculo>
  );
}
