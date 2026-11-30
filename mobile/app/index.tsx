import { Href, Stack, useFocusEffect, useRouter } from 'expo-router';
import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GradientBackground } from '../src/components/GradientBackground';
import {
  IconArrowIn, IconArrowOut, IconChart, IconChevronRight, IconHistory, IconPackage, IconProps, IconUsers,
} from '../src/components/icons';
import { LogoMark } from '../src/components/LogoMark';
import { ModuleCard } from '../src/components/ModuleCard';
import { APP_NAME } from '../src/constants/config';
import { colors, fonts, gutter, radius } from '../src/constants/theme';
import { usePressMotion } from '../src/hooks/usePressMotion';
import { useReduceMotion } from '../src/hooks/useReduceMotion';
import { clientesApi } from '../src/services/api';
import { formatCurrency } from '../src/utils/format';

interface Modulo {
  id: string;
  titulo: string;
  descricao: string;
  rota: string;
  Icone: (p: IconProps) => ReactNode;
}

// Ordem do canvas (2 colunas): Clientes, Relatórios / Pagamentos, Histórico.
// "Pagamentos" é só o texto da tela; a rota e a API continuam "fornecedores".
const MODULOS: Modulo[] = [
  { id: 'clientes', titulo: 'Clientes', descricao: 'Cadastro e valores pendentes', rota: '/clientes', Icone: IconUsers },
  { id: 'relatorios', titulo: 'Relatórios', descricao: 'Totais e resultado por período', rota: '/relatorios', Icone: IconChart },
  { id: 'fornecedores', titulo: 'Pagamentos', descricao: 'Cadastro e consulta', rota: '/fornecedores', Icone: IconPackage },
  { id: 'historico', titulo: 'Histórico', descricao: 'Quem alterou o quê e quando', rota: '/historico', Icone: IconHistory },
];

const LARGURA_LARGA = 900; // abaixo disso (tablet em pé, tela dividida) os atalhos empilham
const LARGURA_DUAS_COLUNAS = 600;
const ATRASO_NAVEGAR_MS = 450; // deixa o card escolhido aparecer em destaque antes de trocar de tela
const DURACAO_DESTAQUE_MS = 1400;

type Total = { estado: 'carregando' } | { estado: 'ok'; valor: number } | { estado: 'erro' };

