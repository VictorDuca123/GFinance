import { Href, Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { useBarraDeStatusEscura } from '../../src/hooks/useBarraDeStatusEscura';
import { BotaoVoltar } from '../../src/components/PecasOpcaoC';
import { FlatList, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge } from '../../src/components/Badge';
import { Button } from '../../src/components/Button';
import { EstadoErro, EstadoVazio, Esqueleto } from '../../src/components/EstadosLista';
import { IconClose, IconPlus, IconSearch } from '../../src/components/icons';
import { ListRow } from '../../src/components/ListRow';
import { colors, fonts, gutter, radius, shadow, touch } from '../../src/constants/theme';
import { useDebounce } from '../../src/hooks/useDebounce';
import { useScreenData } from '../../src/hooks/useScreenData';
import { fornecedoresApi } from '../../src/services/api';
import { Fornecedor } from '../../src/types';
import { formatCurrency } from '../../src/utils/format';
import { EntradaPorCirculo } from '../../src/components/EntradaPorCirculo';

/*
 * "Pagamentos" é só o nome na tela; rota, código e API continuam "fornecedores".
 * Cada linha mostra o total já pago ao fornecedor (soma das saídas). O "a pagar" do canvas
 * fica de fora: a API não tem valor devido a fornecedor.
 */

const LARGURA_LARGA = 900;
const LARGURA_ESTREITA = 600;

function PagamentosScreenConteudo() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  useBarraDeStatusEscura();
  const { width } = useWindowDimensions();
  const margem = width >= LARGURA_LARGA ? gutter.wide : width >= LARGURA_ESTREITA ? gutter.medium : gutter.narrow;
  const estreita = width < LARGURA_ESTREITA;

  const [busca, setBusca] = useState('');
  const termo = useDebounce(busca);
  const { data, loading, error, reload } = useScreenData(() => fornecedoresApi.listar(termo), [termo]);

  // "Quem vai fazer essa alteração?" aparece ao salvar o cadastro, não antes.
  const novo = () => router.push('/fornecedores/novo' as Href);
  const abrir = (f: Fornecedor) => router.push({ pathname: '/fornecedores/[id]', params: { id: String(f.id) } });

  return (
    <View style={styles.tela}>
      <Stack.Screen options={{ headerShown: false, title: 'Pagamentos' }} />

      <View style={[styles.conteudo, { paddingHorizontal: margem, paddingTop: insets.top + 24 }]}>
        <View style={styles.linhaTitulo}>
          <BotaoVoltar />
          <Text style={styles.titulo} accessibilityRole="header">Pagamentos</Text>
        </View>

        <View style={styles.linhaBusca}>
          <View style={styles.busca}>
            <IconSearch size={24} color={colors.muted} strokeWidth={2.2} />
            <TextInput
              value={busca}
              onChangeText={setBusca}
              placeholder="Buscar fornecedor pelo nome"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Buscar fornecedor pelo nome"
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
          <Button
            label="Novo pagamento"
            icon={(cor) => <IconPlus size={22} color={cor} strokeWidth={3} />}
            onPress={novo}
            hint="Cadastra um fornecedor"
            elevated
          />
        </View>

        <View style={styles.lista}>
          {loading && !data ? (
            <Esqueleto linhas={5} />
          ) : error ? (
            <EstadoErro mensagem={error} onRetry={reload} />
          ) : data && data.length === 0 ? (
            termo.trim() ? (
              <EstadoVazio
                titulo="Nenhum fornecedor encontrado"
                texto="Confira o nome digitado na busca."
                acao={{ rotulo: 'Limpar busca', onPress: () => setBusca('') }}
              />
            ) : (
              <EstadoVazio
                titulo="Nenhum fornecedor ainda"
                texto="Cadastre o primeiro fornecedor para começar."
                acao={{ rotulo: 'Cadastrar fornecedor', onPress: novo, icone: (cor) => <IconPlus size={22} color={cor} strokeWidth={3} /> }}
              />
            )
          ) : (
            <FlatList
              data={data ?? []}
              keyExtractor={(f) => String(f.id)}
              contentContainerStyle={[styles.itens, { paddingBottom: 24 + insets.bottom }]}
              keyboardShouldPersistTaps="handled"
              refreshing={loading && !!data}
              onRefresh={reload}
              renderItem={({ item }) => (
                <ListRow
                  label={`${item.nome}. ${item.totalPago > 0 ? `${formatCurrency(item.totalPago)} pago` : 'Nenhuma saída ainda'}`}
                  hint="Abre os detalhes do fornecedor"
                  onPress={() => abrir(item)}
                >
                  <Text style={[styles.nome, estreita && styles.nomeEmpilhado]} numberOfLines={2}>{item.nome}</Text>
                  {/* Selo do canvas: "R$ x pago" (soma das saídas). "A pagar" não existe na API. */}
                  {item.totalPago > 0
                    ? <Badge tipo="pago" valor={item.totalPago} />
                    : <Badge tipo="neutro" texto="Nenhuma saída ainda" />}
                </ListRow>
              )}
            />
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.bg },
  conteudo: { flex: 1, width: '100%', maxWidth: 1280, alignSelf: 'center', gap: 18 },
  linhaTitulo: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  titulo: { flex: 1, fontFamily: fonts.heavy, fontSize: 36, lineHeight: 42, letterSpacing: -0.7, color: colors.ink },

  linhaBusca: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 },
  busca: {
    flexGrow: 1, flexBasis: 320,
    flexDirection: 'row', alignItems: 'center', gap: 12,
    // 60 dp, a mesma altura do botão ao lado (igual à tela Clientes).
    minHeight: 60, borderRadius: radius.button, paddingHorizontal: 24,
    backgroundColor: colors.surface, ...shadow.floating,
  },
  campoBusca: { flex: 1, minHeight: touch, fontFamily: fonts.semibold, fontSize: 19, color: colors.ink },
  limpar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  limparPressionado: { backgroundColor: colors.pressedRow },

  lista: { flex: 1, marginTop: 6 },
  itens: { gap: 12, paddingTop: 4 },
  // Encolhe se faltar espaço (iPhone deitado, tela dividida no iPad); com espaço, fica nos 300 do canvas.
  nome: { width: 300, flexShrink: 1, fontFamily: fonts.bold, fontSize: 22, color: colors.ink },
  nomeEmpilhado: { width: '100%' },
});

/** Aberta pela transição em círculo da tela inicial: fade de entrada e de saída por cima do fundo musgo. */
export default function PagamentosScreen() {
  return (
    <EntradaPorCirculo>
      <PagamentosScreenConteudo />
    </EntradaPorCirculo>
  );
}
