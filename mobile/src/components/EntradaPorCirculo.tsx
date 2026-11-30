import { useNavigation } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { ReactNode, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { FundoMusgo } from './FundoMusgo';

/*
 * Fim da transição em círculo da tela inicial. O Android não deixa escolher a duração do fade entre telas,
 * então estas telas abrem sem animação do sistema (animation: 'none' em app/_layout.tsx) e o fade é daqui:
 *  - por baixo fica um <FundoMusgo />, igual ao círculo que cobriu a tela: a cor não salta;
 *  - por cima, a tela aparece com fade de 200 ms (150 ms com "Remover animações");
 *  - ao voltar, a tela some com o mesmo fade e só então sai, revelando o círculo, que encolhe até o card.
 * Aberta por outro caminho (ou ao abrir o app), a tela aparece direto, sem fade.
 */

let chegada: { reduzido: boolean } | null = null;

/** A tela inicial chama logo antes de abrir a tela do módulo. */
export function marcarChegadaPorCirculo(reduzido: boolean): void {
  chegada = { reduzido };
}

/** A tela que abre consome a marca (vale uma vez só). */
function consumirChegada(): { reduzido: boolean } | null {
  const c = chegada;
  chegada = null;
  return c;
}

export function EntradaPorCirculo({ children }: { children: ReactNode }) {
  const [veio] = useState(consumirChegada);
  const navigation = useNavigation();
  const duracao = veio?.reduzido ? 150 : 200;
  const opacidade = useSharedValue(veio ? 0 : 1);
  const [saida, setSaida] = useState<Parameters<typeof navigation.dispatch>[0] | null>(null);

  useEffect(() => {
    if (!veio) return;
    opacidade.set(withTiming(1, { duration: duracao, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never }));
  }, [veio, duracao, opacidade]);

  // Ao voltar: segura a saída, faz o fade e depois deixa sair.
  usePreventRemove(!!veio && !saida, ({ data }) => {
    opacidade.set(withTiming(0, { duration: duracao, easing: Easing.in(Easing.quad), reduceMotion: ReduceMotion.Never }));
    setTimeout(() => setSaida(data.action), duracao);
  });
  useEffect(() => {
    if (saida) navigation.dispatch(saida);
  }, [saida, navigation]);

  const estilo = useAnimatedStyle(() => ({ opacity: opacidade.get() }));
  if (!veio) return <>{children}</>;
  return (
    <View style={styles.tela}>
      <FundoMusgo />
      <Animated.View style={[styles.tela, estilo]}>{children}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ tela: { flex: 1 } });
