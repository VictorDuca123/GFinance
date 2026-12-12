import { Stack } from 'expo-router';
import { ReactNode } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBarraDeStatusEscura } from '../hooks/useBarraDeStatusEscura';
import { cor, espacamentoTitulo, fonte } from '../theme/opcaoC';
import { BotaoVoltar } from './PecasOpcaoC';

interface Props {
  titulo: string;
  /** Linha menor abaixo do título (ex.: observação do cliente). */
  subtitulo?: string;
  /** Botão à direita do título (ex.: "Registrar entrada"). */
  acao?: ReactNode;
  children: ReactNode;
}

/**
 * Moldura das telas internas (novo visual, Opção C): fundo claro, voltar redondo, título grande em Bricolage.
 * O nome ficou do visual antigo (fundo musgo) para não mexer em todas as telas que a usam.
 * O conteúdo decide como rolar (lista ou ScrollView).
 */
export function TelaMusgo({ titulo, subtitulo, acao, children }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  useBarraDeStatusEscura();
  const margem = width >= 900 ? 48 : width >= 600 ? 32 : 20;
  return (
    <View style={styles.tela}>
      <Stack.Screen options={{ headerShown: false, title: titulo }} />
      <View style={[styles.conteudo, { paddingHorizontal: margem, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.topo}>
          <BotaoVoltar />
          <View style={styles.titulos}>
            <Text style={styles.titulo} accessibilityRole="header" numberOfLines={2}>{titulo}</Text>
            {!!subtitulo && <Text style={styles.subtitulo} numberOfLines={2}>{subtitulo}</Text>}
          </View>
        </View>
        {/* Ações da tela (ex.: Registrar entrada, Editar): numa linha própria, que quebra se faltar espaço. */}
        {!!acao && <View style={styles.acoes}>{acao}</View>}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cor.fundo },
  conteudo: { flex: 1, width: '100%', maxWidth: 1280, alignSelf: 'center', gap: 16 },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 44 },
  titulos: { flex: 1, gap: 2 },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  titulo: { fontFamily: fonte.tituloForte, fontSize: 36, lineHeight: 42, letterSpacing: espacamentoTitulo(36), color: cor.musgo },
  subtitulo: { fontFamily: fonte.textoMedio, fontSize: 16, color: cor.textoSecundario },
});
