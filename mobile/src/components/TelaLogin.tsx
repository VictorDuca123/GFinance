import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { API_SEM_ENDERECO, API_URL } from '../constants/config';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { authApi } from '../services/api';
import { ApiError } from '../services/http';
import { canto, cor, espacamentoTitulo, fonte } from '../theme/opcaoC';
import { vibrar } from '../utils/vibrar';
import { CampoFlutuante, RefCampo } from './CampoFlutuante';
import { IconAlert, IconClock, IconEye, IconEyeOff, IconLock, IconUser, IconWifiOff } from './icons';
import { MarcaPequena } from './MarcaPequena';
import { BotaoPrincipal } from './PecasOpcaoC';

const BLOQUEIO_MS = 15 * 60 * 1000;
const ERROS_ATE_BLOQUEAR = 5;

type Aviso =
  | { tipo: 'credenciais' }
  | { tipo: 'bloqueado' }
  | { tipo: 'expirada' }
  | { tipo: 'outro'; texto: string };

interface Props {
  /** Usuário já conhecido (sessão expirada ou depois de sair): o campo vem preenchido. Só na memória. */
  usuarioInicial?: string;
  avisoInicial?: { tipo: 'expirada' } | { tipo: 'outro'; texto: string } | null;
  onEntrou: (usuario: string) => void;
}

const doisDigitos = (n: number) => String(n).padStart(2, '0');
const relogio = (ms: number) => `${Math.floor(ms / 60000)}:${doisDigitos(Math.floor((ms % 60000) / 1000))}`;

/**
 * Login: título "Bom te ver de novo.", dois campos com rótulo flutuante e os botões no alcance do polegar.
 * Usuário e senha usam os tipos do iOS para o iPhone sugerir a senha salva na barra "Senhas".
 * A senha vive só no estado desta tela; o app nunca a guarda.
 */
