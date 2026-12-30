import { Stack, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ErrorBanner } from '../../src/components/ErrorBanner';
import { EstadoErro, EstadoVazio, Esqueleto } from '../../src/components/EstadosLista';
import { FolhaInferior } from '../../src/components/FolhaInferior';
import { IconChart } from '../../src/components/icons';
import { BotaoPrincipal, BotaoVoltar, Chip } from '../../src/components/PecasOpcaoC';
import { PeriodFilter } from '../../src/components/PeriodFilter';
import { GraficoSeisMeses, ModoGrafico } from '../../src/components/relatorio/GraficoSeisMeses';
import { useBarraDeStatusEscura } from '../../src/hooks/useBarraDeStatusEscura';
import { useNumeroRolando } from '../../src/hooks/useNumeroRolando';
import { useEstiloEscala, usePressMotion } from '../../src/hooks/usePressMotion';
import { useReduceMotion } from '../../src/hooks/useReduceMotion';
import { clientesApi, recebimentosApi, relatoriosApi, saidasApi } from '../../src/services/api';
import { canto, cor, espacamentoTitulo, fonte, movimento } from '../../src/theme/opcaoC';
import { Periodo, RelatorioPeriodo } from '../../src/types';
import { formatCurrency, formatCurrencyCurto } from '../../src/utils/format';
import {
  AtalhoPeriodo, MesGrafico, NOMES_MESES, PeriodoFechado, descreverPeriodo, mesesDoGrafico, periodoAnterior,
  periodoDoAtalho, periodoDoMes, variacao,
} from '../../src/utils/relatorio';
import { exportarRelatorioPdf } from '../../src/utils/relatorioPdf';

/*
 * Relatórios: lucro do período em destaque (bloco escuro; vira "Prejuízo" em rosado se for negativo),
 * blocos Entrou, Saiu e A receber, e o gráfico dos últimos 6 meses. Tocar num mês sobe uma folha com o lucro dele
 * e um atalho para abrir o relatório completo daquele mês. "PDF" exporta o período escolhido.
 */

type Opcao = AtalhoPeriodo | 'personalizado' | 'mes';

const OPCOES: { id: Exclude<Opcao, 'mes'>; rotulo: string }[] = [
  { id: 'esta_semana', rotulo: 'Esta semana' },
  { id: 'este_mes', rotulo: 'Este mês' },
  { id: 'mes_anterior', rotulo: 'Mês anterior' },
  { id: 'tres_meses', rotulo: '3 meses' },
  { id: 'personalizado', rotulo: 'Outro período' },
];

const NO_PERIODO: Record<Opcao, string> = {
  esta_semana: 'nesta semana',
  este_mes: 'neste mês',
  mes_anterior: 'no mês anterior',
  tres_meses: 'nos últimos 3 meses',
  personalizado: 'neste período',
  mes: 'neste mês',
};

interface Totais {
  periodo: PeriodoFechado;
  atual: RelatorioPeriodo;
  anterior: RelatorioPeriodo | null;
  comparacao: string;
  aReceber: { total: number; clientes: number } | null;
  /** Quantas entradas e saídas no período; null se a consulta falhar. */
  quantidades: { entradas: number; saidas: number } | null;
}

type Grafico = { estado: 'carregando' } | { estado: 'ok'; meses: MesGrafico[] } | { estado: 'erro' };

const LARGURA_MAXIMA = 720;

const nomeDoMesDe = (iso: string) => NOMES_MESES[Number(iso.slice(5, 7)) - 1];

function textoDoLucro(opcao: Opcao, p: PeriodoFechado): string {
  if (opcao === 'esta_semana') return 'da semana';
  if (opcao === 'tres_meses') return 'dos 3 meses';
  if (p.dataInicio.slice(0, 7) === p.dataFim.slice(0, 7) && p.dataInicio.endsWith('-01')) return `de ${nomeDoMesDe(p.dataInicio)}`;
  return 'do período';
}

