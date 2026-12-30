import { Href, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AvisoDesatualizado, EstadoErro, EstadoVazio, Esqueleto } from '../../src/components/EstadosLista';
import { IconChevronRight, IconPlus } from '../../src/components/icons';
import { ListaSuave } from '../../src/components/ListaSuave';
import { BotaoVoltar, CampoBusca } from '../../src/components/PecasOpcaoC';
import { useBarraDeStatusEscura } from '../../src/hooks/useBarraDeStatusEscura';
import { useDebounce } from '../../src/hooks/useDebounce';
import { useEstiloEscala, usePressMotion } from '../../src/hooks/usePressMotion';
import { useReduceMotion } from '../../src/hooks/useReduceMotion';
import { useScreenData } from '../../src/hooks/useScreenData';
import { clientesApi } from '../../src/services/api';
import { cascata, duracao, mola } from '../../src/theme/motion';
import { canto, cor, espacamentoTitulo, fonte, movimento } from '../../src/theme/opcaoC';
import { Cliente } from '../../src/types';
import { filtrarPorNome } from '../../src/utils/busca';
import { formatCurrency, formatCurrencyCurto } from '../../src/utils/format';
import { vibrar } from '../../src/utils/vibrar';

/*
 * Registrar entrada, passo 1: escolher o cliente.
 * Os cartões entram em cascata só na primeira vez; ao buscar (no aparelho), a lista muda com calma. Tocar num cliente abre o passo 2 (valor).
 */

const LARGURA_MAXIMA = 720;
/** Só os primeiros cartões entram em cascata; os de baixo aparecem juntos (lista longa não fica esperando). */
const MAX_CASCATA = 8;

export default function EscolherClienteDaEntrada() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduzir = useReduceMotion();
  useBarraDeStatusEscura();

  const [busca, setBusca] = useState('');
  const termo = useDebounce(busca, 160);
  // Depois da primeira letra digitada, a cascata não volta mais: ela fazia os cartões saltarem a cada busca.
  const [jaBuscou, setJaBuscou] = useState(false);
  const mudarBusca = (t: string) => { setBusca(t); setJaBuscou(true); };
  // "Registrar outra" volta para esta mesma tela (sem empilhar outra) com um `nova` diferente: a busca recomeça vazia.
  const { nova } = useLocalSearchParams<{ nova?: string }>();
  const [novaAnterior, setNovaAnterior] = useState(nova);
  if (nova !== novaAnterior) {
    setNovaAnterior(nova);
    setBusca('');
  }
  const { data, loading, atualizando, error, reload } = useScreenData(() => clientesApi.listar(), []);
  const lista = filtrarPorNome(data?.itens ?? [], termo);

  function escolher(c: Cliente) {
    vibrar.leve();
    router.push({ pathname: '/recebimentos/valor', params: { clienteId: String(c.id) } } as Href);
  }
  const novoCliente = () => router.push('/clientes/novo' as Href);
  // Quem foi buscado e não existe: abre o cadastro já com o nome digitado.
  const cadastrarBuscado = () => router.push({ pathname: '/clientes/novo', params: { nome: termo.trim() } } as Href);

  const cabecalho = (
    <View style={styles.cabecalho}>
      <View style={styles.barra}>
        <BotaoVoltar />
        <Text style={styles.tituloBarra}>Entrada</Text>
        <View style={styles.vaga} />
      </View>
      <Animated.View entering={reduzir ? undefined : FadeInDown.duration(duracao.longa)} style={styles.blocoTitulo}>
        <Text style={styles.passo}>Passo 1 de 2</Text>
        <Text style={styles.titulo} accessibilityRole="header">Quem está pagando?</Text>
      </Animated.View>
      <Animated.View entering={reduzir ? undefined : FadeInDown.delay(cascata).duration(duracao.longa)}>
        <CampoBusca valor={busca} onMudar={mudarBusca} placeholder="Buscar cliente" rotuloAcessivel="Buscar cliente pelo nome" />
      </Animated.View>
      {!!error && !!data && <AvisoDesatualizado />}
    </View>
  );

  let vazio = null;
  if (loading && !data) vazio = <Esqueleto linhas={6} altura={76} />;
  else if (error && !data) vazio = <EstadoErro mensagem={error} onRetry={reload} />;
  else if (data && lista.length === 0) {
    vazio = termo.trim() ? (
      <EstadoVazio
        titulo="Nenhum cliente encontrado"
        texto={`“${termo.trim()}” não está na lista. Confira o nome ou cadastre agora.`}
        acao={{ rotulo: 'Cadastrar cliente', onPress: cadastrarBuscado, icone: (c) => <IconPlus size={22} color={c} strokeWidth={3} /> }}
        acaoSecundaria={{ rotulo: 'Limpar busca', onPress: () => setBusca('') }}
      />
    ) : (
      <EstadoVazio
        titulo="Nenhum cliente ainda"
        texto="Cadastre o cliente antes de registrar a entrada."
        acao={{ rotulo: 'Cadastrar cliente', onPress: novoCliente, icone: (c) => <IconPlus size={22} color={c} strokeWidth={3} /> }}
      />
    );
  }

  return (
    <View style={styles.tela}>
      <Stack.Screen options={{ title: 'Entrada' }} />
      <ListaSuave
        itens={lista}
        vazio={vazio}
        cabecalho={cabecalho}
        atualizando={atualizando}
        onAtualizar={reload}
        recuoIndicador={insets.top}
        estiloConteudo={[styles.conteudo, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32 }]}
        entrada={jaBuscou ? undefined : cascataInicial}
        renderizar={(item) => <CartaoEscolha cliente={item} onPress={() => escolher(item)} />}
      />
    </View>
  );
}

