import { StyleSheet, Text, TextInput, View } from 'react-native';
import { canto, cor, fonte, tamanho } from '../theme/opcaoC';

/** Observação (opcional) no novo visual: campo branco de cantos arredondados, até 255 caracteres. */
export function CampoObservacao({ valor, onChange, erro, placeholder, focar }: {
  valor: string; onChange: (t: string) => void; erro?: string | null; placeholder: string; focar?: boolean;
}) {
  return (
    <View style={styles.bloco}>
      <TextInput
        value={valor}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={cor.textoSecundario}
        accessibilityLabel="Observação (opcional)"
        accessibilityHint={erro ?? undefined}
        maxLength={255}
        multiline
        autoFocus={focar}
        style={[styles.campo, !!erro && styles.campoErro]}
      />
      {!!erro && <Text style={styles.erro} accessibilityRole="alert">{erro}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  bloco: { alignSelf: 'stretch', gap: 6 },
  campo: {
    minHeight: tamanho.busca, borderRadius: canto.cartao, backgroundColor: cor.superficie,
    paddingHorizontal: 18, paddingTop: 13, paddingBottom: 13,
    fontFamily: fonte.textoMedio, fontSize: 16, color: cor.musgo, textAlignVertical: 'top',
  },
  campoErro: { borderWidth: 2, borderColor: cor.negativo },
  erro: { fontFamily: fonte.textoSemi, fontSize: 15, color: cor.negativo, paddingHorizontal: 6 },
});
