import { Pressable, StyleSheet } from 'react-native';
import { cor } from '../theme/opcaoC';
import { IconTrash } from './icons';

/** Lixeira no fim da linha de uma entrada ou saída. Só abre a tela de confirmação: nada é apagado neste toque. */
export function BotaoApagar({ rotulo, onPress }: { rotulo: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityHint="Abre a confirmação antes de apagar"
      style={({ pressed }) => [styles.botao, pressed && styles.pressionado]}
    >
      <IconTrash size={20} color={cor.textoSecundario} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  botao: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  pressionado: { backgroundColor: cor.saiuFundo },
});
