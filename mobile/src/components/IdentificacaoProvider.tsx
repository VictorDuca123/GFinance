import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing, interpolateColor, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { colors, fonts, heroGradient, radius, touch } from '../constants/theme';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { responsaveisApi } from '../services/api';
import { Responsavel } from '../types';
import { Button } from './Button';
import { ErrorBanner } from './ErrorBanner';
import { IconAlert, IconCheck, IconUsers } from './icons';
import { NumberCircle } from './NumberCircle';

const TEXTO_PERGUNTA = 'Quem vai fazer essa alteração?'; // texto fixo definido no RF07
const QTD_ESPERADA = 3;

interface IdentificacaoContextValue {
  /** Abre a janela. Devolve o responsável escolhido, ou null se a pessoa cancelar. */
  identificar: (acao: string) => Promise<Responsavel | null>;
}

const IdentificacaoContext = createContext<IdentificacaoContextValue | null>(null);

export function useIdentificacao(): IdentificacaoContextValue {
  const ctx = useContext(IdentificacaoContext);
  if (!ctx) throw new Error('useIdentificacao deve ser usado dentro de IdentificacaoProvider.');
  return ctx;
}

export function IdentificacaoProvider({ children }: { children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const [acao, setAcao] = useState('');
  // Guarda a função que "preenche o vale" (Promise) de quem pediu a identificação.
  const resolverRef = useRef<((r: Responsavel | null) => void) | null>(null);

  const encerrar = useCallback((escolhido: Responsavel | null) => {
    const resolver = resolverRef.current;
    resolverRef.current = null;
    setAberto(false);
    resolver?.(escolhido);
  }, []);

  const identificar = useCallback((acaoSolicitada: string) => {
    resolverRef.current?.(null); // segurança: se já havia uma janela aberta, cancela a anterior
    return new Promise<Responsavel | null>((resolve) => {
      resolverRef.current = resolve;
      setAcao(acaoSolicitada);
      setAberto(true);
    });
  }, []);

  const valor = useMemo(() => ({ identificar }), [identificar]);

  return (
    <IdentificacaoContext.Provider value={valor}>
      {children}
      <JanelaIdentificacao visivel={aberto} acao={acao} onEscolher={encerrar} onCancelar={() => encerrar(null)} />
    </IdentificacaoContext.Provider>
  );
}

interface JanelaProps {
  visivel: boolean;
  acao: string;
  onEscolher: (r: Responsavel) => void;
  onCancelar: () => void;
}

// Tempo para a pessoa ver o nome escolhido preenchido antes de a janela fechar.
// A varredura leva 500 ms; a janela espera ela terminar e mais um instante.
const ATRASO_ESCOLHA_MS = 600;

function JanelaIdentificacao({ visivel, acao, onEscolher, onCancelar }: JanelaProps) {
  const { height, width } = useWindowDimensions();
  const estreita = width < 520; // tela dividida: menos recuo para sobrar espaço aos nomes
  const [lista, setLista] = useState<Responsavel[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [escolhido, setEscolhido] = useState<Responsavel | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Ao abrir ou fechar a janela, nenhum nome fica marcado e nenhum envio pendente sobra.
  useEffect(() => {
    setEscolhido(null);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [visivel]);

  function escolher(r: Responsavel) {
    if (escolhido) return; // toque duplo ou em outro nome: vale o primeiro
    setEscolhido(r);
    timer.current = setTimeout(() => onEscolher(r), ATRASO_ESCOLHA_MS);
  }

  function cancelar() {
    if (escolhido) return; // já escolheu: a janela está fechando
    onCancelar();
  }

  // A cada abertura busca a lista de novo, para refletir responsáveis ativados ou desativados.
  useEffect(() => {
    if (!visivel) return;
    let ativo = true;
    setCarregando(true);
    setErro(null);
    setLista(null);
    responsaveisApi
      .listar()
      .then((r) => ativo && setLista(r))
      .catch(() => ativo && setErro('Não foi possível carregar os nomes. Confira a conexão com a internet e toque em "Tentar de novo".'))
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
  }, [visivel, tentativa]);

  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={cancelar} statusBarTranslucent>
      <View style={styles.fundo}>
        <View style={[styles.janela, { maxHeight: height - 48 }]} accessibilityViewIsModal>
          <ScrollView contentContainerStyle={[styles.corpo, estreita && styles.corpoEstreito]} bounces={false}>
            <View style={styles.circuloIcone}>
              <IconUsers size={28} color={colors.action} strokeWidth={1.9} />
            </View>
            {/* Quebra igual ao canvas; o leitor de tela lê a frase inteira (RF07). */}
            <Text style={styles.titulo} accessibilityRole="header" accessibilityLabel={TEXTO_PERGUNTA}>
              {estreita ? TEXTO_PERGUNTA : 'Quem vai fazer\nessa alteração?'}
            </Text>
            <Text style={styles.subtitulo}>Toque no seu nome para confirmar.</Text>
            {!!acao && <Text style={styles.acao}>Alteração: {acao}</Text>}

            {carregando && (
              // Três vagas do tamanho dos nomes: a janela não "pula" quando a lista chega.
              <View
                style={styles.nomes}
                accessible
                accessibilityLabel="Carregando os nomes"
                accessibilityLiveRegion="polite"
              >
                {Array.from({ length: QTD_ESPERADA }, (_, i) => (
                  <View key={i} style={styles.vaga}>
                    {i === 1 && <ActivityIndicator color={colors.action} />}
                  </View>
                ))}
              </View>
            )}

            {!!erro && (
              <View style={styles.bloco}>
                <ErrorBanner message={erro} />
                <Text style={styles.acao}>Sem escolher um nome, nada é salvo. O que você preencheu continua na tela.</Text>
                <Button label="Tentar de novo" onPress={() => setTentativa((t) => t + 1)} />
              </View>
            )}

            {lista !== null && lista.length === 0 && (
              <ErrorBanner message="Nenhum responsável ativo cadastrado. Avise a equipe." />
            )}
            {lista !== null && lista.length > 0 && lista.length !== QTD_ESPERADA && (
              <View style={styles.alerta} accessibilityRole="alert">
                <IconAlert size={22} color={colors.ink} />
                <Text style={styles.textoAlerta}>
                  Atenção: eram esperados {QTD_ESPERADA} responsáveis ativos, mas há {lista.length}. Avise a equipe.
                </Text>
              </View>
            )}

            {!!lista?.length && (
              <View style={styles.nomes}>
                {lista.map((r, i) => {
                  const marcado = escolhido?.id === r.id;
                  return (
                    <BotaoResponsavel
                      key={r.id}
                      nome={r.nome}
                      numero={i + 1}
                      marcado={marcado}
                      bloqueado={!!escolhido}
                      onPress={() => escolher(r)}
                    />
                  );
                })}
              </View>
            )}

            <View style={styles.aviso}>
              <IconCheck size={20} color={colors.action} strokeWidth={2.6} />
              <Text style={styles.textoAviso}>A escolha vale só para esta alteração.</Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancelar"
              accessibilityHint="Fecha sem salvar nada"
              onPress={cancelar}
              style={({ pressed }) => [styles.cancelar, pressed && styles.cancelarPressionado]}
            >
              <Text style={styles.textoCancelar}>Cancelar</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

interface BotaoResponsavelProps {
  nome: string; numero: number; marcado: boolean; bloqueado: boolean; onPress: () => void;
}

/**
 * Botão com o nome do responsável. Toque: onda verde (android_ripple) a partir do ponto tocado.
 * Escolhido: "varredura" do canvas, o degradê enche a pílula da esquerda para a direita em 500 ms,
 * e o texto passa a branco junto com o fundo (nunca fica branco sobre branco).
 * Com "Remover animações": o fundo aparece cheio com um fade de 150 ms.
 */
function BotaoResponsavel({ nome, numero, marcado, bloqueado, onPress }: BotaoResponsavelProps) {
  const reduzir = useReduceMotion();
  const avanco = useSharedValue(0); // largura do degradê: 0 → 1
  const opacidade = useSharedValue(0);

  useEffect(() => {
    if (!marcado) {
      avanco.set(0);
      opacidade.set(0);
      return;
    }
    const sempre = { reduceMotion: ReduceMotion.Never };
    if (reduzir) {
      avanco.set(1);
      opacidade.set(withTiming(1, { duration: 150, ...sempre }));
    } else {
      opacidade.set(1);
      avanco.set(withTiming(1, { duration: 500, easing: Easing.bezier(0.35, 0.1, 0.2, 1), ...sempre }));
    }
  }, [marcado, reduzir, avanco, opacidade]);

  const estiloFundo = useAnimatedStyle(() => ({ width: `${avanco.get() * 100}%`, opacity: opacidade.get() }));
  // O texto troca de cor acompanhando o fundo: escuro → branco.
  const estiloTexto = useAnimatedStyle(() => ({
    color: interpolateColor(avanco.get() * opacidade.get(), [0, 0.45, 1], [colors.ink, colors.ink, colors.onDark]),
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nome}
      accessibilityHint="Confirma que é você quem faz esta alteração"
      accessibilityState={{ selected: marcado, disabled: bloqueado && !marcado }}
      onPress={onPress}
      android_ripple={{ color: colors.ripple }}
      style={({ pressed }) => [
        styles.botaoNome,
        pressed && !bloqueado && styles.botaoNomePressionado,
        marcado && styles.botaoNomeEscolhido,
      ]}
    >
      <Animated.View style={[styles.varredura, estiloFundo]} pointerEvents="none">
        <LinearGradient {...heroGradient} style={styles.degradeVarredura} />
      </Animated.View>
      <NumberCircle numero={numero} invertido={marcado} />
      <Animated.Text style={[styles.textoNome, estiloTexto]} numberOfLines={2}>{nome}</Animated.Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // O degradê tem a largura da pílula inteira; só a parte já "varrida" aparece.
  varredura: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' },
  degradeVarredura: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 600 },
  fundo: {
    flex: 1,
    backgroundColor: colors.scrimMoss,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  janela: {
    width: '100%',
    maxWidth: 600,
    backgroundColor: colors.surface,
    borderRadius: radius.sheet,
    overflow: 'hidden',
    shadowColor: '#000000', shadowOpacity: 0.35, shadowRadius: 60, shadowOffset: { width: 0, height: 24 }, elevation: 16,
  },
  corpo: { paddingHorizontal: 40, paddingTop: 40, paddingBottom: 24, gap: 12, alignItems: 'stretch' },
  corpoEstreito: { paddingHorizontal: 20, paddingTop: 28 },
  circuloIcone: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: colors.tint, marginBottom: 4,
    alignItems: 'center', justifyContent: 'center', alignSelf: 'center',
  },
  titulo: { fontFamily: fonts.heavy, fontSize: 29, lineHeight: 34, color: colors.ink, textAlign: 'center' },
  subtitulo: { fontFamily: fonts.semibold, fontSize: 19, color: colors.muted, textAlign: 'center' },
  acao: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted, textAlign: 'center' },
  vaga: {
    height: 76, borderRadius: 38, backgroundColor: colors.skeleton,
    alignItems: 'center', justifyContent: 'center',
  },
  bloco: { gap: 12 },
  nomes: { gap: 12, marginTop: 8 },
  botaoNome: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    minHeight: 76,
    borderRadius: 38,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    overflow: 'hidden',
  },
  botaoNomePressionado: { borderColor: colors.pressedBorder, backgroundColor: colors.tintSoft },
  botaoNomeEscolhido: { borderColor: colors.moss },
  textoNome: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 21, color: colors.ink, textAlign: 'center' },
  alerta: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: colors.warnBg, borderRadius: 20, paddingVertical: 12, paddingHorizontal: 16,
  },
  textoAlerta: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, color: colors.ink },
  aviso: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: colors.tint, borderRadius: 20, paddingVertical: 12, paddingHorizontal: 16,
  },
  textoAviso: { fontFamily: fonts.semibold, fontSize: 16, color: colors.action },
  cancelar: { minHeight: touch, alignItems: 'center', justifyContent: 'center', borderRadius: touch / 2 },
  cancelarPressionado: { backgroundColor: colors.bg },
  textoCancelar: { fontFamily: fonts.semibold, fontSize: 19, color: colors.muted },
});