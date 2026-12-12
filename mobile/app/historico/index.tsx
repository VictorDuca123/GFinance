import { Stack } from 'expo-router';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AvisoDesatualizado, EstadoErro, EstadoVazio, Esqueleto } from '../../src/components/EstadosLista';
import {
  IconArrowIn, IconArrowOut, IconClose, IconHistory, IconProps, IconSearch, IconUser,
} from '../../src/components/icons';
import { BotaoPrincipal, BotaoVoltar, CampoBusca, Chip } from '../../src/components/PecasOpcaoC';
import { useBarraDeStatusEscura } from '../../src/hooks/useBarraDeStatusEscura';
import { useDebounce } from '../../src/hooks/useDebounce';
import { useHistoricoPaginado } from '../../src/hooks/useHistoricoPaginado';
import { responsaveisApi } from '../../src/services/api';
import { canto, cor, espacamentoTitulo, fonte } from '../../src/theme/opcaoC';
import { Atividade, Responsavel } from '../../src/types';
import {
  FiltroTipo, TomSelo, agruparPorDia, formatarHora, fraseAtividade, normalizar, passaNoFiltroDeTipo, seloAtividade,
  textoBusca, valorAtividade,
} from '../../src/utils/historico';

/*
 * Histórico: agrupado em Hoje, Ontem e por mês. Cada linha diz o que aconteceu em frase, a hora e quem fez.
 * Filtros por tipo (Tudo, Entradas, Saídas, Cadastros) e, abaixo, por responsável.
 */

const LARGURA_MAXIMA = 720;

const FILTROS: { valor: FiltroTipo; rotulo: string }[] = [
  { valor: 'tudo', rotulo: 'Tudo' },
  { valor: 'entradas', rotulo: 'Entradas' },
  { valor: 'saidas', rotulo: 'Saídas' },
  { valor: 'cadastros', rotulo: 'Cadastros' },
];

const COR_VALOR = { entrada: cor.destaque, saida: cor.negativo, neutro: cor.musgo } as const;

