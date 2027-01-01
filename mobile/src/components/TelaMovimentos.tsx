import { Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBarraDeStatusEscura } from '../hooks/useBarraDeStatusEscura';
import { useDebounce } from '../hooks/useDebounce';
import { useEstiloEscala, usePressMotion } from '../hooks/usePressMotion';
import { useScreenData } from '../hooks/useScreenData';
import { canto, cor, espacamentoTitulo, fonte, movimento as gesto } from '../theme/opcaoC';
import { Periodo } from '../types';
import { buscarMovimentos, comData, dataDaBusca } from '../utils/busca';
import { comHora, formatCurrency, formatCurrencyCurto, formatDate, todayISO } from '../utils/format';
import { AtalhoPeriodo, periodoDoAtalho } from '../utils/relatorio';
import { EstadoErro, EstadoVazio, Esqueleto } from './EstadosLista';
import { IconArrowIn, IconArrowOut, IconPlus, IconSearch } from './icons';
import { ListaSuave } from './ListaSuave';
import { CampoData } from './MiniCalendario';
import { BotaoNovo, BotaoVoltar, CampoBusca, Chip } from './PecasOpcaoC';
import { PeriodFilter } from './PeriodFilter';

/*
 * Lista de Entradas ou de Saídas: total no topo, busca por nome, valor ou data, chips de período e um cartão por registro.
 * A busca é feita no aparelho, dentro do período escolhido; o total acompanha o que está na lista.
 * Tocar num cartão abre o cliente (ou o fornecedor) dele, como em Pagamentos.
 * Tudo rola junto: no iPhone o filtro de datas não rouba mais o espaço da lista.
 */

export interface Movimento {
  id: number;
  /** Cliente ou fornecedor do registro; null quando o cadastro foi excluído (o cartão não abre nada). */
  pessoaId: number | null;
  nome: string;
  valor: number;
  data: string;
  /** Quando foi registrado. */
  dataHora?: string;
  detalhe?: string;
}

type Opcao = 'tudo' | Extract<AtalhoPeriodo, 'este_mes' | 'mes_anterior'> | 'outro';
const OPCOES: { id: Opcao; rotulo: string }[] = [
  { id: 'tudo', rotulo: 'Tudo' },
  { id: 'este_mes', rotulo: 'Este mês' },
  { id: 'mes_anterior', rotulo: 'Mês anterior' },
  { id: 'outro', rotulo: 'Outro período' },
];
const SEM_FILTRO: Periodo = { dataInicio: null, dataFim: null };
const LARGURA_MAXIMA = 720;

const TEXTOS = {
  entrada: {
    titulo: 'Entradas', dica: 'Abre o cliente', resumo: 'recebido', nova: 'Registrar entrada', Icone: IconArrowIn, sinal: '+',
    quem: 'Cliente', achados: ['entrada encontrada', 'entradas encontradas'], vazioBusca: 'Nenhuma entrada encontrada',
    vazio: 'Nenhuma entrada ainda', vazioPeriodo: 'Nenhuma entrada no período',
    textoVazio: 'Cada pagamento de cliente registrado aparece aqui.',
    fundoIcone: cor.entrouFundo, tintaIcone: cor.entrouTexto, corValor: cor.destaque, corTotal: cor.destaque,
  },
  saida: {
    titulo: 'Saídas', dica: 'Abre o fornecedor', resumo: 'pago', nova: 'Registrar saída', Icone: IconArrowOut, sinal: '−',
    quem: 'Fornecedor', achados: ['saída encontrada', 'saídas encontradas'], vazioBusca: 'Nenhuma saída encontrada',
    vazio: 'Nenhuma saída ainda', vazioPeriodo: 'Nenhuma saída no período',
    textoVazio: 'Cada pagamento a fornecedor registrado aparece aqui.',
    fundoIcone: cor.saiuFundo, tintaIcone: cor.saiuTexto, corValor: cor.negativo, corTotal: cor.saiuTexto,
  },
} as const;

