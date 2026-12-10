import { Href, useRouter } from 'expo-router';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconArrowIn, IconArrowOut, IconChevronRight, IconPackage, IconProps, IconUser } from '../src/components/icons';
import { useSessao } from '../src/components/SessaoProvider';
import { useEstiloEscala, usePressMotion } from '../src/hooks/usePressMotion';
import { useBarraDeStatusEscura } from '../src/hooks/useBarraDeStatusEscura';
import { useReduceMotion } from '../src/hooks/useReduceMotion';
import { useScreenData } from '../src/hooks/useScreenData';
import { clientesApi, recebimentosApi, relatoriosApi, saidasApi } from '../src/services/api';
import { canto, cor, espacamentoTitulo, fonte, movimento, tamanho } from '../src/theme/opcaoC';
import { RelatorioMes, RelatorioPeriodo } from '../src/types';
import { formatCurrencyCurto, todayISO } from '../src/utils/format';

/*
 * Início (novo visual, "blocos expressivos"): o mês em 2 segundos, sem ler.
 * - Título: quanto o mês rendeu (entrou - saiu), comparado com o mês anterior; o valor "rola" do zero ao abrir.
 * - Grade 2x2: Entrou (abre as entradas), Saiu (abre Pagamentos), A receber (abre Clientes) e Relatórios.
 * - Últimos registros do mês (entradas e saídas).
 * - Perfil: mostra quem entrou e o "Sair" (que antes ficava no topo da tela inicial).
 */

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const ULTIMOS_REGISTROS = 4;
const LARGURA_MAXIMA = 720;

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const nomeDoMes = (aaaamm: string) => MESES[Number(aaaamm.slice(5, 7)) - 1] ?? '';

interface Registro { chave: string; tipo: 'entrada' | 'saida'; nome: string; valor: number; data: string; id: number }

