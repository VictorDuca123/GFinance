import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../constants/theme';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { Button } from './Button';
import { IconUndo } from './icons';

interface Props {
  /** Tempo para desfazer, em segundos (padrão 8). */
  segundos?: number;
  /** Tocou em "Desfazer": nada deve ser enviado. */
  onDesfazer: () => void;
  /** Tocou em "Concluir" ou o tempo acabou: hora de enviar. Chamado uma única vez. */
  onConfirmar: () => void;
  /** Texto abaixo da barra. Padrão: "Você pode desfazer por N segundos." */
  legenda?: string;
}

/**
 * Aviso com "Desfazer (Ns)", "Concluir", barra de tempo e legenda (canvas, tela 6).
 * Regra do app: a gravação só é enviada quando este aviso confirma (fim do tempo ou Concluir);
 * por isso a tela que o usa não deve dizer "registrado" antes da resposta do servidor (RF14).
 */
export function UndoNotice({ segundos = 8, onDesfazer, onConfirmar, legenda }: Props) {
  const reduzir = useReduceMotion();
  const [restante, setRestante] = useState(segundos);
  const progresso = useRef(new Animated.Value(1)).current;
  const encerrado = useRef(false);

  // Garante que desfazer/confirmar aconteça uma vez só, mesmo com toques repetidos.
  const encerrar = (acao: () => void) => {
    if (encerrado.current) return;
    encerrado.current = true;
    acao();
  };

  useEffect(() => {
    // Roda uma vez por aviso: o tempo não recomeça se a tela renderizar de novo.
    const relogio = setInterval(() => setRestante((r) => Math.max(r - 1, 0)), 1000);
    return () => clearInterval(relogio);
  }, []);

  // Tempo esgotado: envia (uma vez só).
  useEffect(() => {
    if (restante === 0) encerrar(onConfirmar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restante]);

  useEffect(() => {
    if (reduzir) {
      progresso.setValue(restante / segundos); // sem animação: a barra anda de segundo em segundo
      return;
    }
    if (restante === segundos) {
      Animated.timing(progresso, {
        toValue: 0, duration: segundos * 1000, easing: Easing.linear, useNativeDriver: false,
      }).start();
    }
  }, [reduzir, restante, segundos, progresso]);

  const largura = progresso.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <View style={styles.bloco}>
      <View style={styles.botoes}>
        <View style={styles.botao}>
          <Button
            label={`Desfazer (${restante}s)`}
            variant="outline"
            icon={(cor) => <IconUndo size={22} color={cor} strokeWidth={2.4} />}
            onPress={() => encerrar(onDesfazer)}
            hint="Cancela antes de enviar. Nada será salvo."
          />
        </View>
        <View style={styles.botao}>
          <Button label="Concluir" onPress={() => encerrar(onConfirmar)} hint="Salva agora, sem esperar o tempo acabar." />
        </View>
      </View>
      <View style={styles.trilho} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Animated.View style={[styles.barra, { width: largura }]} />
      </View>
      <Text style={styles.legenda} accessibilityLiveRegion="polite">
        {legenda ?? `Você pode desfazer por ${segundos} segundos.`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bloco: { alignSelf: 'stretch', gap: 12 },
  botoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  botao: { flexGrow: 1, flexBasis: 200 },
  trilho: { height: 6, borderRadius: 3, backgroundColor: colors.tint, overflow: 'hidden' },
  barra: { height: '100%', borderRadius: 3, backgroundColor: colors.action },
  legenda: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted, textAlign: 'center' },
});