/** Total a receber de todos os clientes. Recarrega sempre que a tela inicial volta a aparecer. */
function useTotalAReceber(): Total {
  const [total, setTotal] = useState<Total>({ estado: 'carregando' });
  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      clientesApi
        .listar()
        .then((r) => ativo && setTotal({ estado: 'ok', valor: r.totalGeralPendente }))
        .catch(() => ativo && setTotal({ estado: 'erro' }));
      return () => {
        ativo = false;
      };
    }, []),
  );
  return total;
}

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduzir = useReduceMotion();
  const total = useTotalAReceber();

  const largo = width >= LARGURA_LARGA;
  const duasColunas = width >= LARGURA_DUAS_COLUNAS;
  const margem = largo ? gutter.wide : width >= LARGURA_DUAS_COLUNAS ? gutter.medium : gutter.narrow;

  const [destaque, setDestaque] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  function abrirModulo(m: Modulo) {
    if (destaque) return; // evita abrir duas telas com toques repetidos
    setDestaque(m.id);
    timers.current.push(
      setTimeout(() => router.push(m.rota as Href), reduzir ? 0 : ATRASO_NAVEGAR_MS),
      setTimeout(() => setDestaque(null), DURACAO_DESTAQUE_MS),
    );
  }

  // A identificação ("Quem vai fazer essa alteração?") acontece ao salvar, dentro do formulário.
  const registrar = (rota: string) => router.push(rota as Href);

  return (
    <View style={styles.tela}>
      <Stack.Screen options={{ headerShown: false, title: APP_NAME }} />
      <GradientBackground brilho={false} />
      <ScrollView
        contentContainerStyle={[
          styles.conteudo,
          { paddingHorizontal: margem, paddingTop: largo ? Math.max(insets.top + 24, 70) : insets.top + 24, paddingBottom: insets.bottom + 40 },
        ]}
      >
        <View style={styles.topo}>
          <LogoMark />
          <TotalAReceber total={total} />
        </View>

        <Text style={[styles.titulo, !largo && styles.tituloEstreito]} accessibilityRole="header">
          Olá! O que vamos fazer hoje?
        </Text>

        <View style={[styles.atalhos, !largo && styles.atalhosEmPe]}>
          <Atalho
            titulo="Registrar entrada"
            descricao="Quando um cliente pagar"
            circulo={colors.tint}
            icone={<IconArrowIn size={38} color={colors.action} strokeWidth={2} />}
            onPress={() => registrar('/recebimentos/novo')}
            empilhado={!largo}
          />
          <Atalho
            titulo="Registrar saída"
            descricao="Quando você pagar um fornecedor"
            circulo={colors.redTint}
            icone={<IconArrowOut size={38} color={colors.red} strokeWidth={2} />}
            onPress={() => registrar('/saidas/novo')}
            empilhado={!largo}
          />
        </View>

        <View style={styles.grade}>
          {MODULOS.map((m) => (
            <View key={m.id} style={[styles.celula, { flexBasis: duasColunas ? '45%' : '100%' }]}>
              <ModuleCard
                titulo={m.titulo}
                descricao={m.descricao}
                Icone={m.Icone}
                destacado={destaque === m.id}
                onPress={() => abrirModulo(m)}
              />
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

interface AtalhoProps {
  titulo: string; descricao: string; circulo: string; icone: ReactNode; onPress: () => void; empilhado: boolean;
}

/** Atalho grande e branco do canvas (112 dp): leva direto ao formulário. */
function Atalho({ titulo, descricao, circulo, icone, onPress, empilhado }: AtalhoProps) {
  const toque = usePressMotion();
  return (
    // Botão grande: mesma mola dos botões (afunda para 97%) e a seta avança 6 dp.
    <Animated.View
      style={[styles.celulaAtalho, empilhado && styles.celulaAtalhoEmPe, { transform: [{ scale: toque.escala(0.97) }] }]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${titulo}. ${descricao}`}
        onPress={onPress}
        onPressIn={toque.onPressIn}
        onPressOut={toque.onPressOut}
        style={({ pressed }) => [styles.atalho, pressed && styles.atalhoPressionado]}
      >
        <View style={[styles.circuloAtalho, { backgroundColor: circulo }]}>{icone}</View>
        <View style={styles.textosAtalho}>
          <Text style={styles.tituloAtalho}>{titulo}</Text>
          <Text style={styles.descricaoAtalho}>{descricao}</Text>
        </View>
        <Animated.View style={[styles.setaAtalho, { transform: [{ translateX: toque.desloca(6) }] }]}>
          <IconChevronRight size={36} color={colors.action} strokeWidth={3} />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

function TotalAReceber({ total }: { total: Total }) {
  // Sem resposta da API não mostramos número nenhum (nunca um valor inventado).
  const valor = total.estado === 'ok' ? formatCurrency(total.valor) : total.estado === 'erro' ? 'Indisponível agora' : 'Carregando…';
  const falado = total.estado === 'ok'
    ? `Total a receber dos clientes: ${valor}`
    : total.estado === 'erro' ? 'Total a receber indisponível agora' : 'Carregando o total a receber';
  return (
    <View style={styles.total} accessible accessibilityLabel={falado}>
      <Text style={styles.rotuloTotal}>Total a receber</Text>
      <Text
        style={[styles.valorTotal, total.estado !== 'ok' && styles.valorTotalSemDado]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {valor}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.forest },
  conteudo: { width: '100%', maxWidth: 1280, alignSelf: 'center', gap: 28 },

  topo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  total: {
    flexDirection: 'row', alignItems: 'baseline', gap: 12, flexShrink: 1,
    minHeight: 48, paddingVertical: 10, paddingHorizontal: 20,
    borderRadius: radius.pill, backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.glassBorder,
  },
  rotuloTotal: { fontFamily: fonts.semibold, fontSize: 16, color: colors.onDarkMuted },
  valorTotal: { flexShrink: 1, fontFamily: fonts.heavy, fontSize: 20, color: colors.yellow, fontVariant: ['tabular-nums'] },
  valorTotalSemDado: { fontFamily: fonts.semibold, fontSize: 16, color: colors.onDark },

  titulo: { fontFamily: fonts.heavy, fontSize: 40, lineHeight: 46, color: colors.onDark, marginTop: 2 },
  tituloEstreito: { fontSize: 34, lineHeight: 40 },

  atalhos: { flexDirection: 'row', gap: 20, marginTop: 4 },
  atalhosEmPe: { flexDirection: 'column', gap: 16 },
  // Lado a lado (deitado), as duas células dividem a largura por igual; empilhadas, cada uma tem a própria altura.
  celulaAtalho: { flexGrow: 1, flexBasis: 0 },
  celulaAtalhoEmPe: { flexGrow: 0, flexBasis: 'auto' },
  atalho: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    minHeight: 112,
    paddingLeft: 18,
    paddingRight: 16,
    paddingVertical: 14,
    borderRadius: radius.sheet,
    backgroundColor: colors.surface,
    shadowColor: '#000000', shadowOpacity: 0.22, shadowRadius: 30, shadowOffset: { width: 0, height: 14 }, elevation: 6,
  },
  atalhoPressionado: { backgroundColor: colors.tintSoft },
  circuloAtalho: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  textosAtalho: { flex: 1, gap: 4 },
  tituloAtalho: { fontFamily: fonts.heavy, fontSize: 27, color: colors.ink },
  descricaoAtalho: { fontFamily: fonts.semibold, fontSize: 17, color: colors.muted },
  setaAtalho: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },

  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 24, marginTop: 4 },
  celula: { flexGrow: 1 },
});