export default function InicioScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduzir = useReduceMotion();

  useBarraDeStatusEscura();

  const hoje = todayISO();
  const inicioDoMes = `${hoje.slice(0, 8)}01`;
  // Comparação justa: do dia 1 até o mesmo dia do mês passado (ou o último dia dele, se for mais curto).
  const { inicio: inicioAnterior, fim: fimAnterior } = mesmoPeriodoDoMesAnterior(hoje);

  const { data, error, reload } = useScreenData(async () => {
    const [meses, clientes, entradas, saidas, parcialAnterior] = await Promise.all([
      relatoriosApi.mensal(6),
      clientesApi.listar().catch(() => null),
      recebimentosApi.listar({ dataInicio: inicioDoMes, dataFim: hoje }).catch(() => []),
      saidasApi.listar({ dataInicio: inicioDoMes, dataFim: hoje }).catch(() => []),
      relatoriosApi.periodo(inicioAnterior, fimAnterior).catch(() => null),
    ]);
    const registros: Registro[] = [
      ...entradas.map((r) => ({ chave: `e${r.id}`, tipo: 'entrada' as const, nome: r.clienteNome, valor: r.valor, data: r.data, id: r.id })),
      ...saidas.map((s) => ({
        chave: `s${s.id}`, tipo: 'saida' as const, nome: s.fornecedorNome || s.descricao || 'Saída', valor: s.valor, data: s.data, id: s.id,
      })),
    ].sort((a, b) => (a.data === b.data ? b.id - a.id : b.data.localeCompare(a.data))).slice(0, ULTIMOS_REGISTROS);
    return { meses, clientes, registros, parcialAnterior };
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
      >
        <View style={styles.coluna}>
          <View style={styles.topo}>
            <Text style={styles.marca} accessibilityRole="header">GFinance</Text>
            <BotaoPerfil />
          </View>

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
              rotulo="Entrou" fundo={cor.entrouFundo} texto={cor.entrouTexto} Icone={IconArrowIn}
              valor={atual ? formatCurrencyCurto(atual.totalRecebimentos) : '—'}
              dica="Abre a lista de entradas"
              onPress={() => router.push('/recebimentos' as Href)}
            />
            <Bloco
              rotulo="Saiu" fundo={cor.saiuFundo} texto={cor.saiuTexto} Icone={IconArrowOut}
              valor={atual ? formatCurrencyCurto(atual.totalSaidas) : '—'}
              dica="Abre Pagamentos"
              onPress={() => router.push('/fornecedores' as Href)}
            />
            <Bloco
              rotulo="A receber" fundo={cor.receberFundo} texto={cor.receberTexto}
              detalhe={devendo === null ? undefined
                : devendo === 0 ? 'ninguém devendo' : devendo === 1 ? '1 cliente devendo' : `${devendo} clientes devendo`}
              valor={aReceber === null ? '—' : formatCurrencyCurto(aReceber)}
              dica="Abre os clientes"
              onPress={() => router.push('/clientes')}
            />
            <Bloco
              rotulo="Relatórios" fundo={cor.musgo} texto={cor.sobreEscuro}
              detalhe={anterior ? `${maiuscula(nomeDoMes(anterior.mes))} fechou em` : undefined}
              valor={anterior ? formatCurrencyCurto(anterior.resultado) : '6 meses'}
              extra={<MiniBarras meses={data?.meses ?? []} />}
              dica="Abre os relatórios"
              onPress={() => router.push('/relatorios')}
            />
          </View>

          <AtalhoPagamentos onPress={() => router.push('/fornecedores' as Href)} />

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

/** O valor do mês "rola" do zero até o valor ao abrir (600 ms, uma vez). Com "Reduzir movimento", aparece direto. */
function useNumeroRolando(alvo: number | null, reduzir: boolean): number | null {
  const [mostrado, setMostrado] = useState<number | null>(null);
  const jaRolou = useRef(false);
  useEffect(() => {
    if (alvo === null) return;
    if (jaRolou.current || reduzir) {
      setMostrado(alvo);
      return;
    }
    jaRolou.current = true;
    setMostrado(0); // começa do zero (nunca fica em branco, mesmo se a animação não rodar)
    const inicio = Date.now();
    let quadro = 0;
    const passo = () => {
      const t = Math.min((Date.now() - inicio) / movimento.rolagemValor, 1);
      const suave = 1 - (1 - t) ** 3; // desacelera no fim
      setMostrado(t === 1 ? alvo : Math.round(alvo * suave));
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [alvo, reduzir]);
  return mostrado;
}

/** Bloco do bento: rótulo em cima, valor grande embaixo, ícone redondo opcional no canto. Encolhe ao tocar. */
function Bloco({ rotulo, valor, detalhe, fundo, texto, Icone, extra, dica, onPress }: {
  rotulo: string; valor: string; detalhe?: string; fundo: string; texto: string;
  Icone?: (p: IconProps) => ReactNode; extra?: ReactNode; dica: string; onPress: () => void;
}) {
  const { onPressIn, onPressOut, progresso } = usePressMotion();
  const escala = useEstiloEscala(progresso, movimento.escalaToque);
  return (
    <Pressable
      style={styles.celula}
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
          {Icone && (
            <View style={styles.iconeBloco}>
              <Icone size={18} color={texto} strokeWidth={2.2} />
            </View>
          )}
        </View>
        {!!detalhe && <Text style={[styles.detalheBloco, { color: texto }]}>{detalhe}</Text>}
        <View style={styles.baseBloco}>
          {extra}
          <Text style={[styles.valorBloco, { color: texto }]} numberOfLines={1} adjustsFontSizeToFit>{valor}</Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

/** Mini barras dos 6 meses (resultado de cada mês); a do mês atual em verde-claro. */
function MiniBarras({ meses }: { meses: RelatorioMes[] }) {
  const maior = Math.max(1, ...meses.map((m) => Math.max(m.resultado, 0)));
  const lista = meses.length ? meses : Array.from({ length: 6 }, () => null);
  return (
    <View style={styles.barras} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {lista.map((m, i) => {
        const altura = m ? 12 + 28 * (Math.max(m.resultado, 0) / maior) : 12;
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
        const valor = `${entrada ? '+' : '−'} ${formatCurrencyCurto(r.valor)}`;
        return (
          <View
            key={r.chave}
            style={[styles.linhaRegistro, i > 0 && styles.divisoria]}
            accessible
            accessibilityLabel={`${entrada ? 'Entrada' : 'Saída'}: ${r.nome}, ${valor}`}
          >
            <View style={[styles.iconeRegistro, { backgroundColor: entrada ? cor.entrouFundo : cor.saiuFundo }]}>
              {entrada
                ? <IconArrowIn size={16} color={cor.entrouTexto} strokeWidth={2.3} />
                : <IconArrowOut size={16} color={cor.negativo} strokeWidth={2.3} />}
            </View>
            <Text style={styles.nomeRegistro} numberOfLines={1}>{r.nome}</Text>
            <Text style={[styles.valorRegistro, { color: entrada ? cor.destaque : cor.negativo }]}>{valor}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** Pagamentos (fornecedores): o módulo que antes era um cartão da tela inicial continua com entrada própria. */
function AtalhoPagamentos({ onPress }: { onPress: () => void }) {
  const { onPressIn, onPressOut, progresso } = usePressMotion();
  const escala = useEstiloEscala(progresso, movimento.escalaToque);
  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel="Pagamentos"
      accessibilityHint="Abre os fornecedores e o que já foi pago a cada um"
    >
      <Animated.View style={[styles.atalho, escala]}>
        <View style={[styles.iconeRegistro, styles.iconeAtalho]}>
          <IconPackage size={20} color={cor.saiuTexto} strokeWidth={2.1} />
        </View>
        <View style={styles.textosAtalho}>
          <Text style={styles.tituloAtalho}>Pagamentos</Text>
          <Text style={styles.subAtalho}>Fornecedores e o que já foi pago</Text>
        </View>
        <IconChevronRight size={20} color={cor.iconeInativo} strokeWidth={2.4} />
      </Animated.View>
    </Pressable>
  );
}

/** Perfil: mostra quem entrou e oferece o "Sair" (com confirmação, como antes). */
function BotaoPerfil() {
  const { usuario, sair } = useSessao();
  const { onPressIn, onPressOut, progresso } = usePressMotion();
  const escala = useEstiloEscala(progresso, movimento.escalaToque);
  const abrir = () => {
    const titulo = usuario ? `Conectado como ${usuario}` : 'Sua conta';
    if (Platform.OS === 'web') {
      if (window.confirm(`${titulo}\n\nSair do GFinance?`)) sair();
      return;
    }
    Alert.alert(titulo, 'Sair do GFinance neste aparelho?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: () => { sair(); } },
    ]);
  };
  return (
    <Pressable
      onPress={abrir}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel="Conta"
      accessibilityHint="Mostra quem está conectado e a opção de sair"
      hitSlop={4}
    >
      <Animated.View style={[styles.perfil, escala]}>
        <IconUser size={22} color={cor.musgo} strokeWidth={2.1} />
      </Animated.View>
    </Pressable>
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
  bloco: { minHeight: 150, borderRadius: canto.bloco, padding: 16, justifyContent: 'space-between' },
  topoBloco: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  rotuloBloco: { fontFamily: fonte.textoSemi, fontSize: 15 },
  iconeBloco: {
    width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(19,38,26,0.08)',
  },
  detalheBloco: { fontFamily: fonte.textoMedio, fontSize: 15, marginTop: 8, opacity: 0.85 },
  baseBloco: { gap: 8, marginTop: 12 },
  valorBloco: { fontFamily: fonte.tituloForte, fontSize: 32, letterSpacing: espacamentoTitulo(32) },

  barras: { flexDirection: 'row', alignItems: 'flex-end', gap: 5, height: 40, alignSelf: 'flex-end' },
  barra: { width: 12, borderRadius: 6 },

  atalho: {
    flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72,
    backgroundColor: cor.superficie, borderRadius: canto.cartao, paddingHorizontal: 16, paddingVertical: 12,
  },
  iconeAtalho: { width: 44, height: 44, borderRadius: 22, backgroundColor: cor.saiuFundo },
  textosAtalho: { flex: 1, gap: 2 },
  tituloAtalho: { fontFamily: fonte.textoForte, fontSize: 17, color: cor.musgo },
  subAtalho: { fontFamily: fonte.textoMedio, fontSize: 15, color: cor.textoSecundario },
  cartaoRegistros: { backgroundColor: cor.superficie, borderRadius: canto.cartao, paddingHorizontal: 16, paddingVertical: 4 },
  vazioRegistros: { paddingVertical: 14, gap: 8, alignItems: 'flex-start' },
  semRegistros: { fontFamily: fonte.textoMedio, fontSize: 15, color: cor.textoSecundario },
  linkRegistrar: { minHeight: tamanho.toqueMinimo, justifyContent: 'center' },
  textoLinkRegistrar: { fontFamily: fonte.textoForte, fontSize: 15, color: cor.destaque, textDecorationLine: 'underline' },
  linhaRegistro: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  divisoria: { borderTopWidth: 1, borderTopColor: cor.divisoria },
  iconeRegistro: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  nomeRegistro: { flex: 1, fontFamily: fonte.textoSemi, fontSize: 16, color: cor.musgo },
  valorRegistro: { fontFamily: fonte.textoForte, fontSize: 16, fontVariant: ['tabular-nums'] },
});
