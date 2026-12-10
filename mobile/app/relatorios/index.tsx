import { Stack } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useBarraDeStatusEscura } from '../../src/hooks/useBarraDeStatusEscura';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../src/components/Button';
import { ErrorBanner } from '../../src/components/ErrorBanner';
import { EstadoErro, EstadoVazio } from '../../src/components/EstadosLista';
import { IconChart, IconReceipt } from '../../src/components/icons';
import { PeriodFilter } from '../../src/components/PeriodFilter';
import { GraficoMeses } from '../../src/components/relatorio/GraficoMeses';
import { KpiCard } from '../../src/components/relatorio/KpiCard';
import { colors, fonts, radius, shadow } from '../../src/constants/theme';
import { clientesApi, relatoriosApi } from '../../src/services/api';
import { Periodo, RelatorioPeriodo } from '../../src/types';
import { formatCurrency } from '../../src/utils/format';
import {
  AtalhoPeriodo, MesGrafico, PeriodoFechado, descreverPeriodo, mesesDoGrafico, periodoAnterior, periodoDoAtalho,
  variacao,
} from '../../src/utils/relatorio';
import { exportarRelatorioPdf } from '../../src/utils/relatorioPdf';
import { EntradaPorCirculo } from '../../src/components/EntradaPorCirculo';

type Opcao = AtalhoPeriodo | 'personalizado';

// Os 4 do canvas + "Outro período" (datas livres).
const OPCOES: { id: Opcao; rotulo: string }[] = [
  { id: 'esta_semana', rotulo: 'Esta semana' },
  { id: 'este_mes', rotulo: 'Este mês' },
  { id: 'mes_anterior', rotulo: 'Mês anterior' },
  { id: 'tres_meses', rotulo: '3 meses' },
  { id: 'personalizado', rotulo: 'Outro período' },
];

// "Sem movimentos …" no estado vazio.
const NO_PERIODO: Record<Opcao, string> = {
  esta_semana: 'nesta semana',
  este_mes: 'neste mês',
  mes_anterior: 'no mês anterior',
  tres_meses: 'nos últimos 3 meses',
  personalizado: 'neste período',
};

interface Totais {
  periodo: PeriodoFechado;
  atual: RelatorioPeriodo;
  /** Período de comparação; null se a consulta falhar (os cartões ficam sem a %). */
  anterior: RelatorioPeriodo | null;
  rotuloAnterior: string;
  /** Total a receber de todos os clientes, hoje; null se a consulta falhar. */
  aReceber: { total: number; clientes: number } | null;
}

type Grafico = { estado: 'carregando' } | { estado: 'ok'; meses: MesGrafico[] } | { estado: 'erro' };

