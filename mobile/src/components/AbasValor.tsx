import { useEffect, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { mola } from '../theme/motion';
import { canto, cor, fonte } from '../theme/opcaoC';
import { vibrar } from '../utils/vibrar';

/*
 * Abas em pílula com o fundo da aba ativa deslizando de uma para a outra (mola leve).
 * Cada aba pode mostrar embaixo um detalhe curto (ex.: o valor já digitado nela).
 * Com "Remover animações", o fundo troca de lugar sem deslizar.
 */

export interface OpcaoAba<T extends string> {
  chave: T;
  rotulo: string;
  /** Linha pequena abaixo do rótulo (ex.: "R$ 50"). */
  detalhe?: string | null;
  rotuloAcessivel?: string;
}

const FOLGA = 4;

export function AbasValor<T extends string>({ opcoes, valor, onMudar, rotuloAcessivel }: {
  opcoes: OpcaoAba<T>[];
  valor: T;
  onMudar: (v: T) => void;
  rotuloAcessivel: string;
}) {
  const reduzir = useReduceMotion();
  const [largura, setLargura] = useState(0);
  const indice = Math.max(0, opcoes.findIndex((o) => o.chave === valor));
  const larguraAba = largura > 0 ? (largura - FOLGA * 2) / opcoes.length : 0;
  const x = useSharedValue(0);

  // Posição alvo do fundo: acompanha a aba ativa (e a largura, se a tela girar).
  const alvo = indice * larguraAba;
  useEffect(() => {
    if (larguraAba > 0) x.set(reduzir ? alvo : withSpring(alvo, { ...mola, damping: 20, reduceMotion: ReduceMotion.Never }));
  }, [alvo, larguraAba, reduzir, x]);

  const estiloFundo = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  const medir = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w !== largura) {
      setLargura(w);
      x.set(indice * ((w - FOLGA * 2) / opcoes.length));
    }
  };

  return (
    <View style={styles.trilho} onLayout={medir} accessibilityRole="tablist" accessibilityLabel={rotuloAcessivel}>
      {larguraAba > 0 && <Animated.View style={[styles.fundo, { width: larguraAba }, estiloFundo]} pointerEvents="none" />}
      {opcoes.map((o) => {
        const ativa = o.chave === valor;
        return (
          <Pressable
            key={o.chave}
            style={styles.aba}
            onPress={() => { if (!ativa) { vibrar.selecao(); onMudar(o.chave); } }}
            accessibilityRole="tab"
            accessibilityState={{ selected: ativa }}
            accessibilityLabel={o.rotuloAcessivel ?? o.rotulo}
          >
            <Text style={[styles.rotulo, ativa && styles.rotuloAtivo]} numberOfLines={1}>{o.rotulo}</Text>
            {!!o.detalhe && (
              <Text style={[styles.detalhe, ativa && styles.detalheAtivo]} numberOfLines={1}>{o.detalhe}</Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  trilho: {
    alignSelf: 'stretch', flexDirection: 'row', padding: FOLGA, borderRadius: canto.pilula,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  fundo: {
    position: 'absolute', top: FOLGA, bottom: FOLGA, left: FOLGA, borderRadius: canto.pilula, backgroundColor: cor.musgo,
    shadowColor: cor.musgo, shadowOpacity: 0.22, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3,
  },
  aba: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 6 },
  rotulo: { fontFamily: fonte.textoSemi, fontSize: 15, color: cor.musgo },
  rotuloAtivo: { color: cor.sobreEscuro },
  detalhe: { fontFamily: fonte.textoMedio, fontSize: 13, color: cor.textoSecundario, fontVariant: ['tabular-nums'] },
  detalheAtivo: { color: 'rgba(255,255,255,0.78)' },
});
