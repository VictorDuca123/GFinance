import { Stack } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Pressable, SectionList, StyleSheet, Text, TextInput, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '../../src/components/BackButton';
import { Button } from '../../src/components/Button';
import { EstadoErro, EstadoVazio, Esqueleto } from '../../src/components/EstadosLista';
import { FilterChip } from '../../src/components/FilterChip';
import { FundoMusgo } from '../../src/components/FundoMusgo';
import { IconClose, IconHistory, IconSearch } from '../../src/components/icons';
import { colors, fonts, gutter, radius, shadow, touch } from '../../src/constants/theme';
import { useDebounce } from '../../src/hooks/useDebounce';
import { useHistoricoPaginado } from '../../src/hooks/useHistoricoPaginado';
import { responsaveisApi } from '../../src/services/api';
import { Atividade, Responsavel } from '../../src/types';
import {
  TomSelo, agruparPorDia, descreverAtividade, formatarHora, nomeDoRegistro, normalizar, seloAtividade, textoBusca,
  valorAtividade,
} from '../../src/utils/historico';
import { EntradaPorCirculo } from '../../src/components/EntradaPorCirculo';

const LARGURA_LARGA = 900;
// Linha em colunas (quem | o quê | valor | selo | hora) só a partir daqui: abaixo disso (iPad em pé)
// as colunas fixas não deixam espaço para "o quê", e a linha fica empilhada.
const LARGURA_COLUNAS = 1100;

// "+ R$" verde nas entradas e "− R$" vermelho nas saídas (o sinal vem sempre junto, nunca só a cor).
const COR_VALOR = { entrada: colors.action, saida: colors.error, neutro: colors.ink } as const;

// Fundo / texto / bolinha do selo (canvas, tela 10).
const CORES_SELO: Record<TomSelo, { fundo: string; texto: string; bolinha: string }> = {
  entrada: { fundo: colors.tint, texto: colors.action, bolinha: colors.action },
  saida: { fundo: colors.redTint, texto: colors.error, bolinha: colors.error },
  cadastro: { fundo: colors.neutralChip, texto: colors.ink, bolinha: colors.ink },
  edicao: { fundo: colors.neutralChip, texto: colors.ink, bolinha: colors.muted },
  exclusao: { fundo: colors.redTint, texto: colors.error, bolinha: colors.error },
};

