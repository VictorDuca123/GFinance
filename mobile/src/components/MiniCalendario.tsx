import { ComponentRef, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { colors, fonts, radius, shadow, touch } from '../constants/theme';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { addDaysISO, formatDate, formatDateLong, todayISO } from '../utils/format';
import { NOMES_MESES } from '../utils/relatorio';
import { Chip } from './PecasOpcaoC';
import { IconCalendar, IconChevronLeft, IconChevronRight, IconWarning } from './icons';

/*
 * Campo de data com mini calendário suspenso (canvas, tela 16), estilo app de banco.
 * Tocar no campo abre o calendário logo abaixo (ou acima, se não couber), por cima da tela.
 * Tocar num dia escolhe e fecha na hora; "Ir para hoje" escolhe hoje; tocar fora ou o voltar fecha sem mudar.
 * Datas sempre em ISO (aaaa-mm-dd), o formato enviado à API; "hoje" é o dia em São Paulo.
 */

type Elemento = ComponentRef<typeof View>;
interface Ancora { x: number; y: number; largura: number; altura: number }

interface CampoProps {
  rotulo: string;
  /** Data escolhida (aaaa-mm-dd) ou '' quando ainda não há. */
  valor: string;
  onChange: (iso: string) => void;
  erro?: string | null;
  /**
   * 'chip': pílula "Hoje" / "Ontem" / dd/mm do novo visual (o erro fica a cargo da tela).
   * 'icone': botão redondo com o calendário; vira pílula com a data quando ela não é hoje nem ontem.
   * 'busca': botão redondo ao lado de um campo de busca; fica musgo quando há data, sem mudar de tamanho.
   */
  aparencia?: 'campo' | 'chip' | 'icone' | 'busca';
}

export function CampoData({ rotulo, valor, onChange, erro, aparencia = 'campo' }: CampoProps) {
  const ref = useRef<Elemento>(null);
  const [ancora, setAncora] = useState<Ancora | null>(null);

  function abrir() {
    ref.current?.measureInWindow((x, y, largura, altura) => setAncora({ x, y, largura, altura }));
  }

  const aberto = !!ancora;
  const calendario = ancora && (
    <MiniCalendario
      ancora={ancora}
      selecionado={valor || todayISO()}
      onEscolher={onChange}
      onFechar={() => setAncora(null)}
    />
  );

  if (aparencia === 'busca') {
    return (
      <View ref={ref} collapsable={false}>
        <Pressable
          onPress={abrir}
          accessibilityRole="button"
          accessibilityLabel={`${rotulo}: ${valor ? formatDateLong(valor) : 'nenhuma data escolhida'}`}
          accessibilityHint="Abre o calendário"
          accessibilityState={{ expanded: aberto }}
          style={({ pressed }) => [styles.botaoBusca, !!valor && styles.botaoBuscaComData, pressed && styles.iconePressionado]}
        >
          <IconCalendar size={21} color={valor ? colors.onDark : colors.action} strokeWidth={2.2} />
        </Pressable>
        {calendario}
      </View>
    );
  }

  if (aparencia === 'icone') {
    const outroDia = !!valor && valor !== todayISO() && valor !== ontemISO();
    return (
      <View ref={ref} collapsable={false}>
        <Pressable
          onPress={abrir}
          accessibilityRole="button"
          accessibilityLabel={`${rotulo}: ${valor ? formatDateLong(valor) : 'nenhuma data escolhida'}`}
          accessibilityHint={erro ?? 'Abre o calendário para escolher outro dia'}
          accessibilityState={{ expanded: aberto }}
          style={({ pressed }) => [styles.icone, outroDia && styles.iconeComData, !!erro && styles.iconeErro, pressed && styles.iconePressionado]}
        >
          <IconCalendar size={20} color={erro ? colors.error : outroDia ? colors.onDark : colors.action} strokeWidth={2.2} />
          {outroDia && <Text style={[styles.textoIcone, !!erro && { color: colors.error }]}>{valor.slice(0, 4) === todayISO().slice(0, 4) ? formatDate(valor).slice(0, 5) : formatDate(valor)}</Text>}
        </Pressable>
        {calendario}
      </View>
    );
  }

  if (aparencia === 'chip') {
    const hoje = todayISO();
    const texto = !valor ? 'Escolher data' : valor === hoje ? 'Hoje' : valor === ontemISO() ? 'Ontem' : formatDate(valor);
    return (
      <View ref={ref} collapsable={false}>
        <Chip
          rotulo={texto}
          rotuloAcessivel={`${rotulo}: ${valor ? formatDateLong(valor) : 'nenhuma data escolhida'}`}
          dica={erro ?? 'Abre o calendário'}
          icone={(c) => <IconCalendar size={16} color={c} strokeWidth={2.2} />}
          erro={!!erro}
          onPress={abrir}
        />
        {calendario}
      </View>
    );
  }

  return (
    <View style={styles.bloco}>
      <Text style={styles.rotulo}>{rotulo}</Text>
      <View ref={ref} collapsable={false}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${rotulo}: ${valor ? formatDateLong(valor) : 'nenhuma data escolhida'}`}
          accessibilityHint={erro ?? 'Abre o calendário'}
          accessibilityState={{ expanded: aberto }}
          onPress={abrir}
          style={({ pressed }) => [
            styles.campo,
            pressed && !aberto && styles.campoPressionado,
            aberto && styles.campoAberto,
            !!erro && !aberto && styles.campoErro,
          ]}
        >
          {aberto && <View style={styles.halo} pointerEvents="none" />}
          <Text style={[styles.valor, !valor && styles.vazio]}>{valor ? formatDate(valor) : 'dd/mm/aaaa'}</Text>
          <IconCalendar size={24} color={aberto ? colors.action : colors.muted} strokeWidth={2} />
        </Pressable>
      </View>
      {!!erro && (
        <View style={styles.erro} accessibilityRole="alert" accessibilityLiveRegion="polite">
          <IconWarning size={20} color={colors.error} strokeWidth={2.2} />
          <Text style={styles.textoErro}>{erro}</Text>
        </View>
      )}
      {calendario}
    </View>
  );
}

/* ---------- Calendário suspenso ---------- */

const LARGURA = 388;
const PADDING = 20;
const PADDING_ESTREITO = 12;
const CELULA = 48;
const MARGEM_TELA = 12;
const DISTANCIA = 12; // do campo até o cartão (a pontinha fica nesse espaço)
// Altura com 6 semanas (o pior caso): usada só para decidir se abre embaixo ou em cima.
const ALTURA_MAXIMA = 18 + 44 + 14 + 20 + 8 + 6 * 44 + 5 * 4 + 14 + 53 + 18;
const DIAS_SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const NOMES_DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

const pad = (n: number) => String(n).padStart(2, '0');
const paraISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const maiuscula = (t: string) => t.charAt(0).toLocaleUpperCase('pt-BR') + t.slice(1);

/** Dias da grade de um mês (semana começa no domingo), incluindo os dias de outros meses nas pontas. */
function diasDoMes(ano: number, mes: number): { iso: string; dia: number; doMes: boolean }[] {
  const recuo = new Date(ano, mes, 1).getDay(); // 0 = domingo
  const total = new Date(ano, mes + 1, 0).getDate();
  const semanas = Math.ceil((recuo + total) / 7);
  return Array.from({ length: semanas * 7 }, (_, i) => {
    const d = new Date(ano, mes, 1 - recuo + i);
    return { iso: paraISO(d), dia: d.getDate(), doMes: d.getMonth() === mes };
  });
}

interface CalendarioProps {
  ancora: Ancora;
  selecionado: string;
  onEscolher: (iso: string) => void;
  onFechar: () => void;
}

function MiniCalendario({ ancora, selecionado, onEscolher, onFechar }: CalendarioProps) {
  const { width, height } = useWindowDimensions();
  const reduzir = useReduceMotion();
  const hoje = todayISO();
  const [a0, m0] = selecionado.split('-').map(Number);
  const [mes, setMes] = useState({ ano: a0, mes: m0 - 1 }); // abre no mês do dia escolhido
  const fechando = useRef(false);

  // Embaixo do campo, se couber; senão em cima (ancorado pela base, sem precisar da altura exata).
  const espacoAbaixo = height - (ancora.y + ancora.altura + DISTANCIA) - MARGEM_TELA;
  const espacoAcima = ancora.y - DISTANCIA - MARGEM_TELA;
  const abaixo = espacoAbaixo >= ALTURA_MAXIMA || espacoAbaixo >= espacoAcima;
  // No tablet o cartão tem 388 dp. Em tela estreita (celular < 412 dp) ele encolhe para caber, com margem
  // e dias um pouco menores, em vez de passar da borda.
  const largura = Math.min(LARGURA, width - 2 * MARGEM_TELA);
  const padding = largura < LARGURA ? PADDING_ESTREITO : PADDING;
  const celula = Math.min(CELULA, Math.floor((largura - 2 * padding) / 7));
  const esquerda = Math.min(Math.max(ancora.x, MARGEM_TELA), Math.max(width - largura - MARGEM_TELA, MARGEM_TELA));
  const posicao = abaixo
    ? { top: ancora.y + ancora.altura + DISTANCIA }
    : { bottom: height - ancora.y + DISTANCIA };
  const pontinha = Math.min(Math.max(ancora.x + 28 - esquerda, 20), largura - 40);

  // Abre crescendo do campo (0,96 → 1 + fade, 180 ms); fecha com fade de 120 ms.
  const entrada = useSharedValue(0);
  useEffect(() => {
    entrada.set(withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never }));
  }, [entrada]);
  const estiloVeu = useAnimatedStyle(() => ({ opacity: entrada.get() }));
  const estiloCartao = useAnimatedStyle(() => ({
    opacity: entrada.get(),
    transform: reduzir ? [] : [{ scale: 0.96 + entrada.get() * 0.04 }],
  }));

  function fechar() {
    if (fechando.current) return;
    fechando.current = true;
    entrada.set(withTiming(0, { duration: 120, reduceMotion: ReduceMotion.Never }));
    setTimeout(onFechar, 120);
  }

  function escolher(iso: string) {
    if (fechando.current) return;
    onEscolher(iso);
    fechar();
  }

  // Troca de mês: a grade desliza um pouco (180 ms) no sentido da seta. Sem deslize com "Remover animações".
  const deslize = useSharedValue(0);
  const opacidadeGrade = useSharedValue(1);
  function trocarMes(passo: 1 | -1) {
    setMes((m) => {
      const d = new Date(m.ano, m.mes + passo, 1);
      return { ano: d.getFullYear(), mes: d.getMonth() };
    });
    if (reduzir) return;
    deslize.set(passo * 24);
    opacidadeGrade.set(0.2);
    const t = { duration: 180, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never };
    deslize.set(withTiming(0, t));
    opacidadeGrade.set(withTiming(1, t));
  }
  const estiloGrade = useAnimatedStyle(() => ({
    opacity: opacidadeGrade.get(),
    transform: [{ translateX: deslize.get() }],
  }));

  const dias = diasDoMes(mes.ano, mes.mes);
  const titulo = `${maiuscula(NOMES_MESES[mes.mes])} de ${mes.ano}`;

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={fechar}>
      {/* Véu leve: tocar fora fecha sem mudar a data. */}
      <Animated.View style={[StyleSheet.absoluteFill, styles.veu, estiloVeu]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={fechar} accessibilityLabel="Fechar calendário" accessibilityRole="button" />
      </Animated.View>

      <Animated.View
        style={[
          styles.cartao,
          { left: esquerda, width: largura, paddingHorizontal: padding, transformOrigin: abaixo ? 'left top' : 'left bottom' },
          posicao,
          estiloCartao,
        ]}
        accessibilityViewIsModal
      >
        <View style={[styles.pontinha, abaixo ? styles.pontinhaCima : styles.pontinhaBaixo, { left: pontinha }]} />

        <View style={styles.cabecalho}>
          <BotaoSeta direcao="anterior" onPress={() => trocarMes(-1)} />
          <Text style={styles.titulo} accessibilityRole="header" accessibilityLiveRegion="polite">{titulo}</Text>
          <BotaoSeta direcao="proximo" onPress={() => trocarMes(1)} />
        </View>

        <View style={styles.semana} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {DIAS_SEMANA.map((d, i) => <Text key={i} style={[styles.diaSemana, { width: celula }]}>{d}</Text>)}
        </View>

        <Animated.View style={[styles.grade, estiloGrade]}>
          {dias.map((d, i) => {
            const escolhido = d.iso === selecionado;
            const ehHoje = d.iso === hoje;
            return (
              <Pressable
                key={d.iso}
                accessibilityRole="button"
                accessibilityLabel={`${NOMES_DIAS[i % 7]}, ${formatDateLong(d.iso)}${ehHoje ? ', hoje' : ''}`}
                accessibilityState={{ selected: escolhido }}
                onPress={() => escolher(d.iso)}
                hitSlop={{ top: 2, bottom: 2 }} // 44 dp visíveis, 48 dp de toque (o espaço entre linhas é 4)
                style={({ pressed }) => [
                  styles.dia,
                  { width: celula },
                  ehHoje && !escolhido && styles.diaHoje,
                  pressed && !escolhido && styles.diaPressionado,
                  escolhido && styles.diaEscolhido,
                ]}
              >
                <Text
                  style={[
                    styles.numero,
                    !d.doMes && styles.numeroOutroMes,
                    ehHoje && !escolhido && styles.numeroHoje,
                    escolhido && styles.numeroEscolhido,
                  ]}
                >
                  {d.dia}
                </Text>
              </Pressable>
            );
          })}
        </Animated.View>

        <View style={styles.rodape}>
          <Text style={styles.dica}>Toque no dia para escolher</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ir para hoje"
            accessibilityHint={`Escolhe ${formatDateLong(hoje)}`}
            onPress={() => escolher(hoje)}
            hitSlop={4}
            style={({ pressed }) => [styles.irHoje, pressed && styles.irHojePressionado]}
          >
            <Text style={styles.textoIrHoje}>Ir para hoje</Text>
          </Pressable>
        </View>
      </Animated.View>
    </Modal>
  );
}

function BotaoSeta({ direcao, onPress }: { direcao: 'anterior' | 'proximo'; onPress: () => void }) {
  const Icone = direcao === 'anterior' ? IconChevronLeft : IconChevronRight;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={direcao === 'anterior' ? 'Mês anterior' : 'Próximo mês'}
      onPress={onPress}
      hitSlop={2}
      style={({ pressed }) => [styles.seta, pressed && styles.setaPressionada]}
    >
      <Icone size={22} color={colors.action} strokeWidth={3} />
    </Pressable>
  );
}

/** Ontem em São Paulo (aaaa-mm-dd), para o atalho "Ontem" ao lado do campo. */
export const ontemISO = () => addDaysISO(todayISO(), -1);

const styles = StyleSheet.create({
  icone: {
    minWidth: 44, height: 44, borderRadius: 22, flexDirection: 'row', gap: 6,
    alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.7)',
  },
  iconeComData: { backgroundColor: colors.action, paddingHorizontal: 14 },
  iconeErro: { backgroundColor: colors.errorFieldBg, borderWidth: 2, borderColor: colors.error },
  iconePressionado: { opacity: 0.7 },
  textoIcone: { fontFamily: fonts.semibold, fontSize: 15, color: colors.onDark, fontVariant: ['tabular-nums'] },

  botaoBusca: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  botaoBuscaComData: { backgroundColor: colors.action },

  bloco: { gap: 8 },
  rotulo: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted },
  campo: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10,
    minHeight: touch, paddingHorizontal: 22,
    borderRadius: radius.field, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.surface,
  },
  campoPressionado: { backgroundColor: colors.tintSoft },
  // Campo com o calendário aberto: borda 3 musgo + halo de 4 dp a 12%.
  campoAberto: { borderWidth: 3, borderColor: colors.action, paddingHorizontal: 21 },
  campoErro: { borderWidth: 3, borderColor: colors.error, paddingHorizontal: 21 },
  halo: {
    position: 'absolute', top: -7, left: -7, right: -7, bottom: -7,
    borderRadius: radius.field + 7, borderWidth: 4, borderColor: colors.focusRing,
  },
  valor: { fontFamily: fonts.semibold, fontSize: 20, color: colors.ink, fontVariant: ['tabular-nums'] },
  vazio: { color: colors.placeholder },
  erro: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  textoErro: { flex: 1, fontFamily: fonts.bold, fontSize: 16, color: colors.error },

  veu: { backgroundColor: colors.veuClaro },
  cartao: {
    position: 'absolute',
    paddingTop: 18,
    paddingBottom: 18,
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.popover,
  },
  // Pontinha apontando para o campo: um quadrado girado, com borda só nos dois lados de fora.
  pontinha: {
    position: 'absolute', width: 16, height: 16, backgroundColor: colors.surface,
    borderColor: colors.border, transform: [{ rotate: '45deg' }],
  },
  pontinhaCima: { top: -9, borderLeftWidth: 1, borderTopWidth: 1 },
  pontinhaBaixo: { bottom: -9, borderRightWidth: 1, borderBottomWidth: 1 },

  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  seta: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.tintSoft, alignItems: 'center', justifyContent: 'center' },
  setaPressionada: { backgroundColor: colors.tint },
  titulo: { fontFamily: fonts.heavy, fontSize: 18, color: colors.ink },

  semana: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  diaSemana: { textAlign: 'center', fontFamily: fonts.bold, fontSize: 14, color: colors.textFaint },

  grade: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 4 },
  dia: { height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  diaHoje: { borderWidth: 2, borderColor: colors.action },
  diaPressionado: { backgroundColor: colors.tint },
  diaEscolhido: { backgroundColor: colors.action },
  numero: { fontFamily: fonts.semibold, fontSize: 17, color: colors.ink, fontVariant: ['tabular-nums'] },
  numeroOutroMes: { color: colors.outroMes },
  numeroHoje: { color: colors.action },
  numeroEscolhido: { fontFamily: fonts.heavy, color: colors.onDark },

  rodape: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.linhaSuave,
  },
  dica: { flexShrink: 1, fontFamily: fonts.medium, fontSize: 16, color: colors.textSoft },
  irHoje: { minHeight: 40, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.tint, justifyContent: 'center' },
  irHojePressionado: { backgroundColor: colors.pressedBorder },
  textoIrHoje: { fontFamily: fonts.bold, fontSize: 16, color: colors.action },
});
