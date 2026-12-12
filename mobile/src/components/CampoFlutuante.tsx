import { ComponentRef, ReactNode, Ref, useEffect, useState } from 'react';
import { StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import Animated, { ReduceMotion, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { curva, duracao } from '../theme/motion';
import { canto, cor, fonte, tamanho } from '../theme/opcaoC';
import { IconProps } from './icons';

export type RefCampo = ComponentRef<typeof TextInput>;

interface Props extends Omit<TextInputProps, 'style' | 'placeholder'> {
  rotulo: string;
  Icone?: (p: IconProps) => ReactNode;
  erro?: boolean;
  direita?: ReactNode;
  refEntrada?: Ref<RefCampo>;
  /** Estilo do campo em formulário (rótulo por cima, fora do campo): usa `placeholder` em vez do rótulo flutuante. */
  dica?: string;
}

/**
 * Campo branco de 60 com rótulo dentro: o rótulo sobe e diminui quando a pessoa digita ou toca.
 * Em foco ganha contorno escuro; com erro, contorno vermelho e fundo rosado.
 */
export function CampoFlutuante({ rotulo, Icone, erro, direita, refEntrada, dica, onFocus, onBlur, value, editable = true, ...input }: Props) {
  const reduzir = useReduceMotion();
  const [foco, setFoco] = useState(false);
  const sobe = useSharedValue(value ? 1 : 0);
  const cheio = !!value || foco;

  useEffect(() => {
    sobe.set(withTiming(cheio ? 1 : 0, { duration: reduzir ? 0 : duracao.curta, easing: curva, reduceMotion: ReduceMotion.Never }));
  }, [cheio, reduzir, sobe]);

  const estiloRotulo = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(sobe.get(), [0, 1], [0, -11]) },
      { scale: interpolate(sobe.get(), [0, 1], [1, 0.76]) },
    ],
  }));

  const corIcone = erro ? cor.negativo : foco ? cor.musgo : cor.textoSecundario;
  const corRotulo = erro ? cor.negativo : cor.textoSecundario;

  return (
    <View style={[styles.campo, foco && styles.campoFoco, erro && styles.campoErro, !editable && styles.campoTravado]}>
      {!!Icone && <Icone size={20} color={corIcone} strokeWidth={2} />}
      <View style={styles.meio}>
        {!dica && (
          <Animated.Text style={[styles.rotulo, { color: corRotulo }, estiloRotulo]} numberOfLines={1} pointerEvents="none">
            {rotulo}
          </Animated.Text>
        )}
        <TextInput
          ref={refEntrada}
          {...input}
          value={value}
          editable={editable}
          placeholder={dica}
          placeholderTextColor={cor.textoSecundario}
          accessibilityLabel={rotulo}
          onFocus={(e) => { setFoco(true); onFocus?.(e); }}
          onBlur={(e) => { setFoco(false); onBlur?.(e); }}
          style={[styles.entrada, !dica && styles.entradaComRotulo]}
        />
      </View>
      {direita}
    </View>
  );
}

const styles = StyleSheet.create({
  campo: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    minHeight: tamanho.campo, borderRadius: canto.campo, borderWidth: 2, borderColor: 'transparent',
    backgroundColor: cor.superficie, paddingLeft: 18, paddingRight: 10,
  },
  campoFoco: { borderColor: cor.musgo },
  campoErro: { borderColor: cor.negativo, backgroundColor: '#FCEDEA' },
  campoTravado: { opacity: 0.6 },
  meio: { flex: 1, justifyContent: 'center', minHeight: tamanho.campo - 4 },
  rotulo: {
    position: 'absolute', left: 0, right: 0, fontFamily: fonte.textoMedio, fontSize: 17, transformOrigin: 'left',
  },
  entrada: { minHeight: 44, outlineStyle: 'solid', outlineWidth: 0, fontFamily: fonte.textoMedio, fontSize: 17, color: cor.musgo, paddingVertical: 0 },
  entradaComRotulo: { paddingTop: 16 },
});
