import { LinearGradient } from 'expo-linear-gradient';
import { ComponentRef, ReactNode, Ref, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, useWindowDimensions, View,
} from 'react-native';
import Animated, {
  interpolateColor, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient as SvgLinear, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { colors, fonts, shadow } from '../constants/theme';
import * as WebBrowser from 'expo-web-browser';
import { API_SEM_ENDERECO, API_URL } from '../constants/config';
import { authApi } from '../services/api';
import { ApiError } from '../services/http';
import { Button } from './Button';
import {
  IconAlert, IconArrowIn, IconClock, IconEye, IconEyeOff, IconLock, IconProps, IconShield, IconUser, IconWarning, IconWifiOff,
} from './icons';
import { LogoMark } from './LogoMark';

const BLOQUEIO_MS = 15 * 60 * 1000;
const LARGURA_COM_PAINEL = 900; // abaixo disso (celular em pé), só o formulário, com o logo no topo
const PAINEL_MAX = 728; // 57% de 1280 (tablet deitado)
const MARGEM_PAINEL = 16;
const ESPACO_FORMULARIO = 400 + 2 * 24; // formulário + margens laterais da área branca

/** 728 no tablet deitado; em telas menores, 57% da largura, sem apertar o formulário de 400. */
function larguraDoPainel(tela: number): number {
  return Math.min(PAINEL_MAX, Math.round(tela * 0.57), tela - 2 * MARGEM_PAINEL - ESPACO_FORMULARIO);
}
type RefEntrada = ComponentRef<typeof TextInput>;

type Aviso =
  | { tipo: 'credenciais' }
  | { tipo: 'bloqueado' }
  | { tipo: 'expirada' }
  | { tipo: 'outro'; texto: string };

interface Props {
  /** Usuário já conhecido (sessão expirada ou depois de sair): o campo vem preenchido. Só na memória. */
  usuarioInicial?: string;
  /** "Sua sessão expirou…" (aviso verde) ou uma falha ao verificar a sessão ao abrir o app. */
  avisoInicial?: { tipo: 'expirada' } | { tipo: 'outro'; texto: string } | null;
  onEntrou: (usuario: string) => void;
}

/**
 * Tela de login (canvas, telas 14 e 15): painel musgo ilustrativo à esquerda e formulário à direita, em
 * fundo branco. A senha vive só no estado desta tela e nunca é guardada: sem "lembrar senha" e sem
 * preenchimento automático do sistema.
 */
export function TelaLogin({ usuarioInicial = '', avisoInicial = null, onEntrou }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const comPainel = width >= LARGURA_COM_PAINEL;

  const [usuario, setUsuario] = useState(usuarioInicial);
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [entrando, setEntrando] = useState(false);
  const [tentou, setTentou] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(avisoInicial);
  // 423: o botão fica desativado por 15 min para este usuário (trocar o usuário libera).
  const [bloqueadoPara, setBloqueadoPara] = useState<string | null>(null);
  const refSenha = useRef<RefEntrada>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const usuarioLimpo = usuario.trim();
  const bloqueado = !!bloqueadoPara && bloqueadoPara === usuarioLimpo.toLowerCase();
  const erroUsuario = tentou && !usuarioLimpo ? 'Informe o usuário.' : null;
  const erroSenha = tentou && !senha ? 'Informe a senha.' : null;

  async function entrar() {
    setTentou(true);
    if (!usuarioLimpo || !senha || entrando || bloqueado) return;
    setEntrando(true);
    setAviso(null);
    try {
      await authApi.entrar(usuarioLimpo, senha);
      setSenha('');
      onEntrou(usuarioLimpo);
    } catch (e) {
      const tipo = e instanceof ApiError ? e.tipo : null;
      if (tipo === 'credenciais') {
        setAviso({ tipo: 'credenciais' });
      } else if (tipo === 'bloqueado') {
        setAviso({ tipo: 'bloqueado' });
        const chave = usuarioLimpo.toLowerCase();
        setBloqueadoPara(chave);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setBloqueadoPara((b) => (b === chave ? null : b)), BLOQUEIO_MS);
      } else {
        setAviso({ tipo: 'outro', texto: e instanceof Error ? e.message : 'Não foi possível entrar. Tente de novo.' });
      }
    } finally {
      setEntrando(false);
    }
  }

  const limparAvisoDeErro = () => { if (aviso?.tipo === 'credenciais') setAviso(null); };

  const formulario = (
    <View style={styles.formulario}>
      {!comPainel && <View style={styles.logoTopo}><LogoMark escuro /></View>}
      <Text style={styles.titulo} accessibilityRole="header">Entrar</Text>
      <Text style={styles.subtitulo}>Use o usuário e a senha que você recebeu.</Text>

      <View style={styles.campos}>
        <CampoLogin
          rotulo="Usuário"
          Icone={IconUser}
          value={usuario}
          onChangeText={(t) => { setUsuario(t); limparAvisoDeErro(); }}
          returnKeyType="next"
          onSubmitEditing={() => refSenha.current?.focus()}
          submitBehavior="submit"
          maxLength={100}
          erro={erroUsuario}
        />
        <CampoLogin
          rotulo="Senha"
          Icone={IconLock}
          refEntrada={refSenha}
          value={senha}
          onChangeText={(t) => { setSenha(t); limparAvisoDeErro(); }}
          placeholder="Sua senha"
          secureTextEntry={!mostrarSenha}
          returnKeyType="go"
          onSubmitEditing={entrar}
          maxLength={200}
          erro={erroSenha}
          marcarErro={aviso?.tipo === 'credenciais'}
          direita={(
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
              onPress={() => setMostrarSenha((m) => !m)}
              hitSlop={2} // 44 dp visíveis, 48 dp de toque
              style={({ pressed }) => [styles.olho, pressed && styles.olhoPressionado]}
            >
              {mostrarSenha
                ? <IconEyeOff size={24} color={colors.textSoft} strokeWidth={2} />
                : <IconEye size={24} color={colors.textSoft} strokeWidth={2} />}
            </Pressable>
          )}
        />
      </View>

      {/* Mensagem acima do botão, com ícone e texto (nunca só a cor). */}
      {aviso && <AvisoLogin aviso={aviso} />}

      <Button
        label={bloqueado ? 'Aguarde 15 min' : 'Entrar'}
        onPress={entrar}
        loading={entrando}
        disabled={bloqueado}
        hint={bloqueado ? 'Muitas tentativas. Tente de novo em 1 minuto.' : undefined}
        elevated
      />

      <View style={styles.esqueceu}>
        <Text style={styles.textoEsqueceu}>Esqueceu a senha?</Text>
        {/* Mesmo estilo da linha de cima: não é link (tocar não faz nada). */}
        <Text style={styles.textoEsqueceu}>Fale com quem cuida do sistema.</Text>
      </View>

      <View style={styles.protegido}>
        <IconShield size={20} color={colors.textFaint} strokeWidth={2} />
        <Text style={styles.textoProtegido}>Acesso protegido por senha</Text>
      </View>

      {/* Exigência da App Store: a política de privacidade abre de dentro do app (página pública do site). */}
      {!API_SEM_ENDERECO && (
        <Pressable
          accessibilityRole="link"
          accessibilityHint="Abre a política de privacidade e os termos de uso"
          onPress={() => WebBrowser.openBrowserAsync(`${API_URL}/privacidade`).catch(() => undefined)}
          style={({ pressed }) => [styles.linkPrivacidade, pressed && styles.linkPressionado]}
        >
          <Text style={[styles.textoProtegido, styles.textoLink]}>Privacidade e termos</Text>
        </Pressable>
      )}
    </View>
  );

  return (
    // O teclado do tablet cobre a metade de baixo: o formulário começa alto e a tela rola para cima.
    <KeyboardAvoidingView style={styles.tela} behavior="padding">
      <View style={[styles.linha, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        {comPainel && (
          <PainelIlustrado largura={larguraDoPainel(width)} />
        )}
        <ScrollView
          style={styles.rolagem}
          contentContainerStyle={[styles.conteudo, comPainel ? styles.conteudoComPainel : styles.conteudoSemPainel]}
          keyboardShouldPersistTaps="handled"
        >
          {formulario}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

/* ---------- Campo do login (canvas, tela 14) ---------- */

interface CampoProps extends Omit<TextInputProps, 'style'> {
  rotulo: string;
  Icone: (p: IconProps) => ReactNode;
  /** Mensagem embaixo do campo (ex.: "Informe a senha."). */
  erro?: string | null;
  /** Destaca o campo como errado sem texto embaixo (a mensagem fica acima do botão). */
  marcarErro?: boolean;
  direita?: ReactNode;
  refEntrada?: Ref<RefEntrada>;
}

/**
 * 60 dp, fundo #F5F7F4, borda 1,5 #E3E8DF e cantos 16, com ícone à esquerda.
 * Em foco: fundo branco, borda 2 musgo e halo (transição de 180 ms; só cor e fade).
 * Com erro: fundo rosado, borda 2 vermelha e ícone vermelho.
 */
function CampoLogin({ rotulo, Icone, erro, marcarErro, direita, refEntrada, onFocus, onBlur, ...input }: CampoProps) {
  const [foco, setFoco] = useState(false);
  const comErro = !!erro || !!marcarErro;
  const realce = useSharedValue(0);
  useEffect(() => {
    realce.set(withTiming(foco && !comErro ? 1 : 0, { duration: 180, reduceMotion: ReduceMotion.Never }));
  }, [foco, comErro, realce]);
  const estiloCampo = useAnimatedStyle(() => (comErro ? {} : {
    backgroundColor: interpolateColor(realce.get(), [0, 1], [colors.fieldBg, colors.surface]),
    borderColor: interpolateColor(realce.get(), [0, 1], [colors.fieldBorder, colors.action]),
  }));
  const estiloHalo = useAnimatedStyle(() => ({ opacity: realce.get() }));
  const corIcone = comErro ? colors.error : foco ? colors.action : colors.textFaint;

  return (
    <View style={styles.blocoCampo}>
      <Text style={styles.rotulo}>{rotulo}</Text>
      <Animated.View style={[styles.campo, foco && !comErro && styles.campoFoco, comErro && styles.campoErro, estiloCampo]}>
        <Animated.View style={[styles.halo, estiloHalo]} pointerEvents="none" />
        <Icone size={22} color={corIcone} strokeWidth={2} />
        <TextInput
          ref={refEntrada}
          {...input}
          accessibilityLabel={rotulo}
          accessibilityHint={erro ?? undefined}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          importantForAutofill="no"
          placeholderTextColor={colors.textFaint}
          onFocus={(e) => { setFoco(true); onFocus?.(e); }}
          onBlur={(e) => { setFoco(false); onBlur?.(e); }}
          style={styles.entrada}
        />
        {direita}
      </Animated.View>
      {!!erro && (
        <View style={styles.erroCampo} accessibilityRole="alert">
          <IconWarning size={18} color={colors.error} strokeWidth={2.2} />
          <Text style={styles.textoErroCampo}>{erro}</Text>
        </View>
      )}
    </View>
  );
}

function AvisoLogin({ aviso }: { aviso: Aviso }) {
  const verde = aviso.tipo === 'expirada';
  const cor = verde ? colors.action : colors.error;
  const texto = aviso.tipo === 'credenciais' ? 'Usuário ou senha incorretos. Confira e tente de novo.'
    : aviso.tipo === 'bloqueado' ? 'Muitas tentativas. Tente de novo em 1 minuto.'
    : aviso.tipo === 'expirada' ? 'Sua sessão expirou. Entre de novo para continuar.'
    : aviso.texto;
  const Icone = aviso.tipo === 'credenciais' ? IconAlert : aviso.tipo === 'outro' ? IconWifiOff : IconClock;
  return (
    <View
      style={[styles.aviso, { backgroundColor: verde ? colors.tint : colors.redTint }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Icone size={22} color={cor} strokeWidth={2.2} />
      <Text style={[styles.textoAviso, { color: cor }]}>{texto}</Text>
    </View>
  );
}

/* ---------- Painel ilustrado (só decoração, valores fixos e fictícios, sem API) ---------- */

// Degradê 160°: do alto (um pouco à esquerda) para baixo (um pouco à direita).
const DEGRADE_PAINEL = [colors.deep, colors.action, colors.moss, colors.deep] as const;
// Mini gráfico do cartão de vidro (forma fixa, fictícia).
const PONTOS = [[0, 52], [60, 40], [120, 46], [180, 26], [240, 34], [300, 10]] as const;

function PainelIlustrado({ largura }: { largura: number }) {
  const linha = PONTOS.map(([x, y]) => `${x},${y}`).join(' L');
  return (
    <View
      style={[styles.painel, { width: largura }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <LinearGradient
        colors={DEGRADE_PAINEL}
        locations={[0, 0.4, 0.72, 1]}
        start={{ x: 0.33, y: 0 }}
        end={{ x: 0.67, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* Brilho claro no alto à esquerda e sombra escura embaixo à direita (degradês radiais). */}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <RadialGradient id="brilho" cx="18%" cy="12%" rx="55%" ry="45%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.2} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="sombra" cx="92%" cy="95%" rx="60%" ry="45%">
            <Stop offset="0" stopColor="#000000" stopOpacity={0.4} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#brilho)" />
        <Rect width="100%" height="100%" fill="url(#sombra)" />
      </Svg>

      <View style={styles.painelConteudo}>
        <LogoMark />
        <Text style={styles.painelTitulo}>{'O que entra, o que sai\ne o que falta receber.'}</Text>
        <Text style={styles.painelTexto}>Registre e consulte as finanças da empresa de qualquer lugar.</Text>

        <View style={styles.ilustracao}>
          <View style={styles.vidro}>
            <Text style={styles.vidroRotulo}>Lucro de novembro</Text>
            <View style={styles.vidroLinha}>
              <Text style={styles.vidroValor}>R$ 5.700,00</Text>
              <Text style={styles.vidroVariacao}>+30%</Text>
            </View>
            <Svg width={310} height={64} viewBox="0 0 310 64">
              <Defs>
                <SvgLinear id="area" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.28} />
                  <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
                </SvgLinear>
              </Defs>
              <Path d={`M${linha} L300,64 L0,64 Z`} fill="url(#area)" />
              <Path d={`M${linha}`} fill="none" stroke="#FFFFFF" strokeOpacity={0.9} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
              <Circle cx={300} cy={10} r={8} fill="#FFFFFF" fillOpacity={0.3} />
              <Circle cx={300} cy={10} r={4.5} fill="#FFFFFF" />
            </Svg>
          </View>
          {/* Aviso flutuante, como o do app depois de salvar (nome fictício). */}
          <View style={styles.flutuante}>
            <View style={styles.flutuanteIcone}><IconArrowIn size={22} color={colors.action} strokeWidth={2.2} /></View>
            <View>
              <Text style={styles.flutuanteTitulo}>Entrada registrada</Text>
              <Text style={styles.flutuanteTexto}>R$ 800,00 de Ana Teste</Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.surface },
  linha: { flex: 1, flexDirection: 'row' },
  rolagem: { flex: 1 },
  conteudo: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 24 },
  // Começa alto: com o teclado aberto, campos e botão continuam à vista.
  conteudoComPainel: { paddingTop: 96, paddingBottom: 24 },
  conteudoSemPainel: { paddingTop: 32, paddingBottom: 24 },

  formulario: { flex: 1, width: '100%', maxWidth: 400, gap: 16 },
  logoTopo: { marginBottom: 16 },
  titulo: { fontFamily: fonts.heavy, fontSize: 36, color: colors.ink },
  subtitulo: { fontFamily: fonts.medium, fontSize: 17, color: colors.textSoft, marginTop: -4 },
  // Respiro maior antes do botão (28 entre o campo de senha e o botão, como no canvas).
  campos: { gap: 18, marginTop: 8, marginBottom: 12 },

  blocoCampo: { gap: 8 },
  rotulo: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  campo: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    minHeight: 60, borderRadius: 16, borderWidth: 1.5, borderColor: colors.fieldBorder,
    backgroundColor: colors.fieldBg, paddingLeft: 18, paddingRight: 8,
  },
  campoFoco: { borderWidth: 2, paddingLeft: 17.5 },
  campoErro: { borderWidth: 2, paddingLeft: 17.5, borderColor: colors.error, backgroundColor: colors.errorFieldBg },
  halo: {
    position: 'absolute', top: -6, left: -6, right: -6, bottom: -6,
    borderRadius: 22, borderWidth: 4, borderColor: colors.focusRing,
  },
  entrada: { flex: 1, minHeight: 54, fontFamily: fonts.bold, fontSize: 18, color: colors.ink, paddingVertical: 0 },
  olho: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  olhoPressionado: { backgroundColor: colors.tint },
  erroCampo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  textoErroCampo: { flex: 1, fontFamily: fonts.bold, fontSize: 16, color: colors.error },

  aviso: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 16 },
  textoAviso: { flex: 1, fontFamily: fonts.bold, fontSize: 16, lineHeight: 22 },

  esqueceu: { gap: 2, marginTop: 6 },
  textoEsqueceu: { fontFamily: fonts.medium, fontSize: 16, color: colors.textSoft },
  protegido: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 'auto', paddingTop: 32 },
  textoProtegido: { fontFamily: fonts.semibold, fontSize: 16, color: colors.textFaint },
  linkPrivacidade: { alignSelf: 'flex-start', minHeight: 48, justifyContent: 'center', borderRadius: 8 },
  linkPressionado: { opacity: 0.6 },
  textoLink: { textDecorationLine: 'underline' },

  // Altura: a tela toda, menos 16 em cima e embaixo (estica na linha).
  painel: { margin: MARGEM_PAINEL, borderRadius: 28, overflow: 'hidden' },
  // Margem interna de 56; o logo fica a 48 do topo. O cartão de lucro termina a 56 da esquerda e de baixo.
  painelConteudo: { flex: 1, paddingTop: 48, paddingHorizontal: 56, paddingBottom: 56 },
  painelTitulo: { fontFamily: fonts.heavy, fontSize: 48, lineHeight: 54, color: colors.onDark, marginTop: 64, maxWidth: 600 },
  painelTexto: { fontFamily: fonts.medium, fontSize: 19, lineHeight: 27, color: colors.onDarkSoft, marginTop: 14, maxWidth: 400 },
  ilustracao: { marginTop: 'auto', paddingTop: 48 },
  vidro: {
    width: 372, padding: 24, gap: 6, borderRadius: 22,
    backgroundColor: colors.onDarkPressed, borderWidth: 1, borderColor: colors.glassEdge,
  },
  vidroRotulo: { fontFamily: fonts.semibold, fontSize: 16, color: colors.onDarkSoft },
  vidroLinha: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  vidroValor: { fontFamily: fonts.heavy, fontSize: 34, color: colors.onDark, fontVariant: ['tabular-nums'] },
  vidroVariacao: { fontFamily: fonts.bold, fontSize: 17, color: colors.lucroClaro },
  flutuante: {
    // Sobe 20 acima do cartão de lucro e passa 36 da borda direita dele.
    position: 'absolute', top: 28, left: 336,
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: colors.surface, borderRadius: 18, paddingVertical: 12, paddingLeft: 12, paddingRight: 18,
    ...shadow.floating,
  },
  flutuanteIcone: { width: 40, height: 40, borderRadius: 10, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  flutuanteTitulo: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  flutuanteTexto: { fontFamily: fonts.bold, fontSize: 16, color: colors.action },
});
