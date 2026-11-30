import { Stack } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '../../src/components/BackButton';
import { EstadoErro, EstadoVazio, Esqueleto } from '../../src/components/EstadosLista';
import { FilterChip } from '../../src/components/FilterChip';
import { GradientBackground } from '../../src/components/GradientBackground';
import { IconClose, IconHistory, IconSearch } from '../../src/components/icons';
import { colors, fonts, gutter, radius, shadow, touch } from '../../src/constants/theme';
import { useDebounce } from '../../src/hooks/useDebounce';
import { useScreenData } from '../../src/hooks/useScreenData';
import { historicoApi, responsaveisApi } from '../../src/services/api';
import { Atividade, Responsavel } from '../../src/types';
import {
  TomSelo, agruparPorDia, descreverAtividade, formatarHora, normalizar, seloAtividade, textoBusca,
} from '../../src/utils/historico';

const LARGURA_LARGA = 900;

// Fundo / texto / bolinha do selo (canvas, tela 10).
const CORES_SELO: Record<TomSelo, { fundo: string; texto: string; bolinha: string }> = {
  entrada: { fundo: colors.tint, texto: colors.action, bolinha: colors.action },
  saida: { fundo: colors.redTint, texto: colors.error, bolinha: colors.error },
  cadastro: { fundo: colors.neutralChip, texto: colors.ink, bolinha: colors.ink },
  edicao: { fundo: colors.neutralChip, texto: colors.ink, bolinha: colors.muted },
};

export default function HistoricoScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const largo = width >= LARGURA_LARGA;
  const margem = largo ? gutter.wide : width >= 600 ? gutter.medium : gutter.narrow;

  const [busca, setBusca] = useState('');
  const termo = normalizar(useDebounce(busca));
  const [quem, setQuem] = useState<string | null>(null); // nome do responsável filtrado; null = todos
  const [responsaveis, setResponsaveis] = useState<Responsavel[]>([]);
  const { data, loading, error, reload } = useScreenData(() => historicoApi.listar(), []);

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
  const limpar = () => {
    setBusca('');
    setQuem(null);
  };

  return (
    <View style={styles.tela}>
      <Stack.Screen options={{ headerShown: false, title: 'Histórico' }} />
      <GradientBackground />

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
          ) : grupos.length === 0 ? (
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
                renderSectionHeader={({ section }) => (
                  <Text style={styles.cabecalhoGrupo} accessibilityRole="header">{section.titulo}</Text>
                )}
                renderItem={({ item, section }) => <LinhaAtividade a={item} grupo={section.titulo} largo={largo} />}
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

/** Linha do canvas: responsável · o que fez · selo · hora (empilha em telas estreitas). */
function LinhaAtividade({ a, grupo, largo }: { a: Atividade; grupo: string; largo: boolean }) {
  const descricao = descreverAtividade(a);
  const selo = seloAtividade(a);
  const cores = CORES_SELO[selo.tom];
  const hora = formatarHora(a.dataHora, grupo);
  return (
    <View
      style={[styles.linha, !largo && styles.linhaEmpilhada]}
      accessible
      accessibilityLabel={`${a.nomeResponsavel}. ${descricao} número ${a.idRegistro}. ${selo.texto}. ${grupo}, ${hora}`}
    >
      <Text style={[styles.quem, largo && styles.quemLargo]} numberOfLines={1}>{a.nomeResponsavel}</Text>
      <Text style={[styles.oque, largo && styles.oqueLargo]} numberOfLines={1}>
        {descricao} · <Text style={styles.numero}>nº {a.idRegistro}</Text>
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
  quemLargo: { width: 150 },
  oque: { fontFamily: fonts.semibold, fontSize: 18, color: colors.ink },
  oqueLargo: { flex: 1 },
  numero: { fontFamily: fonts.bold },
  colunaSelo: { alignItems: 'flex-start' },
  colunaSeloLarga: { width: 220 },
  selo: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingVertical: 4, paddingLeft: 6, paddingRight: 14, borderRadius: 16,
  },
  bolinha: { width: 14, height: 14, borderRadius: 7 },
  textoSelo: { fontFamily: fonts.bold, fontSize: 17 },
  hora: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted },
  horaLarga: { width: 112, textAlign: 'right' },
});