function textoDaComparacao(atalho: AtalhoPeriodo | null, p: PeriodoFechado): string {
  const anterior = periodoAnterior(p, atalho).periodo;
  if (atalho === 'este_mes') return `comparado aos mesmos dias de ${nomeDoMesDe(anterior.dataInicio)}`;
  if (atalho === 'mes_anterior' || (atalho === null && p.dataInicio.endsWith('-01') && p.dataInicio.slice(0, 7) === p.dataFim.slice(0, 7))) {
    return `comparado a ${nomeDoMesDe(anterior.dataInicio)}`;
  }
  return 'comparado ao período anterior';
}

export default function RelatoriosScreen() {
  const insets = useSafeAreaInsets();
  useBarraDeStatusEscura();

  const [opcao, setOpcao] = useState<Opcao>('este_mes');
  const [periodo, setPeriodo] = useState<PeriodoFechado | null>(null);
  const [totais, setTotais] = useState<Totais | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [grafico, setGrafico] = useState<Grafico>({ estado: 'carregando' });
  const [mesAberto, setMesAberto] = useState<MesGrafico | null>(null);
  const [modoGrafico, setModoGrafico] = useState<ModoGrafico>('lucro');
  const [mesEscolhido, setMesEscolhido] = useState(5);
  const [exportando, setExportando] = useState(false);
  const [erroPdf, setErroPdf] = useState<string | null>(null);
  const ultimaRequisicao = useRef(0);

  // O que está na tela agora, para refazer a conta ao voltar para ela.
  const naTela = useRef<{ periodo: PeriodoFechado; atalho: AtalhoPeriodo | null } | null>(null);

  const gerar = useCallback(async (p: PeriodoFechado, atalho: AtalhoPeriodo | null) => {
    naTela.current = { periodo: p, atalho };
    const id = ++ultimaRequisicao.current;
    setPeriodo(p);
    setCarregando(true);
    setErro(null);
    const comparacao = periodoAnterior(p, atalho);
    try {
      const [atual, anterior, clientes, entradas, saidas] = await Promise.all([
        relatoriosApi.periodo(p.dataInicio, p.dataFim),
        relatoriosApi.periodo(comparacao.periodo.dataInicio, comparacao.periodo.dataFim).catch(() => null),
        clientesApi.listar().catch(() => null),
        recebimentosApi.listar({ dataInicio: p.dataInicio, dataFim: p.dataFim }).catch(() => null),
        saidasApi.listar({ dataInicio: p.dataInicio, dataFim: p.dataFim }).catch(() => null),
      ]);
      if (id !== ultimaRequisicao.current) return;
      setTotais({
        periodo: p,
        atual,
        anterior,
        comparacao: textoDaComparacao(atalho, p),
        aReceber: clientes && {
          total: clientes.totalGeralPendente,
          clientes: clientes.itens.filter((c) => c.valorPendente > 0).length,
        },
        quantidades: entradas && saidas ? { entradas: entradas.length, saidas: saidas.length } : null,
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
    // Com o gráfico já na tela, a atualização é silenciosa (sem voltar ao bloco cinza).
    setGrafico((g) => (g.estado === 'ok' ? g : { estado: 'carregando' }));
    try {
      setGrafico({ estado: 'ok', meses: mesesDoGrafico(await relatoriosApi.mensal(6)) });
    } catch {
      setGrafico((g) => (g.estado === 'ok' ? g : { estado: 'erro' }));
    }
  }, []);

  // Ao abrir e ao voltar para a tela: um registro feito pelo "+" já aparece nos números.
  useFocusEffect(useCallback(() => {
    const { periodo: p, atalho } = naTela.current ?? { periodo: null, atalho: 'este_mes' as const };
    if (atalho) gerar(periodoDoAtalho(atalho), atalho);
    else if (p) gerar(p, null);
    carregarGrafico();
  }, [gerar, carregarGrafico]));

  function escolher(nova: Exclude<Opcao, 'mes'>) {
    setOpcao(nova);
    if (nova !== 'personalizado') gerar(periodoDoAtalho(nova), nova);
  }

  function aplicarPersonalizado(p: Periodo) {
    if (p.dataInicio && p.dataFim) gerar({ dataInicio: p.dataInicio, dataFim: p.dataFim }, null);
  }

  function abrirRelatorioDoMes(m: MesGrafico) {
    setMesAberto(null);
    const hoje = new Date();
    const chaveAtual = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
    const anterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
    const chaveAnterior = `${anterior.getFullYear()}-${String(anterior.getMonth() + 1).padStart(2, '0')}`;
    if (m.chave === chaveAtual) return escolher('este_mes');
    if (m.chave === chaveAnterior) return escolher('mes_anterior');
    setOpcao('mes');
    gerar(periodoDoMes(m.chave), null);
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

  const tentarDeNovo = () => periodo && gerar(periodo, opcao === 'personalizado' || opcao === 'mes' ? null : opcao);

  return (
    <View style={styles.tela}>
      <Stack.Screen options={{ headerShown: false, title: 'Relatórios' }} />
      <ScrollView
        contentContainerStyle={[styles.conteudo, { paddingTop: insets.top + 12 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.linhaTopo}>
          <BotaoVoltar />
          <BotaoPdf onPress={exportar} ocupado={exportando} desabilitado={!totais || carregando} />
        </View>
        <Text style={styles.titulo} accessibilityRole="header">Relatórios</Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.faixaChips}
          contentContainerStyle={styles.chips}
          accessibilityRole="radiogroup"
          accessibilityLabel="Período do relatório"
        >
          {OPCOES.map((o) => (
            <Chip key={o.id} rotulo={o.rotulo} selecionado={o.id === opcao} onPress={() => escolher(o.id)} />
          ))}
        </ScrollView>

        {opcao === 'mes' && !!periodo && <Text style={styles.periodoMes}>{descreverPeriodo(periodo)}</Text>}

        {!!erroPdf && <ErrorBanner message={erroPdf} />}

        {opcao === 'personalizado' && (
          <View style={styles.cartaoBranco}>
            <PeriodFilter obrigatorio textoBotao="Ver relatório" onApply={aplicarPersonalizado} />
          </View>
        )}

        {erro ? (
          <EstadoErro mensagem={erro} onRetry={tentarDeNovo} />
        ) : !totais ? (
          <View accessible accessibilityLabel="Carregando relatório">
            <Esqueleto linhas={1} altura={150} />
            <View style={styles.linhaBlocos}>
              {[0, 1, 2].map((i) => <View key={i} style={styles.blocoEsqueleto} />)}
            </View>
          </View>
        ) : !totais.atual.totalRecebimentos && !totais.atual.totalSaidas ? (
          <EstadoVazio
            Icone={IconChart}
            titulo={`Sem movimentos ${NO_PERIODO[opcao]}`}
            texto="Escolha outro período para ver os números."
            acao={opcao === 'este_mes'
              ? { rotulo: 'Ver mês anterior', onPress: () => escolher('mes_anterior') }
              : { rotulo: 'Ver este mês', onPress: () => escolher('este_mes') }}
          />
        ) : (
          <>
            <BlocoLucro totais={totais} rotulo={textoDoLucro(opcao, totais.periodo)} />
            <View style={styles.linhaBlocos}>
              <BlocoPequeno
                rotulo="Entrou"
                valor={totais.atual.totalRecebimentos}
                detalhe={totais.quantidades ? contar(totais.quantidades.entradas, 'entrada', 'entradas') : undefined}
                fundo={cor.entrouFundo}
                texto={cor.entrouTexto}
              />
              <BlocoPequeno
                rotulo="Saiu"
                valor={totais.atual.totalSaidas}
                detalhe={totais.quantidades ? contar(totais.quantidades.saidas, 'saída', 'saídas') : undefined}
                fundo={cor.saiuFundo}
                texto={cor.saiuTexto}
              />
              <BlocoPequeno
                rotulo="A receber"
                valor={totais.aReceber?.total ?? null}
                detalhe={!totais.aReceber ? 'indisponível' : totais.aReceber.clientes === 1 ? '1 cliente' : `${totais.aReceber.clientes} clientes`}
                fundo={cor.receberFundo}
                texto={cor.receberTexto}
              />
            </View>
          </>
        )}

        <View style={styles.cartaoGrafico}>
          <View style={styles.cabecalhoGrafico}>
            <Text style={styles.tituloGrafico} accessibilityRole="header">Últimos 6 meses</Text>
            <Text style={styles.dicaGrafico}>toque ou arraste</Text>
          </View>
          <View style={styles.alternador} accessibilityRole="tablist">
            {(['lucro', 'entrouSaiu'] as const).map((m) => {
              const ativo = modoGrafico === m;
              return (
                <Pressable
                  key={m}
                  style={[styles.opcaoAlternador, ativo && styles.opcaoAtiva]}
                  onPress={() => setModoGrafico(m)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: ativo }}
                >
                  <Text style={[styles.textoAlternador, ativo && styles.textoAlternadorAtivo]}>{m === 'lucro' ? 'Lucro' : 'Entrou × Saiu'}</Text>
                </Pressable>
              );
            })}
          </View>
          {grafico.estado === 'carregando' && <View style={styles.graficoVazio} accessible accessibilityLabel="Carregando o gráfico" />}
          {grafico.estado === 'erro' && (
            <View style={styles.graficoErro}>
              <Text style={styles.textoGrafico}>Não foi possível carregar o gráfico. Confira a conexão.</Text>
              <BotaoPrincipal rotulo="Tentar de novo" onPress={carregarGrafico} secundario />
            </View>
          )}
          {grafico.estado === 'ok' && (
            grafico.meses.every((m) => !m.entradas && !m.saidas)
              ? <Text style={styles.textoGrafico}>Nenhuma entrada ou saída nos últimos 6 meses.</Text>
              : (
                <>
                  <GraficoSeisMeses
                    meses={grafico.meses}
                    modo={modoGrafico}
                    selecionado={Math.min(mesEscolhido, grafico.meses.length - 1)}
                    onSelecionar={setMesEscolhido}
                  />
                  {modoGrafico === 'entrouSaiu' && (
                    <View style={styles.legenda} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                      <ItemLegenda corPonto={cor.destaque} texto="Entrou" />
                      <ItemLegenda corPonto="#E89A8C" texto="Saiu" />
                    </View>
                  )}
                  <LinhaDoMes
                    mes={grafico.meses[Math.min(mesEscolhido, grafico.meses.length - 1)]}
                    onAbrir={setMesAberto}
                  />
                </>
              )
          )}
        </View>
      </ScrollView>

      <FolhaInferior visivel={!!mesAberto} onFechar={() => setMesAberto(null)} rotulo={mesAberto ? `Resumo de ${mesAberto.nome}` : 'Resumo do mês'}>
        {!!mesAberto && <ResumoDoMes mes={mesAberto} onAbrir={() => abrirRelatorioDoMes(mesAberto)} />}
      </FolhaInferior>
    </View>
  );
}

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

function LinhaDoMes({ mes, onAbrir }: { mes: MesGrafico; onAbrir: (m: MesGrafico) => void }) {
  const prejuizo = mes.lucro < 0;
  return (
    <Pressable
      onPress={() => onAbrir(mes)}
      style={({ pressed }) => [styles.linhaMes, pressed && styles.linhaMesPressionada]}
      accessibilityRole="button"
      accessibilityLabel={`${prejuizo ? 'Prejuízo' : 'Lucro'} de ${mes.nome}: ${formatCurrency(Math.abs(mes.lucro))}`}
      accessibilityHint="Mostra o resumo do mês"
    >
      <Text style={styles.textoLinhaMes} numberOfLines={1}>
        {prejuizo ? 'Prejuízo' : 'Lucro'} de {mes.nome}{' '}
        <Text style={[styles.valorLinhaMes, prejuizo && { color: cor.negativo }]}>{formatCurrencyCurto(Math.abs(mes.lucro))}</Text>
      </Text>
      <Text style={styles.verMes}>Ver mês ›</Text>
    </Pressable>
  );
}

function BotaoPdf({ onPress, ocupado, desabilitado }: { onPress: () => void; ocupado: boolean; desabilitado: boolean }) {
  const { onPressIn, onPressOut, progresso } = usePressMotion();
  const escala = useEstiloEscala(progresso, movimento.escalaToque);
  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={desabilitado || ocupado}
      accessibilityRole="button"
      accessibilityLabel="Exportar PDF"
      accessibilityHint="Abre a janela de impressão, onde você pode salvar como PDF"
      accessibilityState={{ disabled: desabilitado, busy: ocupado }}
    >
      <Animated.View style={[styles.pdf, (desabilitado || ocupado) && styles.pdfInativo, escala]}>
        <Text style={styles.setaPdf}>↓</Text>
        <Text style={styles.textoPdf}>{ocupado ? 'Gerando…' : 'PDF'}</Text>
      </Animated.View>
    </Pressable>
  );
}

function BlocoLucro({ totais, rotulo }: { totais: Totais; rotulo: string }) {
  const reduzir = useReduceMotion();
  const { atual, anterior } = totais;
  const prejuizo = atual.resultado < 0;
  const rolando = useNumeroRolando(Math.abs(atual.resultado), reduzir, true);
  const pct = anterior ? variacao(atual.resultado, anterior.resultado) : null;
  const fundo = prejuizo ? cor.saiuFundo : cor.musgo;
  const texto = prejuizo ? cor.saiuTexto : cor.sobreEscuro;
  const titulo = `${prejuizo ? 'Prejuízo' : 'Lucro'} ${rotulo}`;
  return (
    <View
      style={[styles.blocoLucro, { backgroundColor: fundo }]}
      accessible
      accessibilityLabel={`${titulo}: ${formatCurrency(Math.abs(atual.resultado))}.${pct !== null ? ` ${Math.abs(pct)}% ${pct >= 0 ? 'a mais' : 'a menos'}, ${totais.comparacao}.` : ''}`}
    >
      <View style={styles.linhaLucro}>
        <Text style={[styles.rotuloLucro, { color: texto }]}>{titulo}</Text>
        {pct !== null && (
          <View style={[styles.selo, { backgroundColor: prejuizo ? 'rgba(90,30,20,0.1)' : 'rgba(213,230,203,0.16)' }]}>
            <Text style={[styles.textoSelo, { color: prejuizo ? cor.saiuTexto : cor.barraDoMes }]}>
              {pct >= 0 ? '↑' : '↓'} {Math.abs(pct)}%
            </Text>
          </View>
        )}
      </View>
      <Text style={[styles.valorLucro, { color: texto }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {formatCurrencyCurto(rolando ?? Math.abs(atual.resultado))}
      </Text>
      {pct !== null && <Text style={[styles.comparacao, { color: texto }]}>{totais.comparacao}</Text>}
    </View>
  );
}

function BlocoPequeno({ rotulo, valor, detalhe, fundo, texto }: {
  rotulo: string; valor: number | null; detalhe?: string; fundo: string; texto: string;
}) {
  const reduzir = useReduceMotion();
  const rolando = useNumeroRolando(valor, reduzir, true);
  const semCifrao = (v: number) => formatCurrencyCurto(v).replace(/^R\$\s?/, '');
  const mostrado = valor === null ? '—' : semCifrao(rolando ?? valor);
  // Tamanho pelo valor final (não pelo que está rolando), para o número longo caber inteiro e não mudar no caminho.
  const letras = valor === null ? 1 : semCifrao(valor).length;
  const fontSize = letras <= 5 ? 30 : letras <= 7 ? 23 : letras <= 9 ? 18 : 15;
  return (
    <View
      style={[styles.blocoPequeno, { backgroundColor: fundo }]}
      accessible
      accessibilityLabel={`${rotulo}: ${valor === null ? 'indisponível' : formatCurrency(valor)}${detalhe ? `, ${detalhe}` : ''}`}
    >
      <Text style={[styles.rotuloPequeno, { color: texto }]} numberOfLines={1}>{rotulo}</Text>
      <Text style={[styles.valorPequeno, { color: texto, fontSize, letterSpacing: espacamentoTitulo(fontSize) }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{mostrado}</Text>
      {!!detalhe && <Text style={[styles.detalhePequeno, { color: texto }]} numberOfLines={1}>{detalhe}</Text>}
    </View>
  );
}

function ItemLegenda({ corPonto, texto }: { corPonto: string; texto: string }) {
  return (
    <View style={styles.itemLegenda}>
      <View style={[styles.ponto, { backgroundColor: corPonto }]} />
      <Text style={styles.textoLegenda}>{texto}</Text>
    </View>
  );
}

function ResumoDoMes({ mes, onAbrir }: { mes: MesGrafico; onAbrir: () => void }) {
  const prejuizo = mes.lucro < 0;
  const ano = mes.chave.slice(0, 4);
  const nome = `${mes.nome.charAt(0).toLocaleUpperCase('pt-BR')}${mes.nome.slice(1)}`;
  return (
    <>
      <Text style={styles.folhaRotulo}>{nome} de {ano}</Text>
      <Text style={[styles.folhaTitulo, prejuizo && { color: cor.saiuTexto }]} accessibilityRole="header" adjustsFontSizeToFit numberOfLines={1}>
        {prejuizo ? 'Prejuízo' : 'Lucro'} de {formatCurrencyCurto(Math.abs(mes.lucro))}
      </Text>
      <View style={styles.folhaBlocos}>
        <View style={[styles.folhaBloco, { backgroundColor: cor.entrouFundo }]}>
          <Text style={[styles.rotuloPequeno, { color: cor.entrouTexto }]}>Entrou</Text>
          <Text style={[styles.folhaValor, { color: cor.entrouTexto }]} numberOfLines={1} adjustsFontSizeToFit>{formatCurrencyCurto(mes.entradas)}</Text>
        </View>
        <View style={[styles.folhaBloco, { backgroundColor: cor.saiuFundo }]}>
          <Text style={[styles.rotuloPequeno, { color: cor.saiuTexto }]}>Saiu</Text>
          <Text style={[styles.folhaValor, { color: cor.saiuTexto }]} numberOfLines={1} adjustsFontSizeToFit>{formatCurrencyCurto(mes.saidas)}</Text>
        </View>
      </View>
      <BotaoPrincipal rotulo={`Ver relatório de ${mes.nome}`} onPress={onAbrir} />
    </>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cor.fundo },
  conteudo: { width: '100%', maxWidth: LARGURA_MAXIMA, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 32, gap: 14 },

  linhaTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pdf: {
    flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 18,
    borderRadius: canto.pilula, backgroundColor: cor.superficie,
  },
  pdfInativo: { opacity: 0.5 },
  setaPdf: { fontFamily: fonte.textoForte, fontSize: 17, color: cor.musgo },
  textoPdf: { fontFamily: fonte.textoForte, fontSize: 16, color: cor.musgo },
  titulo: { fontFamily: fonte.tituloForte, fontSize: 40, lineHeight: 46, letterSpacing: espacamentoTitulo(40), color: cor.musgo },
  faixaChips: { marginHorizontal: -20, flexGrow: 0 },
  chips: { gap: 8, paddingHorizontal: 20, paddingVertical: 4 },
  periodoMes: { fontFamily: fonte.textoSemi, fontSize: 15, color: cor.textoSecundario },

  cartaoBranco: { backgroundColor: cor.superficie, borderRadius: canto.cartao, padding: 20 },

  blocoLucro: { borderRadius: canto.bloco, paddingVertical: 20, paddingHorizontal: 22, gap: 4 },
  linhaLucro: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  rotuloLucro: { flex: 1, fontFamily: fonte.textoSemi, fontSize: 17 },
  selo: { borderRadius: canto.pilula, paddingHorizontal: 10, paddingVertical: 4 },
  textoSelo: { fontFamily: fonte.textoForte, fontSize: 14, fontVariant: ['tabular-nums'] },
  valorLucro: { fontFamily: fonte.tituloForte, fontSize: 56, lineHeight: 64, letterSpacing: espacamentoTitulo(56), fontVariant: ['tabular-nums'] },
  comparacao: { fontFamily: fonte.textoMedio, fontSize: 15, opacity: 0.8 },

  linhaBlocos: { flexDirection: 'row', gap: 10, marginTop: 0 },
  blocoEsqueleto: { flex: 1, height: 110, borderRadius: canto.cartao, backgroundColor: cor.esqueleto, marginTop: 12 },
  blocoPequeno: { flex: 1, borderRadius: canto.cartao, paddingVertical: 14, paddingHorizontal: 14, gap: 2, minHeight: 110 },
  rotuloPequeno: { fontFamily: fonte.textoSemi, fontSize: 15 },
  valorPequeno: { fontFamily: fonte.tituloForte, lineHeight: 38, fontVariant: ['tabular-nums'] },
  detalhePequeno: { fontFamily: fonte.textoMedio, fontSize: 13, opacity: 0.8 },

  cartaoGrafico: { backgroundColor: cor.superficie, borderRadius: canto.bloco, paddingVertical: 18, paddingHorizontal: 18, gap: 12 },
  cabecalhoGrafico: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dicaGrafico: { fontFamily: fonte.textoMedio, fontSize: 14, color: cor.textoSecundario },
  alternador: { flexDirection: 'row', backgroundColor: cor.tecla, borderRadius: canto.pilula, padding: 4 },
  opcaoAlternador: { flex: 1, minHeight: 40, borderRadius: canto.pilula, alignItems: 'center', justifyContent: 'center' },
  opcaoAtiva: { backgroundColor: cor.superficie },
  textoAlternador: { fontFamily: fonte.textoSemi, fontSize: 15, color: cor.textoSecundario },
  textoAlternadorAtivo: { color: cor.musgo },
  linhaMes: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10,
    minHeight: 48, borderRadius: 16, paddingHorizontal: 14, backgroundColor: cor.fundo,
  },
  linhaMesPressionada: { opacity: 0.7 },
  textoLinhaMes: { flex: 1, fontFamily: fonte.textoMedio, fontSize: 15, color: cor.textoSecundario },
  valorLinhaMes: { fontFamily: fonte.textoForte, color: cor.musgo },
  verMes: { fontFamily: fonte.textoForte, fontSize: 15, color: cor.destaque },
  tituloGrafico: { fontFamily: fonte.textoForte, fontSize: 19, color: cor.musgo },
  legenda: { flexDirection: 'row', justifyContent: 'center', gap: 16 },
  itemLegenda: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ponto: { width: 9, height: 9, borderRadius: 5 },
  textoLegenda: { fontFamily: fonte.textoSemi, fontSize: 14, color: cor.textoSecundario },
  graficoVazio: { height: 204, borderRadius: 16, backgroundColor: cor.esqueleto },
  graficoErro: { gap: 12, paddingVertical: 12 },
  textoGrafico: { fontFamily: fonte.textoMedio, fontSize: 16, color: cor.textoSecundario, paddingVertical: 16 },

  folhaRotulo: { fontFamily: fonte.textoSemi, fontSize: 16, color: cor.textoSecundario },
  folhaTitulo: { fontFamily: fonte.tituloForte, fontSize: 40, lineHeight: 46, letterSpacing: espacamentoTitulo(40), color: cor.musgo, marginTop: -8 },
  folhaBlocos: { flexDirection: 'row', gap: 10 },
  folhaBloco: { flex: 1, borderRadius: canto.cartao, paddingVertical: 14, paddingHorizontal: 16, gap: 2 },
  folhaValor: { fontFamily: fonte.tituloForte, fontSize: 26, letterSpacing: espacamentoTitulo(26), fontVariant: ['tabular-nums'] },
});
