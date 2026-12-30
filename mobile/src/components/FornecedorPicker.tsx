import { Href, useRouter } from 'expo-router';
import { Ref, useImperativeHandle, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDebounce } from '../hooks/useDebounce';
import { useScreenData } from '../hooks/useScreenData';
import { fornecedoresApi } from '../services/api';
import { canto, cor, espacamentoTitulo, fonte } from '../theme/opcaoC';
import { Fornecedor } from '../types';
import { filtrarPorNome } from '../utils/busca';
import { formatCurrency, formatCurrencyCurto } from '../utils/format';
import { EstadoErro, EstadoVazio, Esqueleto } from './EstadosLista';
import { IconChevronRight, IconPackage, IconPlus } from './icons';
import { ListaSuave } from './ListaSuave';
import { CampoBusca, Chip } from './PecasOpcaoC';

interface Props {
  selecionado: Fornecedor | null;
  onSelect: (fornecedor: Fornecedor) => void;
  /** Erro vindo do servidor: contorna o chip (o texto fica a cargo da tela). */
  erro?: string | null;
  /** Permite à tela abrir a lista (ao tocar no texto "Escolha o fornecedor"). */
  controle?: Ref<{ abrir: () => void }>;
}

/** Chip "Fornecedor" da saída: abre uma folha com a lista dos fornecedores cadastrados em Pagamentos, com busca. */
export function FornecedorPicker({ selecionado, onSelect, erro, controle }: Props) {
  const [aberto, setAberto] = useState(false);
  useImperativeHandle(controle, () => ({ abrir: () => setAberto(true) }), []);
  const router = useRouter();
  const fechar = () => setAberto(false);
  // Fecha a folha antes: o cadastro abre por cima da saída, que continua preenchida.
  const cadastrar = (nome: string) => {
    fechar();
    router.push({ pathname: '/fornecedores/novo', params: nome ? { nome } : {} } as Href);
  };

  return (
    <View>
      <Chip
        rotulo={selecionado ? selecionado.nome : 'Escolher fornecedor'}
        rotuloAcessivel={selecionado ? `Fornecedor: ${selecionado.nome}. Toque para trocar` : 'Escolher fornecedor'}
        dica={erro ?? undefined}
        icone={(c) => <IconPackage size={16} color={c} strokeWidth={2.2} />}
        erro={!!erro}
        destaque={!selecionado}
        onPress={() => setAberto(true)}
      />
      {/* No iPhone, folha do sistema: dá para fechar arrastando para baixo. */}
      <Modal visible={aberto} animationType="slide" presentationStyle="pageSheet" onRequestClose={fechar}>
        <ListaDeFornecedores onFechar={fechar} onCadastrar={cadastrar} onEscolher={(f) => { onSelect(f); fechar(); }} />
      </Modal>
    </View>
  );
}

/** Conteúdo da folha: montado a cada abertura, então a busca começa sempre vazia e a lista vem atualizada. */
function ListaDeFornecedores({ onFechar, onEscolher, onCadastrar }: {
  onFechar: () => void; onEscolher: (f: Fornecedor) => void; onCadastrar: (nome: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const recuo = Platform.OS === 'ios' ? 12 : insets.top + 12; // a folha do iPhone já começa abaixo do relógio
  const [busca, setBusca] = useState('');
  const termo = useDebounce(busca, 160);
  const { data, atualizando, error, reload } = useScreenData(() => fornecedoresApi.listar(), []);
  const lista = filtrarPorNome(data ?? [], termo);

  let vazio = null;
  if (error && !data) vazio = <EstadoErro mensagem={error} onRetry={reload} />;
  else if (!data) vazio = <Esqueleto linhas={4} />;
  else if (lista.length === 0) {
    const buscado = termo.trim();
    vazio = (
      <EstadoVazio
        Icone={IconPackage}
        titulo={buscado ? 'Nenhum fornecedor encontrado' : 'Nenhum fornecedor ainda'}
        texto={buscado ? `“${buscado}” não está na lista. Confira o nome ou cadastre agora.` : 'Cadastre o fornecedor antes de registrar a saída.'}
        acao={{ rotulo: 'Cadastrar fornecedor', onPress: () => onCadastrar(buscado), icone: (c) => <IconPlus size={22} color={c} strokeWidth={3} /> }}
        acaoSecundaria={buscado ? { rotulo: 'Limpar busca', onPress: () => setBusca('') } : undefined}
      />
    );
  }

  return (
    <View style={styles.folha}>
      <ListaSuave
        itens={lista}
        vazio={vazio}
        atualizando={atualizando}
        onAtualizar={reload}
        recuoIndicador={0}
        estiloConteudo={[styles.conteudo, { paddingTop: recuo, paddingBottom: insets.bottom + 24 }]}
        cabecalho={(
          <View style={styles.cabecalho}>
            <Pressable onPress={onFechar} accessibilityRole="button" accessibilityHint="Fecha sem escolher" hitSlop={8} style={styles.cancelar}>
              <Text style={styles.textoCancelar}>Cancelar</Text>
            </Pressable>
            <Text style={styles.titulo} accessibilityRole="header">Quem vai receber?</Text>
            <CampoBusca valor={busca} onMudar={setBusca} placeholder="Buscar fornecedor" rotuloAcessivel="Buscar fornecedor pelo nome" />
          </View>
        )}
        renderizar={(f) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${f.nome}. ${f.totalPago > 0 ? `Já pago: ${formatCurrency(f.totalPago)}` : 'Nenhuma saída ainda'}`}
            onPress={() => onEscolher(f)}
            style={({ pressed }) => [styles.linha, pressed && styles.linhaPressionada]}
          >
            <View style={styles.textos}>
              <Text style={styles.nome} numberOfLines={1}>{f.nome}</Text>
              <Text style={styles.legenda}>{f.totalPago > 0 ? `${formatCurrencyCurto(f.totalPago)} pago no total` : 'nenhuma saída ainda'}</Text>
            </View>
            <IconChevronRight size={18} color={cor.musgo} strokeWidth={2.6} />
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  folha: { flex: 1, backgroundColor: cor.fundo },
  conteudo: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 20, gap: 10 },
  cabecalho: { gap: 12, paddingBottom: 6 },
  cancelar: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  textoCancelar: { fontFamily: fonte.textoSemi, fontSize: 17, color: cor.destaque },
  titulo: { fontFamily: fonte.tituloForte, fontSize: 36, lineHeight: 42, letterSpacing: espacamentoTitulo(36), color: cor.musgo },
  linha: {
    flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, paddingVertical: 12, paddingHorizontal: 18,
    borderRadius: canto.cartao, backgroundColor: cor.superficie,
  },
  linhaPressionada: { opacity: 0.7 },
  textos: { flex: 1, gap: 2 },
  nome: { fontFamily: fonte.textoForte, fontSize: 17, color: cor.musgo },
  legenda: { fontFamily: fonte.textoMedio, fontSize: 15, color: cor.textoSecundario },
});
