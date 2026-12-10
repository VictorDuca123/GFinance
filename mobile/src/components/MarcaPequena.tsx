import { StyleSheet, Text, View } from 'react-native';
import { APP_NAME } from '../constants/config';
import { cor, espacamentoTitulo, fonte } from '../theme/opcaoC';

/** Marca do novo visual: quadrado musgo com o "G" e o nome ao lado. */
export function MarcaPequena() {
  return (
    <View style={styles.linha} accessible accessibilityRole="header" accessibilityLabel={APP_NAME}>
      <View style={styles.quadro}>
        <Text style={styles.letra}>G</Text>
      </View>
      <Text style={styles.nome}>{APP_NAME}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  quadro: { width: 36, height: 36, borderRadius: 11, backgroundColor: cor.musgo, alignItems: 'center', justifyContent: 'center' },
  letra: { fontFamily: fonte.tituloForte, fontSize: 20, color: cor.sobreEscuro, marginTop: -2 },
  nome: { fontFamily: fonte.tituloForte, fontSize: 20, letterSpacing: espacamentoTitulo(20), color: cor.musgo },
});
