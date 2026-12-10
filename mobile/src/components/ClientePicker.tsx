import { Ref, useImperativeHandle, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts, radius, shadow, touch } from '../constants/theme';
import { useDebounce } from '../hooks/useDebounce';
import { useScreenData } from '../hooks/useScreenData';
import { clientesApi } from '../services/api';
import { Cliente } from '../types';
import { formatCurrency } from '../utils/format';
import { Badge } from './Badge';
import { Button } from './Button';
import { Chip } from './PecasOpcaoC';
import { EstadoErro, EstadoVazio, Esqueleto } from './EstadosLista';
import { IconChevronDown, IconUser, IconSearch, IconWarning } from './icons';

interface Props {
  selecionado: Cliente | null;
  onSelect: (cliente: Cliente) => void;
  erro?: string | null;
  /** 'chip': gatilho em pílula do novo visual (o erro fica a cargo da tela). */
  aparencia?: 'campo' | 'chip';
  /** Permite à tela abrir a lista (ex.: ao tocar no texto "Escolha o cliente"). */
  controle?: Ref<{ abrir: () => void }>;
  /**
   * Quando informado, mostra ao lado do nome quanto o cliente deve (selo amarelo, não clicável).
   * A tela passa o valor já atualizado com o que está sendo digitado.
   */
  pendente?: number | null;
}

/** Campo "Cliente": abre uma lista com busca para escolher o cliente do lançamento. */
export function ClientePicker({ selecionado, onSelect, erro, aparencia = 'campo', pendente, controle }: Props) {
  const [aberto, setAberto] = useState(false);
  useImperativeHandle(controle, () => ({ abrir: () => setAberto(true) }), []);
  const [busca, setBusca] = useState('');
  const termo = useDebounce(busca);
  const { data, loading, error, reload } = useScreenData(
    async () => (aberto ? await clientesApi.listar({ busca: termo }) : null),
    [aberto, termo],
  );

  function escolher(cliente: Cliente) {
    onSelect(cliente);
    setAberto(false);
    setBusca('');
  }

  return (
    <View style={aparencia === 'chip' ? undefined : styles.bloco}>
      {aparencia === 'chip' ? (
        <Chip
          rotulo={selecionado ? selecionado.nome : 'Escolher cliente'}
          rotuloAcessivel={selecionado ? `Cliente: ${selecionado.nome}. Toque para trocar` : 'Escolher cliente'}
          dica={erro ?? undefined}
          icone={(c) => <IconUser size={16} color={c} strokeWidth={2.2} />}
          erro={!!erro}
          destaque={!selecionado}
          onPress={() => setAberto(true)}
        />
      ) : (
        <>
        <Text style={styles.rotulo}>Cliente</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={selecionado ? `Cliente: ${selecionado.nome}. Toque para trocar` : 'Selecionar cliente'}
          accessibilityHint={erro ?? undefined}
          onPress={() => setAberto(true)}
          style={({ pressed }) => [styles.campo, !!erro && styles.campoErro, pressed && styles.campoPressionado]}
        >
          <Text style={[styles.valor, !selecionado && styles.valorVazio]} numberOfLines={1}>
            {selecionado ? selecionado.nome : 'Toque para escolher o cliente'}
          </Text>
          {selecionado && pendente != null && (
            <View
              style={[styles.deve, pendente <= 0 && styles.emDia]}
              accessible
              accessibilityLiveRegion="polite"
              accessibilityLabel={pendente > 0 ? `Deve ${formatCurrency(pendente)}` : 'Em dia, sem valor pendente'}
            >
              <Text style={[styles.textoDeve, pendente <= 0 && styles.textoEmDia]} numberOfLines={1}>
                {pendente > 0 ? `deve ${formatCurrency(pendente)}` : 'em dia'}
              </Text>
            </View>
          )}
          <IconChevronDown size={26} color={colors.action} strokeWidth={2.6} />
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
            <Text style={styles.tituloModal} accessibilityRole="header">Escolher cliente</Text>
            <View style={styles.busca}>
              <IconSearch size={24} color={colors.muted} />
              <TextInput
                value={busca}
                onChangeText={setBusca}
                placeholder="Buscar cliente pelo nome"
                placeholderTextColor={colors.muted}
                accessibilityLabel="Buscar cliente pelo nome"
                autoCorrect={false}
                style={styles.campoBusca}
              />
            </View>
            <View style={styles.lista}>
              {loading && !data ? (
                <Esqueleto linhas={4} />
              ) : error ? (
                <EstadoErro mensagem={error} onRetry={reload} />
              ) : data && data.itens.length === 0 ? (
                <EstadoVazio
                  titulo={busca.trim() ? 'Nenhum cliente encontrado' : 'Nenhum cliente ainda'}
                  texto={busca.trim() ? 'Confira o nome digitado na busca.' : 'Cadastre o cliente em Clientes antes de registrar a entrada.'}
                />
              ) : (
                <FlatList
                  data={data?.itens ?? []}
                  keyExtractor={(c) => String(c.id)}
                  contentContainerStyle={styles.itens}
                  keyboardShouldPersistTaps="handled"
                  renderItem={({ item }) => (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${item.nome}. ${item.valorPendente > 0 ? `Pendente: ${formatCurrency(item.valorPendente)}` : 'Em dia'}`}
                      onPress={() => escolher(item)}
                      style={({ pressed }) => [styles.linha, pressed && styles.linhaPressionada]}
                    >
                      <Text style={styles.nome} numberOfLines={2}>{item.nome}</Text>
                      {item.valorPendente > 0
                        ? <Badge tipo="pendente" valor={item.valorPendente} />
                        : <Badge tipo="neutro" texto="Em dia" />}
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
  campoPressionado: { borderColor: colors.moss, backgroundColor: colors.tintSoft },
  campoErro: { borderWidth: 3, borderColor: colors.error, paddingLeft: 21 },
  valor: { flex: 1, fontFamily: fonts.semibold, fontSize: 20, color: colors.ink },
  valorVazio: { color: colors.muted },
  deve: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: radius.chip, backgroundColor: colors.pendingBg },
  emDia: { backgroundColor: colors.tint },
  textoDeve: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink, fontVariant: ['tabular-nums'] },
  textoEmDia: { color: colors.action },
  erro: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  textoErro: { flex: 1, fontFamily: fonts.bold, fontSize: 16, color: colors.error },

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
  // Mesmo "escurecer o fundo" das linhas de lista.
  linhaPressionada: { backgroundColor: colors.pressedRow },
  nome: { flex: 1, fontFamily: fonts.bold, fontSize: 20, color: colors.ink },
});
