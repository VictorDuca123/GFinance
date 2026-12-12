import { ReactElement } from 'react';
import { RefreshControl, StyleProp, ViewStyle } from 'react-native';
import Animated, { EntryOrExitLayoutType, FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { curvaSuave } from '../theme/motion';
import { cor } from '../theme/opcaoC';

/*
 * Lista de cartões que muda com calma ao buscar ou filtrar: quem sai apaga no lugar, quem fica desliza até a
 * posição nova e quem entra aparece aos poucos. Sem mola (a mola quicava a cada letra digitada).
 * Com "Reduzir movimento", a lista troca direto.
 */

const DESLIZE = LinearTransition.duration(380).easing(curvaSuave);
const ENTRA = FadeIn.duration(300).delay(100).easing(curvaSuave);
const SAI = FadeOut.duration(200).easing(curvaSuave);

interface Props<T> {
  itens: T[];
  renderizar: (item: T) => ReactElement;
  cabecalho: ReactElement;
  /** Esqueleto, erro ou lista vazia. Quando existe, ocupa o lugar dos itens. */
  vazio: ReactElement | null;
  /** Só a atualização pedida pela pessoa (puxar a tela). */
  atualizando: boolean;
  onAtualizar: () => void;
  estiloConteudo: StyleProp<ViewStyle>;
  /** Altura da área segura de cima, para o indicador não ficar atrás do relógio. */
  recuoIndicador: number;
  /** Animação de entrada diferente da padrão (ex.: a cascata da primeira vez). */
  entrada?: (indice: number) => EntryOrExitLayoutType;
}

export function ListaSuave<T extends { id: number }>(p: Props<T>) {
  const reduzir = useReduceMotion();
  return (
    <Animated.FlatList
      data={p.vazio ? [] : p.itens}
      keyExtractor={(x: T) => String(x.id)}
      itemLayoutAnimation={reduzir ? undefined : DESLIZE}
      ListHeaderComponent={p.cabecalho}
      ListEmptyComponent={p.vazio ?? undefined}
      contentContainerStyle={p.estiloConteudo}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      refreshControl={(
        <RefreshControl
          refreshing={p.atualizando}
          onRefresh={p.onAtualizar}
          progressViewOffset={p.recuoIndicador}
          tintColor={cor.musgo}
          colors={[cor.musgo]}
        />
      )}
      renderItem={({ item, index }) => (
        <Animated.View
          entering={reduzir ? undefined : p.entrada ? p.entrada(index) : ENTRA}
          exiting={reduzir ? undefined : SAI}
        >
          {p.renderizar(item)}
        </Animated.View>
      )}
    />
  );
}