function RelatoriosScreenConteudo() {
  const insets = useSafeAreaInsets();
  useBarraDeStatusEscura();
  const { width } = useWindowDimensions();
  const margem = width >= 900 ? 24 : 20;

  const [opcao, setOpcao] = useState<Opcao>('este_mes');
  const [periodo, setPeriodo] = useState<PeriodoFechado | null>(null);
  const [totais, setTotais] = useState<Totais | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [grafico, setGrafico] = useState<Grafico>({ estado: 'carregando' });
  const [exportando, setExportando] = useState(false);
  const [erroPdf, setErroPdf] = useState<string | null>(null);
  // Se a pessoa trocar de período antes da resposta chegar, a resposta antiga é ignorada.
  const ultimaRequisicao = useRef(0);

  const gerar = useCallback(async (p: PeriodoFechado, atalho: AtalhoPeriodo | null) => {
    const id = ++ultimaRequisicao.current;
    setPeriodo(p);
    setCarregando(true);
    setErro(null);
    const comparacao = periodoAnterior(p, atalho);
    try {
      // Os totais oficiais vêm do servidor. Comparação e "a receber" são extras: se falharem, o resto aparece.
      const [atual, anterior, clientes] = await Promise.all([
        relatoriosApi.periodo(p.dataInicio, p.dataFim),
        relatoriosApi.periodo(comparacao.periodo.dataInicio, comparacao.periodo.dataFim).catch(() => null),
        clientesApi.listar().catch(() => null),
      ]);
      if (id !== ultimaRequisicao.current) return;
      setTotais({
        periodo: p,
        atual,
        anterior,
        rotuloAnterior: comparacao.rotulo,
        aReceber: clientes && {
          total: clientes.totalGeralPendente,
          clientes: clientes.itens.filter((c) => c.valorPendente > 0).length,
        },
      });
    } catch (e) {
      if (id !== ultimaRequisicao.current) return;
      setTotais(null);
      setErro(e instanceof Error ? e.message : 'Não foi possível gerar o relatório.');
    } finally {
      if (id === ultimaRequisicao.current) setCarregando(false);
    }
  }, []);

  const carregarGrafico = useCallback(async () => {
    setGrafico({ estado: 'carregando' });
    try {
      // Os totais de cada mês vêm prontos do servidor: o app não baixa entradas e saídas para somar.
      setGrafico({ estado: 'ok', meses: mesesDoGrafico(await relatoriosApi.mensal(6)) });
    } catch {
      setGrafico({ estado: 'erro' });
    }
  }, []);

  // Abre já mostrando o mês atual, para a tela nunca começar vazia.
  useEffect(() => {
    gerar(periodoDoAtalho('este_mes'), 'este_mes');
    carregarGrafico();
  }, [gerar, carregarGrafico]);

  function escolher(nova: Opcao) {
    setOpcao(nova);
    if (nova !== 'personalizado') gerar(periodoDoAtalho(nova), nova);
  }

  function aplicarPersonalizado(p: Periodo) {
    if (p.dataInicio && p.dataFim) gerar({ dataInicio: p.dataInicio, dataFim: p.dataFim }, null);
  }

  async function exportar() {
    if (!totais) return;
    setErroPdf(null);
    setExportando(true);
    try {
      await exportarRelatorioPdf({
        periodo: descreverPeriodo(totais.periodo),
        relatorio: totais.atual,
        aReceber: totais.aReceber?.total ?? null,
        meses: grafico.estado === 'ok' ? grafico.meses : null,
      });
    } catch {
      setErroPdf('Não foi possível abrir a janela do PDF. Tente de novo.');
    } finally {
      setExportando(false);
    }
  }

  const tentarDeNovo = () => periodo && gerar(periodo, opcao === 'personalizado' ? null : opcao);

  return (
    <View style={styles.tela}>
      <Stack.Screen options={{ headerShown: false, title: 'Relatórios' }} />
      <ScrollView
        contentContainerStyle={[
          styles.conteudo,
          { paddingHorizontal: margem, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.cabecalho}>
          <View style={styles.tituloBloco}>
            <View style={styles.titulos}>
              <Text style={styles.titulo} accessibilityRole="header">Relatórios</Text>
              {!!periodo && <Text style={styles.subtitulo}>{descreverPeriodo(periodo)}</Text>}
            </View>
          </View>

          <View style={styles.acoes}>
            <View style={styles.segmentos} accessibilityRole="radiogroup" accessibilityLabel="Período do relatório">
              {OPCOES.map((o) => {
                const ativo = o.id === opcao;
                return (
                  <Pressable
                    key={o.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: ativo, checked: ativo }}
                    accessibilityLabel={o.rotulo}
                    onPress={() => escolher(o.id)}
                    hitSlop={{ top: 2, bottom: 2 }}
                    android_ripple={{ color: colors.ripple }}
                    style={({ pressed }) => [styles.segmento, ativo && styles.segmentoAtivo, pressed && !ativo && styles.segmentoPressionado]}
                  >
                    <Text style={[styles.textoSegmento, ativo && styles.textoSegmentoAtivo]}>{o.rotulo}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Button
              label="Exportar PDF"
              compact
              elevated
              icon={(cor) => <IconReceipt size={20} color={cor} strokeWidth={2.2} />}
              onPress={exportar}
              loading={exportando}
              disabled={!totais || carregando}
              hint="Abre a janela de impressão, onde você pode salvar como PDF"
            />
          </View>
        </View>

        {!!erroPdf && <ErrorBanner message={erroPdf} />}

        {opcao === 'personalizado' && (
          <View style={styles.cartaoBranco}>
            <PeriodFilter obrigatorio textoBotao="Ver relatório" onApply={aplicarPersonalizado} />
          </View>
        )}

        {erro ? (
          <EstadoErro mensagem={erro} onRetry={tentarDeNovo} />
        ) : !totais ? (
          // Só na primeira carga. Ao trocar de período, os cartões ficam e os valores trocam com fade (KpiCard).
          <View style={styles.carregando} accessible accessibilityLabel="Carregando relatório" accessibilityLiveRegion="polite">
            <Text style={styles.textoCarregando}>Carregando relatório…</Text>
            <View style={styles.grade}>
              {[0, 1, 2, 3].map((i) => <View key={i} style={styles.cartaoVazio} />)}
            </View>
          </View>
        ) : !totais.atual.totalRecebimentos && !totais.atual.totalSaidas ? (
          // Período sem entradas nem saídas: em vez de quatro cartões com R$ 0,00, diz o que fazer (canvas, tela 13).
          <EstadoVazio
            Icone={IconChart}
            titulo={`Sem movimentos ${NO_PERIODO[opcao]}`}
            texto="Escolha outro período para ver os números."
            acao={opcao === 'este_mes'
              ? { rotulo: 'Ver mês anterior', onPress: () => escolher('mes_anterior') }
              : { rotulo: 'Ver este mês', onPress: () => escolher('este_mes') }}
          />
        ) : (
          <Cartoes totais={totais} />
        )}

        <View style={styles.cartaoGrafico}>
          <View style={styles.cabecalhoGrafico}>
            <Text style={styles.tituloGrafico} accessibilityRole="header">Últimos 6 meses</Text>
            <Text style={styles.notaGrafico}>Toque num mês para ver o lucro.</Text>
          </View>
          {grafico.estado === 'carregando' && <View style={styles.graficoVazio} accessible accessibilityLabel="Carregando o gráfico" />}
          {grafico.estado === 'erro' && (
            <View style={styles.graficoErro}>
              <Text style={styles.textoGraficoErro}>Não foi possível carregar o gráfico. Confira a conexão.</Text>
              <Button label="Tentar de novo" variant="outline" compact onPress={carregarGrafico} />
            </View>
          )}
          {grafico.estado === 'ok' && (
            grafico.meses.every((m) => !m.entradas && !m.saidas)
              ? <Text style={styles.textoGraficoErro}>Nenhuma entrada ou saída nos últimos 6 meses.</Text>
              : <GraficoMeses meses={grafico.meses} />
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/** Os 4 cartões do canvas. A % só aparece quando existe período anterior para comparar. */
function Cartoes({ totais }: { totais: Totais }) {
  const { atual, anterior, rotuloAnterior, aReceber } = totais;
  const prejuizo = atual.resultado < 0;

  function comparar(valor: number, antes: number | undefined) {
    const pct = anterior && antes !== undefined ? variacao(valor, antes) : null;
    if (pct === null) return { rodape: `Sem dados ${rotuloAnterior} para comparar` };
    if (pct === 0) return { rodape: `Mesmo valor que ${rotuloAnterior}` };
    return {
      rodape: `${Math.abs(pct)}% a ${pct > 0 ? 'mais' : 'menos'} que ${rotuloAnterior}`,
      seta: pct > 0 ? ('sobe' as const) : ('desce' as const),
    };
  }

  const entradas = comparar(atual.totalRecebimentos, anterior?.totalRecebimentos);
  const saidas = comparar(atual.totalSaidas, anterior?.totalSaidas);
  const qtd = aReceber?.clientes ?? 0;

  return (
    <View style={styles.grade}>
      <KpiCard tom="entradas" rotulo="Entradas" valor={formatCurrency(atual.totalRecebimentos)} {...entradas} />
      <KpiCard tom="saidas" rotulo="Saídas" valor={formatCurrency(atual.totalSaidas)} {...saidas} />
      <KpiCard
        tom="receber"
        rotulo="A receber"
        valor={aReceber ? formatCurrency(aReceber.total) : 'Indisponível'}
        rodape={!aReceber ? 'Não foi possível consultar agora' : qtd === 0 ? 'Todos os clientes em dia' : `De ${qtd} ${qtd === 1 ? 'cliente' : 'clientes'}, hoje`}
      />
      <KpiCard
        tom={prejuizo ? 'prejuizo' : 'lucro'}
        rotulo={prejuizo ? 'Prejuízo' : 'Lucro'}
        valor={formatCurrency(Math.abs(atual.resultado))}
        rodape={prejuizo ? 'Saídas maiores que as entradas' : 'Entradas menos saídas'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.bg },
  conteudo: { width: '100%', maxWidth: 1280, alignSelf: 'center', gap: 14 },

  cabecalho: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16, marginBottom: 4 },
  tituloBloco: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  titulos: { gap: 4 },
  titulo: { fontFamily: fonts.heavy, fontSize: 36, lineHeight: 42, letterSpacing: -0.7, color: colors.ink },
  subtitulo: { fontFamily: fonts.semibold, fontSize: 17, color: colors.muted },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14 },
  segmentos: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 4, padding: 4,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft, borderRadius: 28,
  },
  // overflow: a onda do toque fica dentro da pílula.
  segmento: { minHeight: 44, paddingHorizontal: 18, borderRadius: 22, justifyContent: 'center', overflow: 'hidden' },
  segmentoAtivo: { backgroundColor: colors.action },
  segmentoPressionado: { backgroundColor: colors.tint },
  textoSegmento: { fontFamily: fonts.bold, fontSize: 16, color: colors.muted },
  textoSegmentoAtivo: { color: colors.onDark },

  cartaoBranco: {
    backgroundColor: colors.surface, borderRadius: radius.row, borderWidth: 1, borderColor: colors.borderSoft,
    padding: 20, ...shadow.card,
  },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  cartaoVazio: { flexGrow: 1, flexBasis: 240, height: 130, borderRadius: 18, backgroundColor: colors.skeleton },
  carregando: { gap: 10 },
  textoCarregando: { fontFamily: fonts.semibold, fontSize: 17, color: colors.muted },

  cartaoGrafico: {
    backgroundColor: colors.surface, borderRadius: radius.row, borderWidth: 1, borderColor: colors.borderSoft,
    paddingVertical: 18, paddingHorizontal: 22, gap: 8, ...shadow.card,
  },
  cabecalhoGrafico: { gap: 2 },
  tituloGrafico: { fontFamily: fonts.bold, fontSize: 19, color: colors.ink },
  notaGrafico: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted },
  graficoVazio: { height: 400, borderRadius: 16, backgroundColor: colors.skeleton },
  graficoErro: { alignItems: 'flex-start', gap: 12, paddingVertical: 24 },
  textoGraficoErro: { fontFamily: fonts.semibold, fontSize: 17, color: colors.muted, paddingVertical: 24 },
});

/** Aberta pela transição em círculo da tela inicial: fade de entrada e de saída por cima do fundo musgo. */
export default function RelatoriosScreen() {
  return (
    <EntradaPorCirculo>
      <RelatoriosScreenConteudo />
    </EntradaPorCirculo>
  );
}
