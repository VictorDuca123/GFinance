import { Href, useRouter } from 'expo-router';
import { ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AvisoDesatualizado } from '../src/components/EstadosLista';
import { DuplicadosNoInicio } from '../src/components/DuplicadosNoInicio';
import { IconArrowIn, IconArrowOut, IconProps } from '../src/components/icons';
import { MenuSuperior } from '../src/components/MenuSuperior';
import { useEstiloEscala, usePressMotion } from '../src/hooks/usePressMotion';
import { useNumeroRolando } from '../src/hooks/useNumeroRolando';
import { useBarraDeStatusEscura } from '../src/hooks/useBarraDeStatusEscura';
import { useReduceMotion } from '../src/hooks/useReduceMotion';
import { useScreenData } from '../src/hooks/useScreenData';
import { clientesApi, duplicadosApi, recebimentosApi, relatoriosApi, saidasApi } from '../src/services/api';
import { canto, cor, espacamentoTitulo, fonte, movimento, tamanho } from '../src/theme/opcaoC';
import { cascata, duracao, mola } from '../src/theme/motion';
import { RelatorioMes, RelatorioPeriodo } from '../src/types';
import { comHora, formatCurrencyCurto, formatDate, todayISO } from '../src/utils/format';

/*
 * Início (novo visual, "blocos expressivos"): o mês em 2 segundos, sem ler.
 * - Aviso de possível repetido, acima de tudo, com Manter e Excluir (só quando existe um).
 * - Título: quanto o mês rendeu (entrou - saiu), comparado com o mês anterior; o valor "rola" do zero ao abrir.
 * - Grade 2x2: Entrou (abre as entradas), Saiu (abre Pagamentos), A receber (abre Clientes) e Relatórios.
 * - Últimos registros do mês (entradas e saídas).
 * - Menu de três tracinhos (topo): Histórico e Sair.
 */

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const ULTIMOS_REGISTROS = 4;
const ALTURA_DO_BLOCO = 140;
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const LARGURA_MAXIMA = 720;

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const nomeDoMes = (aaaamm: string) => MESES[Number(aaaamm.slice(5, 7)) - 1] ?? '';

interface Registro { chave: string; tipo: 'entrada' | 'saida'; nome: string; valor: number; data: string; dataHora?: string; id: number }