export function TelaLogin({ usuarioInicial = '', avisoInicial = null, onEntrou }: Props) {
  const insets = useSafeAreaInsets();
  const reduzir = useReduceMotion();

  const [usuario, setUsuario] = useState(usuarioInicial);
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [entrando, setEntrando] = useState(false);
  const [tentou, setTentou] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(avisoInicial);
  const [bloqueio, setBloqueio] = useState<{ usuario: string; ate: number } | null>(null);
  const [agora, setAgora] = useState(() => Date.now());
  const refSenha = useRef<RefCampo>(null);
  const tremor = useSharedValue(0);

  const usuarioLimpo = usuario.trim();
  const restante = bloqueio && bloqueio.usuario === usuarioLimpo.toLowerCase() ? bloqueio.ate - agora : 0;
  const bloqueado = restante > 0;

  useEffect(() => {
    if (!bloqueio) return;
    const id = setInterval(() => {
      const t = Date.now();
      setAgora(t);
      if (t >= bloqueio.ate) setBloqueio(null);
    }, 1000);
    return () => clearInterval(id);
  }, [bloqueio]);

  const erroUsuario = tentou && !usuarioLimpo;
  const erroSenha = (tentou && !senha) || aviso?.tipo === 'credenciais';

  const estiloTremor = useAnimatedStyle(() => ({ transform: [{ translateX: tremor.get() }] }));
  function tremer() {
    vibrar.erro();
    if (reduzir) return;
    const passo = { duration: 50, reduceMotion: ReduceMotion.Never };
    tremor.set(withSequence(
      withTiming(-8, passo), withTiming(8, passo), withTiming(-6, passo), withTiming(6, passo), withTiming(0, passo),
    ));
  }

  async function entrar() {
    setTentou(true);
    if (!usuarioLimpo || !senha) {
      tremer();
      return;
    }
    if (entrando || bloqueado) return;
    setEntrando(true);
    setAviso(null);
    try {
      await authApi.entrar(usuarioLimpo, senha);
      setSenha('');
      onEntrou(usuarioLimpo);
    } catch (e) {
      const tipo = e instanceof ApiError ? e.tipo : null;
      setSenha('');
      tremer();
      if (tipo === 'credenciais') {
        setAviso({ tipo: 'credenciais' });
        setTimeout(() => refSenha.current?.focus(), 50);
      } else if (tipo === 'bloqueado') {
        setAviso({ tipo: 'bloqueado' });
        const t = Date.now();
        setAgora(t);
        setBloqueio({ usuario: usuarioLimpo.toLowerCase(), ate: t + BLOQUEIO_MS });
      } else {
        setAviso({ tipo: 'outro', texto: e instanceof Error ? e.message : 'Não foi possível entrar. Tente de novo.' });
      }
    } finally {
      setEntrando(false);
    }
  }

  const esqueceu = () => {
    const texto = 'Fale com quem cuida do sistema para trocar a sua senha.';
    if (Platform.OS === 'web') window.alert(texto);
    else Alert.alert('Esqueceu a senha?', texto);
  };

  const limparAvisoDeErro = () => { if (aviso?.tipo === 'credenciais') setAviso(null); };

  return (
    <KeyboardAvoidingView style={styles.tela} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.conteudo, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.coluna}>
          <MarcaPequena />

          <View style={styles.blocoTitulo}>
            <Text style={styles.titulo} accessibilityRole="header" accessibilityLabel="Bom te ver de novo.">Bom te ver</Text>
            <View style={styles.realce} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Text style={styles.titulo}>de novo.</Text>
            </View>
            <Text style={styles.subtitulo}>Entre para ver como está o mês.</Text>
          </View>

          {aviso?.tipo === 'expirada' && (
            <View style={styles.avisoVerde} accessibilityRole="alert">
              <IconClock size={20} color={cor.musgo} strokeWidth={2.2} />
              <Text style={styles.textoAvisoVerde}>Sua sessão expirou. Entre de novo para continuar.</Text>
            </View>
          )}

          <Animated.View style={[styles.campos, estiloTremor]}>
            <CampoFlutuante
              rotulo="Usuário"
              Icone={IconUser}
              value={usuario}
              onChangeText={(t) => { setUsuario(t); limparAvisoDeErro(); }}
              editable={!entrando}
              erro={erroUsuario}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              textContentType="username"
              returnKeyType="next"
              onSubmitEditing={() => refSenha.current?.focus()}
              submitBehavior="submit"
              maxLength={100}
            />
            <CampoFlutuante
              rotulo="Senha"
              Icone={IconLock}
              refEntrada={refSenha}
              value={senha}
              onChangeText={(t) => { setSenha(t); limparAvisoDeErro(); }}
              editable={!entrando}
              erro={erroSenha}
              secureTextEntry={!mostrarSenha}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={entrar}
              maxLength={200}
              direita={(
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                  onPress={() => setMostrarSenha((m) => !m)}
                  style={({ pressed }) => [styles.mostrar, pressed && styles.pressionado]}
                >
                  {mostrarSenha
                    ? <IconEyeOff size={18} color={cor.destaque} strokeWidth={2.2} />
                    : <IconEye size={18} color={cor.destaque} strokeWidth={2.2} />}
                  <Text style={styles.textoMostrar}>{mostrarSenha ? 'Ocultar' : 'Mostrar'}</Text>
                </Pressable>
              )}
            />
          </Animated.View>

          {(tentou && (!usuarioLimpo || !senha) && !aviso) && (
            <Mensagem
              titulo={!usuarioLimpo ? 'Informe o usuário.' : 'Informe a senha.'}
            />
          )}
          {aviso?.tipo === 'credenciais' && (
            <Mensagem
              titulo="Usuário ou senha incorretos."
              texto={`Depois de ${ERROS_ATE_BLOQUEAR} erros seguidos, o acesso fica bloqueado por 1 minuto.`}
            />
          )}
          {aviso?.tipo === 'bloqueado' && (
            <Mensagem
              Icone="relogio"
              titulo="Acesso bloqueado por segurança."
              texto={bloqueado ? `Tente de novo em ${relogio(restante)}.` : 'Já pode tentar de novo.'}
            />
          )}
          {aviso?.tipo === 'outro' && <Mensagem Icone="conexao" titulo={aviso.texto} />}

          <Pressable
            onPress={esqueceu}
            accessibilityRole="button"
            style={({ pressed }) => [styles.esqueceu, pressed && styles.pressionado]}
          >
            <Text style={styles.textoEsqueceu}>Esqueceu a senha?</Text>
          </Pressable>

          <View style={styles.rodape}>
            <BotaoPrincipal
              rotulo={bloqueado ? `Aguarde ${relogio(restante)}` : 'Entrar'}
              onPress={entrar}
              carregando={entrando}
              rotuloCarregando="Entrando…"
              desabilitado={bloqueado}
            />
            <View style={styles.protegido}>
              <IconLock size={14} color={cor.textoSecundario} strokeWidth={2.2} />
              <Text style={styles.textoProtegido}>Conexão protegida</Text>
            </View>
            {!API_SEM_ENDERECO && (
              <Pressable
                accessibilityRole="link"
                accessibilityHint="Abre a política de privacidade e os termos de uso"
                onPress={() => WebBrowser.openBrowserAsync(`${API_URL}/privacidade`).catch(() => undefined)}
                style={({ pressed }) => [styles.linkPrivacidade, pressed && styles.pressionado]}
              >
                <Text style={styles.textoPrivacidade}>Privacidade e termos</Text>
              </Pressable>
            )}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Mensagem({ titulo, texto, Icone = 'alerta' }: { titulo: string; texto?: string; Icone?: 'alerta' | 'relogio' | 'conexao' }) {
  const Simbolo = Icone === 'relogio' ? IconClock : Icone === 'conexao' ? IconWifiOff : IconAlert;
  return (
    <View style={styles.mensagem} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Simbolo size={20} color={cor.negativo} strokeWidth={2.2} />
      <View style={styles.textosMensagem}>
        <Text style={styles.tituloMensagem}>{titulo}</Text>
        {!!texto && <Text style={styles.textoMensagem}>{texto}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cor.fundo },
  conteudo: { flexGrow: 1, paddingHorizontal: 24 },
  coluna: { flex: 1, width: '100%', maxWidth: 440, alignSelf: 'center', gap: 14 },

  blocoTitulo: { marginTop: 36, marginBottom: 18, alignItems: 'flex-start' },
  titulo: { fontFamily: fonte.tituloForte, fontSize: 46, lineHeight: 50, letterSpacing: espacamentoTitulo(46), color: cor.musgo },
  realce: { backgroundColor: cor.entrouFundo, borderRadius: canto.valorDestaque, paddingHorizontal: 8, marginLeft: -8 },
  subtitulo: { fontFamily: fonte.texto, fontSize: 17, color: cor.textoSecundario, marginTop: 12 },

  avisoVerde: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: cor.entrouFundo, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14,
  },
  textoAvisoVerde: { flex: 1, fontFamily: fonte.textoSemi, fontSize: 15, color: cor.musgo },

  campos: { gap: 12 },
  mostrar: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 8, borderRadius: 12 },
  textoMostrar: { fontFamily: fonte.textoSemi, fontSize: 15, color: cor.destaque },
  pressionado: { opacity: 0.6 },

  mensagem: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  textosMensagem: { flex: 1, gap: 2 },
  tituloMensagem: { fontFamily: fonte.textoSemi, fontSize: 15, color: cor.negativo },
  textoMensagem: { fontFamily: fonte.texto, fontSize: 15, color: cor.textoSecundario },

  esqueceu: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center' },
  textoEsqueceu: { fontFamily: fonte.textoSemi, fontSize: 15, color: cor.destaque },

  rodape: { marginTop: 'auto', paddingTop: 24, gap: 12 },
  protegido: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  textoProtegido: { fontFamily: fonte.textoMedio, fontSize: 13, color: cor.textoSecundario },
  linkPrivacidade: { alignSelf: 'center', minHeight: 44, justifyContent: 'center' },
  textoPrivacidade: { fontFamily: fonte.textoMedio, fontSize: 13, color: cor.textoSecundario, textDecorationLine: 'underline' },
});
