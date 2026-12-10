import { Ref, useImperativeHandle, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts, radius, shadow, touch } from '../constants/theme';
import { useDebounce } from '../hooks/useDebounce';
import { useScreenData } from '../hooks/useScreenData';
import { fornecedoresApi } from '../services/api';
import { Fornecedor } from '../types';
import { formatCurrency } from '../utils/format';
import { Badge } from './Badge';
import { Button } from './Button';
import { Chip } from './PecasOpcaoC';
import { EstadoErro, EstadoVazio, Esqueleto } from './EstadosLista';
import { IconChevronDown, IconPackage, IconSearch, IconWarning } from './icons';

interface Props {
  selecionado: Fornecedor | null;
  onSelect: (fornecedor: Fornecedor) => void;
  /** Erro do campo (ex.: vindo do servidor); aparece abaixo, com ícone. */
  erro?: string | null;
  /** 'chip': gatilho em pílula do novo visual (o erro fica a cargo da tela). */
  aparencia?: 'campo' | 'chip';
  /** Permite à tela abrir a lista (ex.: ao tocar no texto "Escolha o cliente"). */
  controle?: Ref<{ abrir: () => void }>;
}

/**
 * Campo "Fornecedor" da saída (canvas, tela 9): abre a lista dos fornecedores cadastrados em Pagamentos,
 * com busca. Mesmo formato do campo "Cliente" da entrada.
 */
export function FornecedorPicker({ selecionado, onSelect, erro, aparencia = 'campo', controle }: Props) {
  const [aberto, setAberto] = useState(false);
  useImperativeHandle(controle, () => ({ abrir: () => setAberto(true) }), []);
  const [busca, setBusca] = useState('');
  const termo = useDebounce(busca);
  const { data, loading, error, reload } = useScreenData(
    async () => (aberto ? await fornecedoresApi.listar(termo) : null),
    [aberto, termo],
  );

  function escolher(f: Fornecedor) {
    onSelect(f);
    setAberto(false);
    setBusca('');
  }

  return (
    <View style={aparencia === 'chip' ? undefined : styles.bloco}>
      {aparencia === 'chip' ? (
        <Chip
          rotulo={selecionado ? selecionado.nome : 'Escolher fornecedor'}
          rotuloAcessivel={selecionado ? `Fornecedor: ${selecionado.nome}. Toque para trocar` : 'Escolher fornecedor'}
          dica={erro ?? undefined}
          icone={(c) => <IconPackage size={16} color={c} strokeWidth={2.2} />}
          erro={!!erro}
          destaque={!selecionado}
          onPress={() => setAberto(true)}
        />
      ) : (
        <>
        <Text style={styles.rotulo}>Fornecedor</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={selecionado ? `Fornecedor: ${selecionado.nome}. Toque para trocar` : 'Selecionar fornecedor'}
          accessibilityHint={erro ?? undefined}
          onPress={() => setAberto(true)}
          style={({ pressed }) => [styles.campo, !!erro && styles.campoErro, pressed && styles.campoPressionado]}
        >
          <Text style={[styles.valor, !selecionado && styles.valorVazio]} numberOfLines={1}>
            {selecionado ? selecionado.nome : 'Toque para escolher o fornecedor'}
          </Text>
          <IconChevronDown size={26} color={colors.red} strokeWidth={2.6} />
        </Pressable>
        {!!erro && (
          <View style={styles.erro} accessibilityRole="alert">
            <IconWarning size={20} color={colors.error} strokeWidth={2.2} />
            <Text style={styles.textoErro}>{erro}</Text>
          </View>
        )}
        </>
      )}
      <Modal visible={aberto} animationType="slide" onRequestClose={() => setAberto(false)}>
        <SafeAreaView style={styles.modal}>
          <View style={styles.conteudoModal}>
            <Text style={styles.tituloModal} accessibilityRole="header">Escolher fornecedor</Text>
            <View style={styles.busca}>
              <IconSearch size={24} color={colors.muted} />
              <TextInput
                value={busca}
                onChangeText={setBusca}
                placeholder="Buscar fornecedor pelo nome"
                placeholderTextColor={colors.muted}
                accessibilityLabel="Buscar fornecedor pelo nome"
                autoCorrect={false}
                style={styles.campoBusca}
              />
            </View>
            <View style={styles.lista}>
              {loading && !data ? (
                <Esqueleto linhas={4} />
              ) : error ? (
                <EstadoErro mensagem={error} onRetry={reload} />
              ) : data && data.length === 0 ? (
                <EstadoVazio
                  titulo={busca.trim() ? 'Nenhum fornecedor encontrado' : 'Nenhum fornecedor ainda'}
                  texto={busca.trim() ? 'Confira o nome digitado na busca.' : 'Cadastre o fornecedor em Pagamentos antes de registrar a saída.'}
                />
              ) : (
                <FlatList
                  data={data ?? []}
                  keyExtractor={(f) => String(f.id)}
                  contentContainerStyle={styles.itens}
                  keyboardShouldPersistTaps="handled"
                  renderItem={({ item }) => (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${item.nome}. ${item.totalPago > 0 ? `Já pago: ${formatCurrency(item.totalPago)}` : 'Nenhuma saída ainda'}`}
                      onPress={() => escolher(item)}
                      style={({ pressed }) => [styles.linha, pressed && styles.linhaPressionada]}
                    >
                      <Text style={styles.nome} numberOfLines={2}>{item.nome}</Text>
                      {item.totalPago > 0
                        ? <Badge tipo="pago" valor={item.totalPago} />
                        : <Badge tipo="neutro" texto="Nenhuma saída ainda" />}
                    </Pressable>
                  )}
                />
              )}
            </View>
            <Button label="Cancelar" variant="ghost" onPress={() => setAberto(false)} />
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  bloco: { gap: 8 },
  rotulo: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted },
  campo: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    minHeight: touch, paddingLeft: 22, paddingRight: 18,
    borderRadius: radius.field, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.surface,
  },
  campoPressionado: { borderColor: colors.red, backgroundColor: colors.redTintSoft },
  campoErro: { borderWidth: 3, borderColor: colors.error, paddingLeft: 21 },
  erro: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  textoErro: { flex: 1, fontFamily: fonts.bold, fontSize: 16, color: colors.error },
  valor: { flex: 1, fontFamily: fonts.semibold, fontSize: 20, color: colors.ink },
  valorVazio: { color: colors.muted },

  modal: { flex: 1, backgroundColor: colors.bg },
  conteudoModal: { flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center', padding: 24, gap: 16 },
  tituloModal: { fontFamily: fonts.heavy, fontSize: 28, color: colors.ink },
  busca: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    minHeight: touch, borderRadius: radius.field, paddingHorizontal: 20,
    backgroundColor: colors.surface, ...shadow.card,
  },
  campoBusca: { flex: 1, minHeight: touch, fontFamily: fonts.semibold, fontSize: 18, color: colors.ink },
  lista: { flex: 1 },
  itens: { gap: 12, paddingVertical: 4 },
  linha: {
    flexDirection: 'row', alignItems: 'center', gap: 16,
    minHeight: 76, borderRadius: radius.row, paddingHorizontal: 22, paddingVertical: 12,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft,
  },
  linhaPressionada: { backgroundColor: colors.pressedRow },
  nome: { flex: 1, fontFamily: fonts.bold, fontSize: 20, color: colors.ink },
});
