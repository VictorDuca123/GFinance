import { LinearGradient } from 'expo-linear-gradient';
import { ComponentRef, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, heroGradient } from '../constants/theme';
import { authApi } from '../services/api';
import { ApiError } from '../services/http';
import { Button } from './Button';
import { FormField } from './FormField';
import { IconAlert, IconClock, IconEye, IconEyeOff, IconWifiOff } from './icons';
import { LogoMark } from './LogoMark';

const BLOQUEIO_MS = 15 * 60 * 1000;
const LARGURA_LADO_A_LADO = 900;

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
 * Tela de login (canvas, telas 14 e 15). A senha vive só no estado desta tela e nunca é guardada:
 * sem "lembrar senha" e sem preenchimento automático do sistema.
 */
export function TelaLogin({ usuarioInicial = '', avisoInicial = null, onEntrou }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const ladoALado = width >= LARGURA_LADO_A_LADO;

  const [usuario, setUsuario] = useState(usuarioInicial);
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [entrando, setEntrando] = useState(false);
  const [tentou, setTentou] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(avisoInicial);
  // 423: o botão fica desativado por 15 min para este usuário (trocar o usuário libera).
  const [bloqueadoPara, setBloqueadoPara] = useState<string | null>(null);
  const refSenha = useRef<ComponentRef<typeof TextInput>>(null);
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
        setSenha('');
        refSenha.current?.focus();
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

  const olho = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
      onPress={() => setMostrarSenha((m) => !m)}
      hitSlop={2}
      style={({ pressed }) => [styles.olho, pressed && styles.olhoPressionado]}
    >
      {mostrarSenha
        ? <IconEyeOff size={26} color={colors.muted} strokeWidth={2} />
        : <IconEye size={26} color={colors.muted} strokeWidth={2} />}
    </Pressable>
  );

  return (
    // O teclado do sistema empurra o conteúdo para cima: o botão "Entrar" nunca fica coberto.
    <KeyboardAvoidingView style={styles.tela} behavior="padding">
      <LinearGradient {...heroGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <ScrollView
        contentContainerStyle={[
          styles.conteudo,
          { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32 },
          ladoALado && styles.conteudoLado,
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.marca, ladoALado && styles.marcaLado]}>
          <LogoMark grande />
          <Text style={[styles.frase, !ladoALado && styles.fraseEstreita]}>
            Entradas, saídas e pendências da empresa em um só lugar.
          </Text>
          <Text style={styles.subfrase}>Entre para registrar e consultar.</Text>
        </View>

        <View style={styles.cartao}>
          <Text style={styles.titulo} accessibilityRole="header">Entrar</Text>
          <Text style={styles.subtitulo}>Use o usuário e a senha que você recebeu.</Text>

          <View style={styles.campos}>
            <FormField
              label="Usuário"
              rotuloForte
              value={usuario}
              onChangeText={(t) => {
                setUsuario(t);
                if (aviso?.tipo === 'credenciais') setAviso(null);
              }}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              importantForAutofill="no"
              returnKeyType="next"
              onSubmitEditing={() => refSenha.current?.focus()}
              submitBehavior="submit"
              maxLength={100}
              minHeight={64}
              raio={18}
              error={erroUsuario}
            />
            <FormField
              label="Senha"
              rotuloForte
              refEntrada={refSenha}
              value={senha}
              onChangeText={(t) => {
                setSenha(t);
                if (aviso?.tipo === 'credenciais') setAviso(null);
              }}
              placeholder="Sua senha"
              secureTextEntry={!mostrarSenha}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              importantForAutofill="no"
              returnKeyType="go"
              onSubmitEditing={entrar}
              maxLength={200}
              minHeight={64}
              raio={18}
              error={erroSenha}
              marcarErro={aviso?.tipo === 'credenciais'}
              direita={olho}
            />
          </View>

          {/* Mensagem acima do botão, com ícone e texto (nunca só a cor). */}
          {aviso && <AvisoLogin aviso={aviso} />}

          <Button
            label={bloqueado ? 'Aguarde 15 min' : 'Entrar'}
            onPress={entrar}
            loading={entrando}
            disabled={bloqueado}
            hint={bloqueado ? 'Muitas tentativas. Tente de novo em 15 minutos.' : undefined}
            grande
            elevated
          />
          <Text style={styles.rodape}>Esqueceu a senha? Fale com quem cuida do sistema.</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function AvisoLogin({ aviso }: { aviso: Aviso }) {
  const verde = aviso.tipo === 'expirada';
  const cor = verde ? colors.action : colors.error;
  const texto = aviso.tipo === 'credenciais' ? 'Usuário ou senha incorretos. Confira e tente de novo.'
    : aviso.tipo === 'bloqueado' ? 'Muitas tentativas. Tente de novo em 15 minutos.'
    : aviso.tipo === 'expirada' ? 'Sua sessão expirou. Entre de novo para continuar.'
    : aviso.texto;
  const Icone = aviso.tipo === 'credenciais' ? IconAlert
    : aviso.tipo === 'outro' ? IconWifiOff
    : IconClock;
  return (
    <View
      style={[styles.aviso, { backgroundColor: verde ? colors.tint : colors.redTint }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Icone size={24} color={cor} strokeWidth={2.2} />
      <Text style={[styles.textoAviso, { color: cor }]}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.forest },
  conteudo: { flexGrow: 1, justifyContent: 'center', gap: 32, paddingHorizontal: 24, width: '100%', maxWidth: 1280, alignSelf: 'center' },
  conteudoLado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 96, gap: 48 },
  marca: { gap: 18 },
  marcaLado: { flex: 1, maxWidth: 560 },
  frase: { fontFamily: fonts.heavy, fontSize: 30, lineHeight: 38, color: colors.onDark, marginTop: 8 },
  fraseEstreita: { fontSize: 26, lineHeight: 33 },
  subfrase: { fontFamily: fonts.semibold, fontSize: 18, color: 'rgba(255,255,255,0.82)' },

  cartao: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: 28,
    paddingHorizontal: 44,
    paddingTop: 44,
    paddingBottom: 32,
    gap: 18,
    shadowColor: '#000000', shadowOpacity: 0.35, shadowRadius: 60, shadowOffset: { width: 0, height: 24 }, elevation: 16,
  },
  titulo: { fontFamily: fonts.heavy, fontSize: 32, color: colors.ink },
  subtitulo: { fontFamily: fonts.semibold, fontSize: 17, color: colors.muted, marginTop: -10 },
  campos: { gap: 16, marginTop: 6 },
  olho: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  olhoPressionado: { backgroundColor: colors.tintSoft },
  aviso: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 18 },
  textoAviso: { flex: 1, fontFamily: fonts.bold, fontSize: 17, lineHeight: 23 },
  rodape: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted, textAlign: 'center' },
});