export default function HistoricoScreen() {
  const insets = useSafeAreaInsets();
  useBarraDeStatusEscura();

  const [busca, setBusca] = useState('');
  const termo = normalizar(useDebounce(busca));
  const [tipo, setTipo] = useState<FiltroTipo>('tudo');
  const [quem, setQuem] = useState<string | null>(null);
  const [responsaveis, setResponsaveis] = useState<Responsavel[]>([]);
  const {
    itens: data, carregando: loading, atualizando, erro: error, recarregar: reload,
    carregarMais, carregandoMais, erroMais, temMais,
  } = useHistoricoPaginado();

  useEffect(() => {
    responsaveisApi.listar().then(setResponsaveis).catch(() => setResponsaveis([]));
  }, []);

  const grupos = useMemo(() => {
    const filtradas = (data ?? []).filter(
      (a) => passaNoFiltroDeTipo(a, tipo) && (!quem || a.nomeResponsavel === quem) && (!termo || textoBusca(a).includes(termo)),
    );
    return agruparPorDia(filtradas);
  }, [data, tipo, quem, termo]);

  const temFiltro = !!termo || !!quem || tipo !== 'tudo';

  const procurarMais = temFiltro && grupos.length === 0 && temMais && !loading && !carregandoMais && !erroMais;
  useEffect(() => {
    if (procurarMais) carregarMais();
  }, [procurarMais, carregarMais]);

  const limpar = () => {
    setBusca('');
    setQuem(null);
    setTipo('tudo');
  };

  const cabecalho = (
    <View style={styles.cabecalho}>
      <View style={styles.linhaVoltar}>
        <BotaoVoltar />
      </View>
      <Text style={styles.titulo} accessibilityRole="header">Histórico</Text>
      <CampoBusca valor={busca} onMudar={setBusca} placeholder="Buscar por nome" rotuloAcessivel="Buscar por nome ou alteração" />
      <View style={styles.filtros} accessibilityRole="radiogroup" accessibilityLabel="Filtrar por tipo">
        {FILTROS.map((f) => (
          <Chip key={f.valor} rotulo={f.rotulo} selecionado={tipo === f.valor} onPress={() => setTipo(f.valor)} />
        ))}
      </View>
      {responsaveis.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtrosQuem}
          accessibilityRole="radiogroup"
          accessibilityLabel="Filtrar por quem fez"
        >
          <Text style={styles.rotuloQuem}>Quem fez:</Text>
          <Chip rotulo="Todos" selecionado={!quem} onPress={() => setQuem(null)} fundo="transparent" />
          {responsaveis.map((r) => (
            <Chip key={r.id} rotulo={r.nome} selecionado={quem === r.nome} onPress={() => setQuem(r.nome)} fundo="transparent" />
          ))}
        </ScrollView>
      )}
      {!!error && !!data && <AvisoDesatualizado />}
    </View>
  );

  let vazio: ReactNode = null;
  if (loading && !data) vazio = <Esqueleto linhas={5} />;
  else if (error && !data) vazio = <EstadoErro mensagem={error} onRetry={reload} />;
  else if (grupos.length === 0 && !temMais) {
    vazio = temFiltro ? (
      <EstadoVazio
        Icone={IconSearch}
        titulo="Nada encontrado"
        texto="Nenhuma alteração com esses filtros."
        acao={{ rotulo: 'Limpar busca e filtros', onPress: limpar }}
      />
    ) : (
      <EstadoVazio Icone={IconHistory} titulo="Nenhuma alteração ainda" texto="Cada alteração feita no app aparece aqui, com quem fez." />
    );
  } else if (grupos.length === 0) {
    vazio = <Text style={styles.textoRodape}>Procurando em alterações mais antigas…</Text>;
  }

  return (
    <View style={styles.tela}>
      <Stack.Screen options={{ headerShown: false, title: 'Histórico' }} />
      <SectionList
        sections={vazio ? [] : grupos}
        keyExtractor={(a) => String(a.id)}
        stickySectionHeadersEnabled={false}
        refreshControl={(
          <RefreshControl refreshing={atualizando} onRefresh={reload} progressViewOffset={insets.top} tintColor={cor.musgo} colors={[cor.musgo]} />
        )}
        keyboardDismissMode="on-drag"
        ListHeaderComponent={cabecalho}
        ListEmptyComponent={vazio ? <>{vazio}</> : undefined}
        contentContainerStyle={[styles.conteudo, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onEndReached={carregarMais}
        onEndReachedThreshold={0.5}
        ListFooterComponent={<Rodape carregando={carregandoMais} erro={erroMais} temMais={temMais} onTentar={carregarMais} />}
        renderSectionHeader={({ section }) => (
          <Text style={styles.cabecalhoGrupo} accessibilityRole="header">{section.titulo}</Text>
        )}
        renderItem={({ item, index, section }) => (
          <LinhaAtividade
            a={item}
            grupo={section.titulo}
            primeira={index === 0}
            ultima={index === section.data.length - 1}
          />
        )}
      />
    </View>
  );
}

function Rodape({ carregando, erro, temMais, onTentar }: {
  carregando: boolean; erro: string | null; temMais: boolean; onTentar: () => void;
}) {
  if (carregando) {
    return (
      <View style={styles.rodape} accessible accessibilityLabel="Carregando mais alterações" accessibilityLiveRegion="polite">
        <ActivityIndicator color={cor.musgo} />
        <Text style={styles.textoRodape}>Carregando mais…</Text>
      </View>
    );
  }
  if (erro && temMais) {
    return (
      <View style={styles.rodapeErro}>
        <Text style={styles.textoRodape}>{erro}</Text>
        <BotaoPrincipal rotulo="Tentar de novo" onPress={onTentar} secundario />
      </View>
    );
  }
  return null;
}

const ICONE: Record<TomSelo, { Icone: (p: IconProps) => ReactNode; fundo: string; tinta: string }> = {
  entrada: { Icone: IconArrowIn, fundo: cor.entrouFundo, tinta: cor.musgo },
  saida: { Icone: IconArrowOut, fundo: cor.saiuFundo, tinta: cor.saiuTexto },
  cadastro: { Icone: IconUser, fundo: cor.receberFundo, tinta: cor.receberTexto },
  edicao: { Icone: IconHistory, fundo: cor.tecla, tinta: cor.musgo },
  exclusao: { Icone: IconClose, fundo: cor.saiuFundo, tinta: cor.saiuTexto },
};

function LinhaAtividade({ a, grupo, primeira, ultima }: { a: Atividade; grupo: string; primeira: boolean; ultima: boolean }) {
  const frase = fraseAtividade(a);
  const valor = valorAtividade(a);
  const selo = seloAtividade(a);
  const { Icone, fundo, tinta } = ICONE[selo.tom];
  const hora = formatarHora(a.dataHora, grupo);
  return (
    <View
      style={[styles.linha, primeira && styles.linhaPrimeira, ultima && styles.linhaUltima]}
      accessible
      accessibilityLabel={`${frase}.${valor ? ` ${valor.falado}.` : ''} ${selo.texto}. ${grupo}, ${hora}, por ${a.nomeResponsavel}`}
    >
      <View style={[styles.icone, { backgroundColor: fundo }]}>
        <Icone size={20} color={tinta} strokeWidth={2.3} />
      </View>
      <View style={[styles.textos, !ultima && styles.divisoria]}>
        <View style={styles.textosEsquerda}>
          <Text style={styles.frase} numberOfLines={2}>{frase}</Text>
          <Text style={styles.detalhe} numberOfLines={1}>{hora} · {a.nomeResponsavel}</Text>
        </View>
        {!!valor && (
          <Text style={[styles.valor, { color: COR_VALOR[valor.tom] }]} numberOfLines={1}>{valor.texto}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cor.fundo },
  conteudo: { width: '100%', maxWidth: LARGURA_MAXIMA, alignSelf: 'center', paddingHorizontal: 20 },

  cabecalho: { gap: 14, paddingBottom: 8 },
  linhaVoltar: { flexDirection: 'row' },
  titulo: { fontFamily: fonte.tituloForte, fontSize: 40, lineHeight: 46, letterSpacing: espacamentoTitulo(40), color: cor.musgo },
  filtros: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filtrosQuem: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 20 },
  rotuloQuem: { fontFamily: fonte.textoSemi, fontSize: 13, color: cor.textoSecundario, marginRight: 2 },

  cabecalhoGrupo: { fontFamily: fonte.textoForte, fontSize: 15, color: cor.textoSecundario, paddingTop: 18, paddingBottom: 8 },

  linha: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: cor.superficie, paddingLeft: 16 },
  linhaPrimeira: { borderTopLeftRadius: canto.cartao, borderTopRightRadius: canto.cartao, paddingTop: 4 },
  linhaUltima: { borderBottomLeftRadius: canto.cartao, borderBottomRightRadius: canto.cartao, paddingBottom: 4 },
  icone: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  textos: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 68, paddingVertical: 10, paddingRight: 16 },
  divisoria: { borderBottomWidth: 1, borderBottomColor: cor.divisoria },
  textosEsquerda: { flex: 1, gap: 2 },
  frase: { fontFamily: fonte.textoSemi, fontSize: 17, color: cor.musgo },
  detalhe: { fontFamily: fonte.texto, fontSize: 14, color: cor.textoSecundario },
  valor: { fontFamily: fonte.textoForte, fontSize: 17, fontVariant: ['tabular-nums'] },

  rodape: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 18 },
  rodapeErro: { gap: 10, paddingVertical: 18 },
  textoRodape: { fontFamily: fonte.textoMedio, fontSize: 15, color: cor.textoSecundario, textAlign: 'center', paddingVertical: 12 },
});
