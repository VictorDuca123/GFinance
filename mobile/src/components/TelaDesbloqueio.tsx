import { setStatusBarStyle } from 'expo-status-bar';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '../constants/theme';
import { Button } from './Button';
import { FundoMusgo } from './FundoMusgo';
import { IconLock } from './icons';
import { LogoMark } from './LogoMark';

interface Props {
  /** true enquanto o Face ID (ou o código) está na tela. */
  pedindo: boolean;
  onDesbloquear: () => void;
  /** Saída de emergência: cancela a sessão deste aparelho e volta ao login com usuário e senha. */
  onUsarSenha: () => void;
}

/**
 * Tela de app travado (celular): aparece ao abrir o app e ao voltar depois de alguns minutos fora.
 * Cobre o app inteiro; o que estava aberto continua montado por baixo.
 * Usa só o fundo, a marca, o botão e o "link" discreto que já existem no app.
 */
export function TelaDesbloqueio({ pedindo, onDesbloquear, onUsarSenha }: Props) {
  const insets = useSafeAreaInsets();
  // Fundo escuro: ícones da barra de status claros enquanto a tela de bloqueio estiver aberta.
  useEffect(() => {
    setStatusBarStyle('light');
    return () => setStatusBarStyle('dark');
  }, []);
  return (
    <View style={styles.tela} accessibilityViewIsModal>
      <FundoMusgo />
      <View style={[styles.conteudo, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
        <LogoMark />
        <View style={styles.centro}>
          <IconLock size={44} color={colors.onDark} strokeWidth={2} />
          <Text style={styles.titulo} accessibilityRole="header">O GFinance está bloqueado</Text>
          <Text style={styles.texto}>Use o Face ID ou o código do iPhone para continuar.</Text>
          <View style={styles.botao}>
            <Button label="Desbloquear" variant="outline" onPress={onDesbloquear} loading={pedindo} disabled={pedindo} />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Encerra a sessão neste aparelho e volta para a tela de entrar"
            disabled={pedindo}
            onPress={onUsarSenha}
            style={({ pressed }) => [styles.link, pressed && styles.linkPressionado]}
          >
            <Text style={styles.textoLink}>Entrar com usuário e senha</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  conteudo: { flex: 1, paddingHorizontal: 24, alignItems: 'center' },
  centro: { flex: 1, width: '100%', maxWidth: 400, alignItems: 'center', justifyContent: 'center', gap: 16 },
  titulo: { fontFamily: fonts.heavy, fontSize: 28, lineHeight: 34, color: colors.onDark, textAlign: 'center' },
  texto: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 24, color: colors.onDarkMuted, textAlign: 'center' },
  botao: { width: '100%', marginTop: 12 },
  link: { minHeight: 48, paddingHorizontal: 16, borderRadius: 24, justifyContent: 'center' },
  linkPressionado: { backgroundColor: colors.onDarkPressed },
  textoLink: { fontFamily: fonts.semibold, fontSize: 17, color: colors.onDarkSoft },
});