export function TelaMovimentos({ tipo, listar, onRegistrar, onAbrirPessoa }: {
  tipo: keyof typeof TEXTOS;
  listar: (periodo: Periodo) => Promise<Movimento[]>;
  onRegistrar: () => void;
  onAbrirPessoa: (pessoaId: number) => void;
}) {
  const t = TEXTOS[tipo];
  const insets = useSafeAreaInsets();
  useBarraDeStatusEscura();
  const [opcao, setOpcao] = useState<Opcao>('tudo');
  const [periodo, setPeriodo] = useState<Periodo>(SEM_FILTRO);
  const { data, atualizando, error, reload } = useScreenData(() => listar(periodo), [periodo.dataInicio, periodo.dataFim]);

  const [busca, setBusca] = useState('');
  const termo = useDebounce(busca, 160).trim();
  const lista = buscarMovimentos(data ?? [], termo);

  function escolher(nova: Opcao) {
    setOpcao(nova);
    if (nova === 'tudo') setPeriodo(SEM_FILTRO);
    else if (nova !== 'outro') setPeriodo(periodoDoAtalho(nova));
  }

  const total = lista.reduce((soma, m) => soma + m.valor, 0);
  const filtrado = !!periodo.dataInicio || !!periodo.dataFim;

  const cabecalho = (
    <View style={styles.cabecalho}>
      <View style={styles.topo}>
        <BotaoVoltar />
        <BotaoNovo onPress={onRegistrar} rotuloAcessivel={t.nova} />
      </View>
      <View style={styles.linhaTitulo}>
        <Text style={styles.titulo} accessibilityRole="header">{t.titulo}</Text>
        {!!data && !error && (
          <View style={styles.resumo} accessible accessibilityLabel={`Total ${t.resumo}: ${formatCurrency(total)}`}>
            <Text style={styles.rotuloResumo}>{t.resumo}</Text>
            <Text style={[styles.valorResumo, { color: t.corTotal }]}>{formatCurrencyCurto(total)}</Text>
          </View>
        )}
      </View>
      <View style={styles.linhaBusca}>
        <View style={styles.campoBusca}>
          <CampoBusca
            valor={busca}
            onMudar={setBusca}
            placeholder={`${t.quem}, valor ou data`}
            rotuloAcessivel={`Buscar por ${t.quem.toLowerCase()}, valor ou data`}
          />
        </View>
        <CampoData aparencia="busca" rotulo="Buscar por data" valor={dataDaBusca(busca)} onChange={(iso) => setBusca(comData(busca, iso))} />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.faixaChips}
        contentContainerStyle={styles.chips}
        accessibilityRole="radiogroup"
        accessibilityLabel="Período"
      >
        {OPCOES.map((o) => <Chip key={o.id} rotulo={o.rotulo} selecionado={opcao === o.id} onPress={() => escolher(o.id)} />)}
      </ScrollView>
      {opcao === 'outro' && (
        <View style={styles.cartaoPeriodo}>
          <PeriodFilter onApply={setPeriodo} />
        </View>
      )}
      {!!termo && !error && lista.length > 0 && (
        <Text style={styles.achados} accessibilityLiveRegion="polite">{lista.length} {t.achados[lista.length === 1 ? 0 : 1]}</Text>
      )}
    </View>
  );

  let vazio = null;
  // Com erro não mostra a lista antiga: ela pode ser de outro período.
  if (error) vazio = <EstadoErro mensagem={error} onRetry={reload} />;
  else if (!data) vazio = <Esqueleto linhas={5} />;
  else if (data.length === 0) {
    vazio = filtrado
      ? <EstadoVazio Icone={t.Icone} titulo={t.vazioPeriodo} texto="Escolha outro período para ver os registros." acao={{ rotulo: 'Mostrar tudo', onPress: () => escolher('tudo') }} />
      : <EstadoVazio Icone={t.Icone} titulo={t.vazio} texto={t.textoVazio} acao={{ rotulo: t.nova, onPress: onRegistrar, icone: (c) => <IconPlus size={22} color={c} strokeWidth={3} /> }} />;
  } else if (lista.length === 0) {
    vazio = (
      <EstadoVazio
        Icone={IconSearch}
        titulo={t.vazioBusca}
        texto={filtrado
          ? `Nada com “${termo}” no período escolhido. Tente em todas as datas.`
          : `Nada com “${termo}”. Confira o nome, o valor (150) ou a data (30/12).`}
        acao={filtrado ? { rotulo: 'Buscar em tudo', onPress: () => escolher('tudo') } : { rotulo: 'Limpar busca', onPress: () => setBusca('') }}
        acaoSecundaria={filtrado ? { rotulo: 'Limpar busca', onPress: () => setBusca('') } : undefined}
      />
    );
  }

  return (
    <View style={styles.tela}>
      <Stack.Screen options={{ headerShown: false, title: t.titulo }} />
      <ListaSuave
        itens={lista}
        vazio={vazio}
        cabecalho={cabecalho}
        atualizando={atualizando}
        onAtualizar={reload}
        recuoIndicador={insets.top}
        estiloConteudo={[styles.conteudo, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }]}
        renderizar={(m) => <CartaoMovimento tipo={tipo} movimento={m} onAbrirPessoa={onAbrirPessoa} />}
      />
    </View>
  );
}