export default function InicioScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduzir = useReduceMotion();

  useBarraDeStatusEscura();

  const hoje = todayISO();
  const inicioDoMes = `${hoje.slice(0, 8)}01`;
  // Comparação justa: do dia 1 até o mesmo dia do mês passado (ou o último dia dele, se for mais curto).
  const { inicio: inicioAnterior, fim: fimAnterior } = mesmoPeriodoDoMesAnterior(hoje);

  const { data, atualizando, error, reload } = useScreenData(async () => {
    const [meses, clientes, entradas, saidas, parcialAnterior, duplicados] = await Promise.all([
      relatoriosApi.mensal(6),
      clientesApi.listar().catch(() => null),
      recebimentosApi.listar({ dataInicio: inicioDoMes, dataFim: hoje }).catch(() => []),
      saidasApi.listar({ dataInicio: inicioDoMes, dataFim: hoje }).catch(() => []),
      relatoriosApi.periodo(inicioAnterior, fimAnterior).catch(() => null),
      duplicadosApi.listar().catch(() => []),
    ]);
    const registros: Registro[] = [
      ...entradas.map((r) => ({ chave: `e${r.id}`, tipo: 'entrada' as const, nome: r.clienteNome, valor: r.valor, data: r.data, dataHora: r.dataHora, id: r.id })),
      ...saidas.map((s) => ({
        chave: `s${s.id}`, tipo: 'saida' as const, nome: s.fornecedorNome || s.descricao || 'Saída', valor: s.valor, data: s.data, dataHora: s.dataHora, id: s.id,
      })),
    ].sort((a, b) => (a.data === b.data ? b.id - a.id : b.data.localeCompare(a.data))).slice(0, ULTIMOS_REGISTROS);
    return { meses, clientes, registros, parcialAnterior, duplicados };
  }, [inicioDoMes, hoje, inicioAnterior, fimAnterior]);

  const atual: RelatorioMes | undefined = data?.meses[data.meses.length - 1];
  const anterior: RelatorioMes | undefined = data?.meses[data.meses.length - 2];
  const mes = maiuscula(nomeDoMes(atual?.mes ?? hoje.slice(0, 7)));
  const resultado = atual?.resultado ?? null;
  const valorRolando = useNumeroRolando(resultado, reduzir);

  const devendo = data?.clientes?.itens.filter((c) => c.valorPendente > 0).length ?? null;
  const aReceber = data?.clientes?.totalGeralPendente ?? null;

  return (
    <View style={styles.tela}>
      <ScrollView
        contentContainerStyle={[styles.conteudo, { paddingTop: insets.top + 12 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={atualizando} onRefresh={reload} progressViewOffset={insets.top} tintColor={cor.musgo} colors={[cor.musgo]} />}
      >
        <View style={styles.coluna}>
          <View style={styles.topo}>
            <Text style={styles.marca} accessibilityRole="header">GFinance</Text>
            <MenuSuperior />
          </View>

          <DuplicadosNoInicio duplicados={data?.duplicados ?? []} />

          <Animated.Text entering={reduzir ? undefined : FadeInUp.duration(duracao.media)} style={styles.data}>{dataPorExtenso(hoje)}</Animated.Text>

          {!!error && !!data && <AvisoDesatualizado />}
          {error && !data ? (
            <View style={styles.erro} accessibilityRole="alert">
              <Text style={styles.textoErro}>{error}</Text>
              <Pressable onPress={reload} style={styles.botaoErro} accessibilityRole="button">
                <Text style={styles.textoBotaoErro}>Tentar de novo</Text>
              </Pressable>
            </View>
          ) : (
            <TituloDoMes
              mes={mes}
              valor={valorRolando}
              resultado={resultado}
              anterior={anterior}
              parcialAnterior={data?.parcialAnterior ?? null}
              diaDeHoje={Number(hoje.slice(8, 10))}
              mesVazio={!!atual && atual.totalRecebimentos === 0 && atual.totalSaidas === 0}
            />
          )}

          <View style={styles.grade}>
            <Bloco
              ordem={0}
              rotulo="Entrou" fundo={cor.entrouFundo} texto={cor.entrouTexto} Icone={IconArrowIn}
              valor={atual ? formatCurrencyCurto(atual.totalRecebimentos) : '—'}
              dica="Abre a lista de entradas"
              onPress={() => router.push('/recebimentos' as Href)}
            />
            <Bloco
              ordem={1}
              rotulo="Saiu" fundo={cor.saiuFundo} texto={cor.saiuTexto} Icone={IconArrowOut}
              valor={atual ? formatCurrencyCurto(atual.totalSaidas) : '—'}
              dica="Abre Pagamentos"
              onPress={() => router.push('/fornecedores' as Href)}
            />
            <Bloco
              ordem={2}
              rotulo="A receber" fundo={cor.receberFundo} texto={cor.receberTexto}
              detalhe={devendo === null ? undefined
                : devendo === 0 ? 'ninguém devendo' : devendo === 1 ? '1 cliente devendo' : `${devendo} clientes devendo`}
              valor={aReceber === null ? '—' : formatCurrencyCurto(aReceber)}
              dica="Abre os clientes"
              onPress={() => router.push('/clientes')}
            />
            <Bloco
              ordem={3}
              rotulo="Relatórios" fundo={cor.musgo} texto={cor.sobreEscuro}
              detalhe={anterior ? `${maiuscula(nomeDoMes(anterior.mes))} fechou em` : undefined}
              valor={anterior ? formatCurrencyCurto(anterior.resultado) : '6 meses'}
              extra={<MiniBarras meses={data?.meses ?? []} />}
              dica="Abre os relatórios"
              onPress={() => router.push('/relatorios')}
            />
          </View>

          <View style={styles.cabecalhoRegistros}>
            <Text style={styles.tituloRegistros} accessibilityRole="header">Últimos registros</Text>
            <Pressable onPress={() => router.push('/historico' as Href)} accessibilityRole="button" accessibilityHint="Abre o histórico" hitSlop={8} style={styles.verTudo}>
              <Text style={styles.textoVerTudo}>Ver tudo</Text>
            </Pressable>
          </View>
          <UltimosRegistros registros={data?.registros ?? null} onRegistrar={() => router.push('/recebimentos/novo' as Href)} />
        </View>
      </ScrollView>
    </View>
  );
}

/**
 * "Dezembro rendeu R$ 5.700" + comparação justa: com o mesmo período do mês anterior (do dia 1 até hoje),
 * e não com o mês anterior inteiro. Mês ainda vazio: em vez de "100% a menos", mostra como o mês passado fechou.
 */
function TituloDoMes({ mes, valor, resultado, anterior, parcialAnterior, diaDeHoje, mesVazio }: {
  mes: string; valor: number | null; resultado: number | null; anterior?: RelatorioMes;
  parcialAnterior: RelatorioPeriodo | null; diaDeHoje: number; mesVazio: boolean;
}) {
  const negativo = (resultado ?? 0) < 0;
  const texto = valor === null ? '—' : formatCurrencyCurto(valor);
  const nomeAnterior = anterior ? nomeDoMes(anterior.mes) : '';
  let comparacao: string | null = null;
  if (resultado !== null && anterior) {
    if (mesVazio) {
      comparacao = `Nada registrado ainda. ${maiuscula(nomeAnterior)} fechou em ${formatCurrencyCurto(anterior.resultado)}.`;
    } else if (parcialAnterior && parcialAnterior.resultado !== 0) {
      const pct = Math.round(((resultado - parcialAnterior.resultado) / Math.abs(parcialAnterior.resultado)) * 100);
      const ate = `${nomeAnterior} até o dia ${diaDeHoje}`;
      comparacao = pct === 0 ? `Igual a ${ate}` : pct > 0 ? `${pct}% a mais que ${ate}` : `${Math.abs(pct)}% a menos que ${ate}`;
    }
  }
  return (
    <View
      style={styles.titulo}
      accessible
      accessibilityLabel={`${mes} ${negativo ? 'ficou em' : 'rendeu'} ${resultado === null ? 'carregando' : formatCurrencyCurto(resultado)}${comparacao ? `. ${comparacao}` : ''}`}
    >
      <Text style={styles.textoTitulo}>{mes} {negativo ? 'ficou em' : 'rendeu'}</Text>
      <View style={[styles.valorTitulo, { backgroundColor: negativo ? cor.saiuFundo : cor.entrouFundo }]}>
        <Text style={[styles.textoTitulo, negativo && { color: cor.negativo }]}>{texto}</Text>
      </View>
      {!!comparacao && <Text style={styles.comparacao}>{comparacao}</Text>}
    </View>
  );
}

/** "Quinta, 10 de dezembro". */
function dataPorExtenso(hojeISO: string): string {
  const [a, m, d] = hojeISO.split('-').map(Number);
  const data = new Date(a, m - 1, d);
  return `${DIAS[data.getDay()]}, ${d} de ${MESES[m - 1]}`;
}

/** Do dia 1 ao mesmo dia do mês anterior (limitado ao último dia dele). Datas em aaaa-mm-dd. */
function mesmoPeriodoDoMesAnterior(hojeISO: string): { inicio: string; fim: string } {
  const ano = Number(hojeISO.slice(0, 4));
  const mes = Number(hojeISO.slice(5, 7)); // 1-12
  const dia = Number(hojeISO.slice(8, 10));
  const anoAnt = mes === 1 ? ano - 1 : ano;
  const mesAnt = mes === 1 ? 12 : mes - 1;
  const ultimoDia = new Date(anoAnt, mesAnt, 0).getDate();
  const p = (n: number) => String(n).padStart(2, '0');
  return { inicio: `${anoAnt}-${p(mesAnt)}-01`, fim: `${anoAnt}-${p(mesAnt)}-${p(Math.min(dia, ultimoDia))}` };
}

/** Valores longos ("R$ 1.330,75") diminuem para caber inteiros no bloco, em vez de terminar em reticências. */
function tamanhoDoValor(valor: string) {
  const t = valor.length <= 8 ? 32 : valor.length <= 10 ? 26 : valor.length <= 12 ? 22 : 18;
  return { fontSize: t, letterSpacing: espacamentoTitulo(t) };
}

/** Bloco do bento: rótulo em cima, valor grande embaixo, ícone redondo opcional no canto. Encolhe ao tocar. */
function Bloco({ ordem, rotulo, valor, detalhe, fundo, texto, Icone, extra, dica, onPress }: {
  ordem: number; rotulo: string; valor: string; detalhe?: string; fundo: string; texto: string;
  Icone?: (p: IconProps) => ReactNode; extra?: ReactNode; dica: string; onPress: () => void;
}) {
  const { onPressIn, onPressOut, progresso } = usePressMotion();
  const escala = useEstiloEscala(progresso, movimento.escalaToque);
  const reduzir = useReduceMotion();
  return (
    <Animated.View style={styles.celula} entering={reduzir ? undefined : FadeInDown.delay(ordem * cascata).springify().damping(mola.damping).stiffness(mola.stiffness)}>
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel={`${rotulo}: ${valor}${detalhe ? `, ${detalhe}` : ''}`}
      accessibilityHint={dica}
    >
      <Animated.View style={[styles.bloco, { backgroundColor: fundo }, escala]}>
        <View style={styles.topoBloco}>
          <Text style={[styles.rotuloBloco, { color: texto }]}>{rotulo}</Text>
          {/* Canto de cima: o ícone (Entrou, Saiu) ou as mini barras (Relatórios), sem mudar a altura do bloco. */}
          {Icone ? (
            <View style={styles.iconeBloco}>
              <Icone size={18} color={texto} strokeWidth={2.2} />
            </View>
          ) : extra}
        </View>
        {!!detalhe && <Text style={[styles.detalheBloco, { color: texto }]} numberOfLines={2}>{detalhe}</Text>}
        <View style={styles.baseBloco}>
          <Text style={[styles.valorBloco, tamanhoDoValor(valor), { color: texto }]} numberOfLines={1} adjustsFontSizeToFit>{valor}</Text>
        </View>
      </Animated.View>
    </Pressable>
    </Animated.View>
  );
}

/** Mini barras dos 6 meses (resultado de cada mês); a do mês atual em verde-claro. */
function MiniBarras({ meses }: { meses: RelatorioMes[] }) {
  const maior = Math.max(1, ...meses.map((m) => Math.max(m.resultado, 0)));
  const lista = meses.length ? meses : Array.from({ length: 6 }, () => null);
  return (
    <View style={styles.barras} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {lista.map((m, i) => {
        const altura = m ? 8 + 24 * (Math.max(m.resultado, 0) / maior) : 8;
        const ultima = i === lista.length - 1;
        return <View key={i} style={[styles.barra, { height: altura, backgroundColor: ultima ? cor.barraDoMes : 'rgba(255,255,255,0.32)' }]} />;
      })}
    </View>
  );
}

function UltimosRegistros({ registros, onRegistrar }: { registros: Registro[] | null; onRegistrar: () => void }) {
  if (registros === null) return null;
  return (
    <View style={styles.cartaoRegistros}>
      {registros.length === 0 ? (
        <View style={styles.vazioRegistros}>
          <Text style={styles.semRegistros}>Nenhuma entrada ou saída neste mês ainda.</Text>
          <Pressable onPress={onRegistrar} accessibilityRole="button" hitSlop={8} style={styles.linkRegistrar}>
            <Text style={styles.textoLinkRegistrar}>Registrar entrada</Text>
          </Pressable>
        </View>
      ) : registros.map((r, i) => {
        const entrada = r.tipo === 'entrada';
        const quando = comHora(r.data === todayISO() ? 'Hoje' : formatDate(r.data).slice(0, 5), r.data, r.dataHora);
        const valor = `${entrada ? '+' : '−'} ${formatCurrencyCurto(r.valor)}`;
        return (
          <View
            key={r.chave}
            style={[styles.linhaRegistro, i > 0 && styles.divisoria]}
            accessible
            accessibilityLabel={`${entrada ? 'Entrada' : 'Saída'}: ${r.nome}, ${valor}, ${quando}`}
          >
            <View style={[styles.iconeRegistro, { backgroundColor: entrada ? cor.entrouFundo : cor.saiuFundo }]}>
              {entrada
                ? <IconArrowIn size={16} color={cor.entrouTexto} strokeWidth={2.3} />
                : <IconArrowOut size={16} color={cor.negativo} strokeWidth={2.3} />}
            </View>
            <View style={styles.textosRegistro}>
              <Text style={styles.nomeRegistro} numberOfLines={1}>{r.nome}</Text>
              <Text style={styles.quandoRegistro} numberOfLines={2}>{quando}</Text>
            </View>
            <Text style={[styles.valorRegistro, { color: entrada ? cor.destaque : cor.negativo }]}>{valor}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cor.fundo },
  conteudo: { paddingHorizontal: 20, paddingBottom: 32, alignItems: 'center' },
  coluna: { width: '100%', maxWidth: LARGURA_MAXIMA, gap: 16 },

  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: tamanho.toqueMinimo },
  marca: { fontFamily: fonte.titulo, fontSize: 22, letterSpacing: espacamentoTitulo(22), color: cor.musgo },
  perfil: {
    width: tamanho.toqueMinimo, height: tamanho.toqueMinimo, borderRadius: tamanho.toqueMinimo / 2,
    backgroundColor: cor.superficie, alignItems: 'center', justifyContent: 'center',
  },

  data: { fontFamily: fonte.textoMedio, fontSize: 15, color: cor.textoSecundario, marginTop: 8, marginBottom: -12 },
  cabecalhoRegistros: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, marginBottom: -6 },
  tituloRegistros: { fontFamily: fonte.textoForte, fontSize: 17, color: cor.musgo },
  verTudo: { minHeight: tamanho.toqueMinimo, justifyContent: 'center' },
  textoVerTudo: { fontFamily: fonte.textoForte, fontSize: 15, color: cor.destaque },
  titulo: { gap: 6, paddingTop: 12, paddingBottom: 4, alignItems: 'flex-start' },
  textoTitulo: { fontFamily: fonte.tituloForte, fontSize: 40, lineHeight: 46, letterSpacing: espacamentoTitulo(40), color: cor.musgo },
  valorTitulo: { borderRadius: canto.valorDestaque, paddingHorizontal: 10 },
  comparacao: { fontFamily: fonte.textoSemi, fontSize: 15, color: cor.textoSecundario, paddingTop: 2 },

  erro: { gap: 12, padding: 16, borderRadius: canto.cartao, backgroundColor: cor.saiuFundo },
  textoErro: { fontFamily: fonte.textoSemi, fontSize: 15, color: cor.saiuTexto },
  botaoErro: {
    alignSelf: 'flex-start', minHeight: tamanho.toqueMinimo, justifyContent: 'center',
    paddingHorizontal: 18, borderRadius: canto.pilula, backgroundColor: cor.musgo,
  },
  textoBotaoErro: { fontFamily: fonte.textoForte, fontSize: 15, color: cor.sobreEscuro },

  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  celula: { flexBasis: '40%', flexGrow: 1 }, // sempre 2 por linha
  // Os quatro blocos têm sempre a mesma altura (o conteúdo se ajusta dentro dela).
  bloco: { height: ALTURA_DO_BLOCO, borderRadius: canto.bloco, padding: 16, justifyContent: 'space-between' },
  topoBloco: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  rotuloBloco: { fontFamily: fonte.textoSemi, fontSize: 15 },
  iconeBloco: {
    width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(19,38,26,0.08)',
  },
  detalheBloco: { fontFamily: fonte.textoMedio, fontSize: 15, marginTop: 8, opacity: 0.85 },
  baseBloco: { marginTop: 'auto' },
  valorBloco: { fontFamily: fonte.tituloForte },

  barras: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 32 },
  barra: { width: 6, borderRadius: 3 },

  cartaoRegistros: { backgroundColor: cor.superficie, borderRadius: canto.cartao, paddingHorizontal: 16, paddingVertical: 4 },
  vazioRegistros: { paddingVertical: 14, gap: 8, alignItems: 'flex-start' },
  semRegistros: { fontFamily: fonte.textoMedio, fontSize: 15, color: cor.textoSecundario },
  linkRegistrar: { minHeight: tamanho.toqueMinimo, justifyContent: 'center' },
  textoLinkRegistrar: { fontFamily: fonte.textoForte, fontSize: 15, color: cor.destaque, textDecorationLine: 'underline' },
  linhaRegistro: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  divisoria: { borderTopWidth: 1, borderTopColor: cor.divisoria },
  iconeRegistro: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  textosRegistro: { flex: 1, gap: 2, paddingVertical: 8 },
  quandoRegistro: { fontFamily: fonte.texto, fontSize: 14, color: cor.textoSecundario },
  nomeRegistro: { fontFamily: fonte.textoSemi, fontSize: 16, color: cor.musgo },
  valorRegistro: { fontFamily: fonte.textoForte, fontSize: 16, fontVariant: ['tabular-nums'] },
});
