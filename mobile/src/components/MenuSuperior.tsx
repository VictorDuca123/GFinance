import { Href, useRouter } from 'expo-router';
import { ReactNode, useState } from 'react';
import { Alert, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEstiloEscala, usePressMotion } from '../hooks/usePressMotion';
import { canto, cor, fonte, movimento, sombra, tamanho } from '../theme/opcaoC';
import { IconFaceId, IconHistory, IconLogout, IconMenu, IconProps } from './icons';
import { useSessao } from './SessaoProvider';

/*
 * Menu de três tracinhos (canto de cima do Início): Histórico, Face ID e Sair.
 * Abre um cartão logo abaixo do botão; tocar fora ou no "voltar" do sistema fecha.
 * "Sair" continua pedindo confirmação antes de encerrar a sessão.
 */
export function MenuSuperior() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { usuario, sair, faceId } = useSessao();
  const [aberto, setAberto] = useState(false);
  const { onPressIn, onPressOut, progresso } = usePressMotion();
  const escala = useEstiloEscala(progresso, movimento.escalaToque);

  const abrirHistorico = () => {
    setAberto(false);
    router.push('/historico' as Href);
  };

  const confirmarSaida = () => {
    setAberto(false);
    if (Platform.OS === 'web') {
      if (window.confirm('Sair do GFinance?')) sair();
      return;
    }
    Alert.alert('Sair do GFinance?', 'A sessão neste aparelho será encerrada.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: () => { sair(); } },
    ]);
  };

  return (
    <>
      <Pressable
        onPress={() => setAberto(true)}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        accessibilityRole="button"
        accessibilityLabel="Menu"
        accessibilityHint="Abre Histórico, Face ID e Sair"
        accessibilityState={{ expanded: aberto }}
        hitSlop={4}
      >
        <Animated.View style={[styles.botao, escala]}>
          <IconMenu size={22} color={cor.musgo} strokeWidth={2.2} />
        </Animated.View>
      </Pressable>

      <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)} statusBarTranslucent>
        <Pressable style={styles.veu} onPress={() => setAberto(false)} accessibilityLabel="Fechar menu" accessibilityRole="button" />
        <View style={[styles.cartao, { top: insets.top + 12 + tamanho.toqueMinimo + 8 }]} accessibilityViewIsModal>
          {!!usuario && <Text style={styles.conectado} numberOfLines={1}>Conectado como {usuario}</Text>}
          <ItemMenu rotulo="Histórico" dica="Quem alterou o quê e quando" Icone={IconHistory} onPress={abrirHistorico} />
          {faceId.disponivel && (
            <ItemMenu
              rotulo={faceId.ativo ? 'Desativar Face ID' : 'Ativar Face ID'}
              dica={faceId.ativo ? 'O app deixa de pedir o Face ID ao abrir' : 'O app passa a pedir o Face ID ao abrir'}
              Icone={IconFaceId}
              onPress={() => { setAberto(false); faceId.alternar(); }}
            />
          )}
          <View style={styles.divisoria} />
          <ItemMenu rotulo="Sair" dica="Encerra a sessão neste aparelho" Icone={IconLogout} perigo onPress={confirmarSaida} />
        </View>
      </Modal>
    </>
  );
}

function ItemMenu({ rotulo, dica, Icone, perigo, onPress }: {
  rotulo: string; dica: string; Icone: (p: IconProps) => ReactNode; perigo?: boolean; onPress: () => void;
}) {
  const corTexto = perigo ? cor.negativo : cor.musgo;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="menuitem"
      accessibilityLabel={rotulo}
      accessibilityHint={dica}
      style={({ pressed }) => [styles.item, pressed && styles.itemPressionado]}
    >
      <View style={[styles.iconeItem, { backgroundColor: perigo ? cor.saiuFundo : cor.entrouFundo }]}>
        <Icone size={20} color={corTexto} strokeWidth={2.1} />
      </View>
      <Text style={[styles.textoItem, { color: corTexto }]}>{rotulo}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  botao: {
    width: tamanho.toqueMinimo, height: tamanho.toqueMinimo, borderRadius: tamanho.toqueMinimo / 2,
    backgroundColor: cor.superficie, alignItems: 'center', justifyContent: 'center',
  },
  veu: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(19,38,26,0.18)' },
  cartao: {
    position: 'absolute', right: 20, width: 260,
    backgroundColor: cor.superficie, borderRadius: canto.cartao, padding: 8,
    ...sombra.botao, shadowOpacity: 0.16,
  },
  conectado: {
    fontFamily: fonte.textoMedio, fontSize: 15, color: cor.textoSecundario,
    paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6,
  },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 8, borderRadius: 16 },
  itemPressionado: { backgroundColor: cor.tecla },
  iconeItem: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  textoItem: { fontFamily: fonte.textoSemi, fontSize: 16 },
  divisoria: { height: 1, backgroundColor: cor.divisoria, marginHorizontal: 8 },
});