const cascataInicial = (indice: number) => FadeInDown
  .delay(2 * cascata + Math.min(indice, MAX_CASCATA) * (cascata * 0.7))
  .springify().damping(mola.damping + 3).stiffness(mola.stiffness);

/** Iniciais do nome para o círculo (ex.: "Maria Souza" -> "MS"). */
function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  const letras = partes.length > 1 ? partes[0][0] + partes[partes.length - 1][0] : (partes[0] ?? '?').slice(0, 2);
  return letras.toUpperCase();
}

function CartaoEscolha({ cliente, onPress }: { cliente: Cliente; onPress: () => void }) {
  const { onPressIn, onPressOut, progresso } = usePressMotion();
  const escala = useEstiloEscala(progresso, movimento.escalaToque);
  const deve = cliente.valorPendente > 0;
  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel={`${cliente.nome}. ${deve ? `Deve ${formatCurrency(cliente.valorPendente)}` : 'Em dia'}`}
      accessibilityHint="Escolhe este cliente e abre o valor da entrada"
    >
      <Animated.View style={[styles.cartao, escala]}>
        <View style={[styles.avatar, { backgroundColor: deve ? cor.receberFundo : cor.entrouFundo }]}>
          <Text style={[styles.textoAvatar, { color: deve ? cor.receberTexto : cor.entrouTexto }]}>{iniciais(cliente.nome)}</Text>
        </View>
        <View style={styles.textos}>
          <Text style={styles.nome} numberOfLines={1}>{cliente.nome}</Text>
          {deve ? (
            <Text style={styles.legenda} numberOfLines={1}>
              deve <Text style={styles.legendaForte}>{formatCurrencyCurto(cliente.valorPendente)}</Text>
            </Text>
          ) : (
            <Text style={[styles.legenda, styles.legendaEmDia]}>em dia</Text>
          )}
        </View>
        <View style={styles.seta}>
          <IconChevronRight size={18} color={cor.musgo} strokeWidth={2.6} />
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cor.fundo },
  conteudo: { width: '100%', maxWidth: LARGURA_MAXIMA, alignSelf: 'center', paddingHorizontal: 20, gap: 10 },

  cabecalho: { gap: 16, paddingBottom: 6 },
  barra: { flexDirection: 'row', alignItems: 'center' },
  tituloBarra: { flex: 1, textAlign: 'center', fontFamily: fonte.textoForte, fontSize: 17, color: cor.musgo },
  vaga: { width: 44 },
  blocoTitulo: { gap: 2, paddingTop: 4 },
  passo: { fontFamily: fonte.textoSemi, fontSize: 13, color: cor.destaque, letterSpacing: 0.4, textTransform: 'uppercase' },
  titulo: { fontFamily: fonte.tituloForte, fontSize: 36, lineHeight: 42, letterSpacing: espacamentoTitulo(36), color: cor.musgo },

  cartao: {
    flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 76,
    paddingVertical: 14, paddingLeft: 14, paddingRight: 16, borderRadius: canto.cartao, backgroundColor: cor.superficie,
    shadowColor: cor.musgo, shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 1,
  },
  avatar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  textoAvatar: { fontFamily: fonte.titulo, fontSize: 17, letterSpacing: espacamentoTitulo(17) },
  textos: { flex: 1, gap: 2 },
  nome: { fontFamily: fonte.textoForte, fontSize: 17, color: cor.musgo },
  legenda: { fontFamily: fonte.textoMedio, fontSize: 15, color: cor.receberTexto },
  legendaForte: { fontFamily: fonte.textoForte, fontVariant: ['tabular-nums'] },
  legendaEmDia: { color: cor.textoSecundario },
  seta: { width: 32, height: 32, borderRadius: 16, backgroundColor: cor.tecla, alignItems: 'center', justifyContent: 'center' },
});