function HistoricoScreenConteudo() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const largo = width >= LARGURA_LARGA;
  const colunas = width >= LARGURA_COLUNAS;
  const margem = largo ? gutter.wide : width >= 600 ? gutter.medium : gutter.narrow;

  const [busca, setBusca] = useState('');
  const termo = normalizar(useDebounce(busca));
  const [quem, setQuem] = useState<string | null>(null); // nome do responsável filtrado; null = todos
  const [responsaveis, setResponsaveis] = useState<Responsavel[]>([]);
  const {
    itens: data, carregando: loading, erro: error, recarregar: reload,
    carregarMais, carregandoMais, erroMais, temMais,
  } = useHistoricoPaginado();

  // Os chips de responsável são um extra: se a lista não vier, fica só "Todos".
  useEffect(() => {
    responsaveisApi.listar().then(setResponsaveis).catch(() => setResponsaveis([]));
  }, []);

  const grupos = useMemo(() => {
    const filtradas = (data ?? []).filter(
      (a) => (!quem || a.nomeResponsavel === quem) && (!termo || textoBusca(a).includes(termo)),
    );
    return agruparPorDia(filtradas);
  }, [data, quem, termo]);

  const temFiltro = !!termo || !!quem;

  // Busca e filtro valem para o que já foi carregado. Se nada bate ainda e há páginas mais antigas,
  // continua buscando sozinho (uma página por vez) até achar ou acabar.
  const procurarMais = temFiltro && grupos.length === 0 && temMais && !loading && !carregandoMais && !erroMais;
  useEffect(() => {
    if (procurarMais) carregarMais();
  }, [procurarMais, carregarMais]);
  const limpar = () => {
    setBusca('');
    setQuem(null);
  };

  return (
    <View style={styles.tela}>
      <Stack.Screen options={{ headerShown: false, title: 'Histórico' }} />
      <FundoMusgo />

      <View style={[styles.conteudo, { paddingHorizontal: margem, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.linhaTitulo}>
          <BackButton />
          <Text style={styles.titulo} accessibilityRole="header">Histórico</Text>
        </View>

        <View style={styles.busca}>
          <IconSearch size={24} color={colors.muted} strokeWidth={2.2} />
          <TextInput
            value={busca}
            onChangeText={setBusca}
            placeholder="Buscar por nome ou alteração"
            placeholderTextColor={colors.muted}
            accessibilityLabel="Buscar por nome ou alteração"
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

        <View style={styles.filtros} accessibilityRole="radiogroup" accessibilityLabel="Filtrar por responsável">
          <FilterChip rotulo="Todos" ativo={!quem} onPress={() => setQuem(null)} />
          {responsaveis.map((r) => (
            <FilterChip key={r.id} rotulo={r.nome} ativo={quem === r.nome} onPress={() => setQuem(r.nome)} />
          ))}
        </View>

        <View style={styles.lista}>
          {loading && !data ? (
            <Esqueleto linhas={5} />
          ) : error ? (
            <EstadoErro mensagem={error} onRetry={reload} />
          ) : grupos.length === 0 && !temMais ? (
            temFiltro ? (
              <EstadoVazio
                Icone={IconSearch}
                titulo="Nada encontrado"
                texto={motivoVazio(quem, busca.trim())}
                acao={{ rotulo: 'Limpar busca e filtros', onPress: limpar }}
              />
            ) : (
              <EstadoVazio Icone={IconHistory} titulo="Nenhuma alteração ainda" texto="Cada alteração feita no app aparece aqui, com quem fez." />
            )
          ) : (
            <View style={styles.cartao}>
              <SectionList
                sections={grupos}
                keyExtractor={(a) => String(a.id)}
                stickySectionHeadersEnabled
                refreshing={loading && !!data}
                onRefresh={reload}
                contentContainerStyle={styles.itens}
                // Carrega a próxima página perto do fim da lista. Com filtro, continua buscando até achar ou acabar.
                onEndReached={carregarMais}
                onEndReachedThreshold={0.5}
                ListEmptyComponent={<Text style={styles.textoRodape}>Procurando em alterações mais antigas…</Text>}
                ListFooterComponent={(
                  <Rodape carregando={carregandoMais} erro={erroMais} temMais={temMais} onTentar={carregarMais} />
                )}
                renderSectionHeader={({ section }) => (
                  <Text style={styles.cabecalhoGrupo} accessibilityRole="header">{section.titulo}</Text>
                )}
                renderItem={({ item, section }) => <LinhaAtividade a={item} grupo={section.titulo} largo={colunas} />}
              />
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

/** Texto do "Nada encontrado" (canvas, tela 13): diz exatamente qual filtro e qual busca não acharam nada. */
function motivoVazio(quem: string | null, busca: string): string {
  if (quem && busca) return `Nenhuma alteração de ${quem} com “${busca}”.`;
  if (quem) return `Nenhuma alteração de ${quem}.`;
  return `Nenhuma alteração com “${busca}”.`;
}

/** Fim da lista: carregando a próxima página, erro com "Tentar de novo" ou nada. */
function Rodape({ carregando, erro, temMais, onTentar }: {
  carregando: boolean; erro: string | null; temMais: boolean; onTentar: () => void;
}) {
  if (carregando) {
    return (
      <View style={styles.rodape} accessible accessibilityLabel="Carregando mais alterações" accessibilityLiveRegion="polite">
        <ActivityIndicator color={colors.action} />
        <Text style={styles.textoRodape}>Carregando mais…</Text>
      </View>
    );
  }
  if (erro && temMais) {
    return (
      <View style={styles.rodape}>
        <Text style={styles.textoRodape}>{erro}</Text>
        <Button label="Tentar de novo" variant="outline" compact onPress={onTentar} />
      </View>
    );
  }
  return null;
}

/** Linha do canvas: responsável · o que fez + nome do registro · valor · selo · hora (empilha em telas estreitas). */
function LinhaAtividade({ a, grupo, largo }: { a: Atividade; grupo: string; largo: boolean }) {
  const descricao = descreverAtividade(a);
  const nome = nomeDoRegistro(a);
  const valor = valorAtividade(a);
  const selo = seloAtividade(a);
  const cores = CORES_SELO[selo.tom];
  const hora = formatarHora(a.dataHora, grupo);
  return (
    <View
      style={[styles.linha, !largo && styles.linhaEmpilhada]}
      accessible
      accessibilityLabel={`${a.nomeResponsavel}. ${descricao}: ${nome}.${valor ? ` ${valor.falado}.` : ''} ${selo.texto}. ${grupo}, ${hora}`}
    >
      <Text style={[styles.quem, largo && styles.quemLargo]} numberOfLines={1}>{a.nomeResponsavel}</Text>
      <Text style={[styles.oque, largo && styles.oqueLargo]} numberOfLines={1}>
        {descricao} · <Text style={styles.numero}>{nome}</Text>
      </Text>
      <Text style={[styles.valor, largo && styles.valorLargo, valor && { color: COR_VALOR[valor.tom] }]} numberOfLines={1}>
        {valor?.texto ?? ''}
      </Text>
      <View style={[styles.colunaSelo, largo && styles.colunaSeloLarga]}>
        <View style={[styles.selo, { backgroundColor: cores.fundo }]}>
          <View style={[styles.bolinha, { backgroundColor: cores.bolinha }]} />
          <Text style={[styles.textoSelo, { color: cores.texto }]}>{selo.texto}</Text>
        </View>
      </View>
      <Text style={[styles.hora, largo && styles.horaLarga]}>{hora}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.forest },
  conteudo: { flex: 1, width: '100%', maxWidth: 1280, alignSelf: 'center', gap: 18 },
  linhaTitulo: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  titulo: { flex: 1, fontFamily: fonts.heavy, fontSize: 32, color: colors.onDark },

  busca: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    minHeight: 60, borderRadius: radius.button, paddingHorizontal: 24,
    backgroundColor: colors.surface, ...shadow.floating,
  },
  campoBusca: { flex: 1, minHeight: touch, fontFamily: fonts.semibold, fontSize: 19, color: colors.ink },
  limpar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  limparPressionado: { backgroundColor: colors.pressedRow },
  filtros: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 6 },

  lista: { flex: 1, marginTop: 6 },
  cartao: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.sheet,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    overflow: 'hidden',
    shadowColor: '#000000', shadowOpacity: 0.2, shadowRadius: 48, shadowOffset: { width: 0, height: 20 }, elevation: 8,
  },
  itens: { paddingHorizontal: 32, paddingBottom: 24 },
  cabecalhoGrupo: {
    paddingTop: 14, paddingBottom: 6, paddingHorizontal: 4,
    backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.borderSoft,
    fontFamily: fonts.heavy, fontSize: 17, color: colors.action,
  },
  linha: {
    flexDirection: 'row', alignItems: 'center', gap: 16,
    minHeight: 78, paddingVertical: 8, paddingHorizontal: 4,
    borderBottomWidth: 1, borderBottomColor: colors.borderSoft,
  },
  linhaEmpilhada: { flexWrap: 'wrap', rowGap: 6, paddingVertical: 12 },
  quem: { fontFamily: fonts.bold, fontSize: 18, color: colors.ink },
  quemLargo: { width: 150, flexShrink: 1 },
  oque: { fontFamily: fonts.semibold, fontSize: 18, color: colors.ink },
  oqueLargo: { flex: 1, minWidth: 140 },
  numero: { fontFamily: fonts.bold },
  valor: { fontFamily: fonts.heavy, fontSize: 18, fontVariant: ['tabular-nums'] },
  valorLargo: { width: 150, flexShrink: 1, textAlign: 'right' },
  rodape: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 18 },
  textoRodape: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted, textAlign: 'center', paddingVertical: 12 },
  colunaSelo: { alignItems: 'flex-start' },
  colunaSeloLarga: { width: 220, flexShrink: 1 },
  selo: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingVertical: 4, paddingLeft: 6, paddingRight: 14, borderRadius: 16,
  },
  bolinha: { width: 14, height: 14, borderRadius: 7 },
  textoSelo: { fontFamily: fonts.bold, fontSize: 17 },
  hora: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted },
  horaLarga: { width: 112, flexShrink: 1, textAlign: 'right' },
});

/** Aberta pela transição em círculo da tela inicial: fade de entrada e de saída por cima do fundo musgo. */
export default function HistoricoScreen() {
  return (
    <EntradaPorCirculo>
      <HistoricoScreenConteudo />
    </EntradaPorCirculo>
  );
}
