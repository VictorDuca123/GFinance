import { Stack } from 'expo-router';
import { ReactNode } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, gutter } from '../constants/theme';
import { BackButton } from './BackButton';
import { GradientBackground } from './GradientBackground';

interface Props {
  titulo: string;
  /** Linha menor abaixo do título (ex.: observação do cliente). */
  subtitulo?: string;
  /** Botão à direita do título (ex.: "Registrar entrada"). */
  acao?: ReactNode;
  children: ReactNode;
}

/**
 * Moldura das telas internas do canvas: fundo musgo, voltar, título branco e margens de 90 / 48 / 24 dp.
 * O conteúdo decide como rolar (lista ou ScrollView).
 */
export function TelaMusgo({ titulo, subtitulo, acao, children }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const margem = width >= 900 ? gutter.wide : width >= 600 ? gutter.medium : gutter.narrow;
  return (
    <View style={styles.tela}>
      <Stack.Screen options={{ headerShown: false, title: titulo }} />
      <GradientBackground />
      <View style={[styles.conteudo, { paddingHorizontal: margem, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.topo}>
          <View style={styles.linhaTitulo}>
            <BackButton />
            <View style={styles.titulos}>
              <Text style={styles.titulo} accessibilityRole="header" numberOfLines={2}>{titulo}</Text>
              {!!subtitulo && <Text style={styles.subtitulo} numberOfLines={2}>{subtitulo}</Text>}
            </View>
          </View>
          {acao}
        </View>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.forest },
  conteudo: { flex: 1, width: '100%', maxWidth: 1280, alignSelf: 'center', gap: 18 },
  topo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  linhaTitulo: { flexDirection: 'row', alignItems: 'center', gap: 16, flexShrink: 1 },
  titulos: { flexShrink: 1, gap: 2 },
  titulo: { fontFamily: fonts.heavy, fontSize: 32, color: colors.onDark },
  subtitulo: { fontFamily: fonts.semibold, fontSize: 17, color: colors.onDarkMuted },
});
