import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { canto, cor, espacamentoTitulo, fonte } from '../theme/opcaoC';
import { IconFaceId, IconLock } from './icons';
import { MarcaPequena } from './MarcaPequena';
import { BotaoPrincipal } from './PecasOpcaoC';

interface Props {
  /** true enquanto o Face ID (ou o código) está na tela. */
  pedindo: boolean;
  onDesbloquear: () => void;
  /** Saída de emergência: cancela a sessão deste aparelho e volta ao login com usuário e senha. */
  onUsarSenha: () => void;
}

/**
 * Abertura com Face ID: o Face ID abre sozinho; se a pessoa cancelar, toca em "Entrar com Face ID" de novo
 * ou entra com usuário e senha. Cobre o app inteiro; o que estava aberto continua montado por baixo.
 */
export function TelaDesbloqueio({ pedindo, onDesbloquear, onUsarSenha }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.tela} accessibilityViewIsModal>
      <View style={[styles.coluna, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
        <MarcaPequena />
        <View style={styles.blocoTitulo}>
          <Text style={styles.titulo} accessibilityRole="header" accessibilityLabel="Bom te ver de novo.">Bom te ver</Text>
          <View style={styles.realce} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Text style={styles.titulo}>de novo.</Text>
          </View>
          <Text style={styles.subtitulo}>Use o Face ID ou o código do iPhone para entrar.</Text>
        </View>

        <View style={styles.rodape}>
          <BotaoPrincipal
            rotulo="Entrar com Face ID"
            icone={(c) => <IconFaceId size={22} color={c} strokeWidth={2} />}
            onPress={onDesbloquear}
            carregando={pedindo}
            rotuloCarregando="Aguardando o Face ID…"
          />
          <BotaoPrincipal rotulo="Entrar com usuário e senha" onPress={onUsarSenha} secundario desabilitado={pedindo} dica="Encerra a sessão neste aparelho e volta para a tela de entrar" />
          <View style={styles.protegido}>
            <IconLock size={14} color={cor.textoSecundario} strokeWidth={2.2} />
            <Text style={styles.textoProtegido}>Conexão protegida</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: cor.fundo },
  coluna: { flex: 1, width: '100%', maxWidth: 440, alignSelf: 'center', paddingHorizontal: 24 },
  blocoTitulo: { marginTop: 36, alignItems: 'flex-start' },
  titulo: { fontFamily: fonte.tituloForte, fontSize: 46, lineHeight: 50, letterSpacing: espacamentoTitulo(46), color: cor.musgo },
  realce: { backgroundColor: cor.entrouFundo, borderRadius: canto.valorDestaque, paddingHorizontal: 8, marginLeft: -8 },
  subtitulo: { fontFamily: fonte.texto, fontSize: 17, color: cor.textoSecundario, marginTop: 12 },
  rodape: { marginTop: 'auto', gap: 12 },
  protegido: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingTop: 4 },
  textoProtegido: { fontFamily: fonte.textoMedio, fontSize: 13, color: cor.textoSecundario },
});