/** "Hoje", ou "05/12" no ano atual, ou a data completa nos outros anos. */
function diaCurto(iso: string): string {
  const hoje = todayISO();
  if (iso === hoje) return 'Hoje';
  return iso.slice(0, 4) === hoje.slice(0, 4) ? formatDate(iso).slice(0, 5) : formatDate(iso);
}

export function CartaoMovimento({ tipo, movimento: m, onAbrirPessoa }: {
  tipo: keyof typeof TEXTOS; movimento: Movimento; onAbrirPessoa: (pessoaId: number) => void;
}) {
  const t = TEXTOS[tipo];
  const { onPressIn, onPressOut, progresso } = usePressMotion();
  const escala = useEstiloEscala(progresso, gesto.escalaToque);
  const { pessoaId } = m;
  const abre = pessoaId != null; // também cobre id ausente na resposta
  return (
    <Pressable
      disabled={!abre}
      onPress={abre ? () => onAbrirPessoa(pessoaId) : undefined}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole={abre ? 'button' : 'text'}
      accessibilityHint={abre ? t.dica : undefined}
      accessibilityLabel={`${m.nome}. ${formatCurrency(m.valor)} ${t.resumo} em ${comHora(formatDate(m.data), m.data, m.dataHora)}${m.detalhe ? `. ${m.detalhe}` : ''}`}
    >
      <Animated.View style={[styles.cartao, escala]}>
        <View style={[styles.icone, { backgroundColor: t.fundoIcone }]}>
          <t.Icone size={18} color={t.tintaIcone} strokeWidth={2.3} />
        </View>
        <View style={styles.textos}>
          <Text style={styles.nome} numberOfLines={1}>{m.nome}</Text>
          <Text style={styles.detalhe} numberOfLines={2}>{comHora(diaCurto(m.data), m.data, m.dataHora)}{m.detalhe ? ` · ${m.detalhe}` : ''}</Text>
        </View>
        <Text style={[styles.valor, { color: t.corValor }]} numberOfLines={1}>{t.sinal} {formatCurrencyCurto(m.valor)}</Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cor.fundo },
  conteudo: { width: '100%', maxWidth: LARGURA_MAXIMA, alignSelf: 'center', paddingHorizontal: 20, gap: 10 },

  cabecalho: { gap: 14, paddingBottom: 4 },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  linhaTitulo: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  titulo: { flex: 1, fontFamily: fonte.tituloForte, fontSize: 40, lineHeight: 46, letterSpacing: espacamentoTitulo(40), color: cor.musgo },
  resumo: { alignItems: 'flex-end', paddingBottom: 4 },
  rotuloResumo: { fontFamily: fonte.textoMedio, fontSize: 13, color: cor.textoSecundario },
  valorResumo: { fontFamily: fonte.tituloForte, fontSize: 24, letterSpacing: espacamentoTitulo(24), fontVariant: ['tabular-nums'] },
  linhaBusca: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  campoBusca: { flex: 1, minWidth: 0 },
  achados: { fontFamily: fonte.textoMedio, fontSize: 14, color: cor.textoSecundario },
  faixaChips: { marginHorizontal: -20, flexGrow: 0 },
  chips: { gap: 8, paddingHorizontal: 20, paddingVertical: 4 },
  cartaoPeriodo: { backgroundColor: cor.superficie, borderRadius: canto.cartao, padding: 18 },

  cartao: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72,
    paddingVertical: 12, paddingHorizontal: 16, borderRadius: canto.cartao, backgroundColor: cor.superficie,
  },
  icone: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  textos: { flex: 1, gap: 2 },
  nome: { fontFamily: fonte.textoSemi, fontSize: 17, color: cor.musgo },
  detalhe: { fontFamily: fonte.texto, fontSize: 14, color: cor.textoSecundario },
  valor: { fontFamily: fonte.textoForte, fontSize: 17, fontVariant: ['tabular-nums'] },
});
