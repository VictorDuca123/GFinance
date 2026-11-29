import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { colors, fonts, heroGradient, radius } from '../constants/theme';
import { Button } from './Button';
import { ErrorBanner } from './ErrorBanner';
import { IconCheck, IconClock, IconWarning } from './icons';
import { UndoNotice } from './UndoNotice';

/**
 * Etapas depois de "Salvar" + identificação (regra do Desfazer no PRODUCT.md):
 * aguardando → (fim do tempo ou Concluir) → enviando → ok | erro. Desfazer volta ao formulário sem enviar.
 */
export type FaseEnvio = 'aguardando' | 'enviando' | 'ok' | 'erro';

interface Props {
  fase: FaseEnvio;
  /** Título depois que o servidor confirmou, ex.: "Registro de entrada concluído com sucesso". */
  tituloOk: string;
  /** Título enquanto espera o Desfazer, ex.: "Confira a entrada". Nunca diz que já foi salvo (RF14). */
  tituloAguardando: string;
  /** Linha principal, ex.: "R$ 800,00 de Ana Teste". */
  resumo: string;
  /** Linha menor, ex.: "Feito por Responsável 2 · 26/11/2026". */
  detalhe?: string;
  /** Conteúdo extra só no sucesso (ex.: caixa "Saldo restante"). */
  extraOk?: ReactNode;
  erro?: string | null;
  segundos?: number;
  onDesfazer: () => void;
  onConfirmar: () => void;
  /** Sucesso: fecha e sai da tela. */
  onConcluir: () => void;
  /** Erro: volta ao formulário com tudo preenchido. */
  onVoltar: () => void;
}

/** Janela sobre o formulário (canvas, telas 4 e 6): círculo em degradê, resumo, Desfazer e Concluir. */
export function SaveConfirmation(p: Props) {
  const { height } = useWindowDimensions();
  const titulo = p.fase === 'ok' ? p.tituloOk
    : p.fase === 'enviando' ? 'Salvando…'
    : p.fase === 'erro' ? 'Não foi salvo'
    : p.tituloAguardando;

  return (
    <View style={styles.fundo} accessibilityViewIsModal>
      <View style={[styles.cartao, { maxHeight: height - 48 }]}>
        <ScrollView contentContainerStyle={styles.corpo} bounces={false}>
          <View style={styles.circulo}>
            {p.fase === 'erro' ? (
              <View style={[StyleSheet.absoluteFill, styles.circuloErro]} />
            ) : (
              <LinearGradient {...heroGradient} style={StyleSheet.absoluteFill} />
            )}
            {p.fase === 'ok' && <IconCheck size={52} color={colors.onDark} strokeWidth={3} />}
            {p.fase === 'aguardando' && <IconClock size={48} color={colors.onDark} strokeWidth={2.4} />}
            {p.fase === 'enviando' && <ActivityIndicator size="large" color={colors.onDark} />}
            {p.fase === 'erro' && <IconWarning size={48} color={colors.error} strokeWidth={2.4} />}
          </View>

          <Text style={styles.titulo} accessibilityRole="header" accessibilityLiveRegion="polite">{titulo}</Text>
          <Text style={styles.resumo}>{p.resumo}</Text>
          {!!p.detalhe && <Text style={styles.detalhe}>{p.detalhe}</Text>}

          {p.fase === 'ok' && p.extraOk}

          {p.fase === 'aguardando' && (
            <View style={styles.acoes}>
              <UndoNotice
                segundos={p.segundos}
                onDesfazer={p.onDesfazer}
                onConfirmar={p.onConfirmar}
                legenda={`Será salvo quando o tempo acabar. Você pode desfazer por ${p.segundos ?? 8} segundos.`}
              />
            </View>
          )}

          {p.fase === 'ok' && (
            <View style={styles.acoes}>
              <Button label="Concluir" onPress={p.onConcluir} elevated />
            </View>
          )}

          {p.fase === 'erro' && (
            <View style={styles.acoes}>
              {!!p.erro && <ErrorBanner message={p.erro} />}
              <Button label="Voltar ao formulário" onPress={p.onVoltar} hint="O que você preencheu continua lá." />
            </View>
          )}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fundo: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.scrimMoss,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  cartao: {
    width: '100%',
    maxWidth: 600,
    backgroundColor: colors.surface,
    borderRadius: radius.sheet,
    overflow: 'hidden',
    shadowColor: '#000000', shadowOpacity: 0.35, shadowRadius: 60, shadowOffset: { width: 0, height: 24 }, elevation: 16,
  },
  corpo: { alignItems: 'center', gap: 10, paddingHorizontal: 40, paddingTop: 40, paddingBottom: 28 },
  circulo: {
    width: 104, height: 104, borderRadius: 52, overflow: 'hidden', marginBottom: 8,
    alignItems: 'center', justifyContent: 'center',
  },
  circuloErro: { backgroundColor: colors.redTint },
  titulo: { fontFamily: fonts.heavy, fontSize: 28, lineHeight: 34, color: colors.ink, textAlign: 'center' },
  resumo: { fontFamily: fonts.bold, fontSize: 20, color: colors.ink, textAlign: 'center', fontVariant: ['tabular-nums'] },
  detalhe: { fontFamily: fonts.semibold, fontSize: 17, color: colors.muted, textAlign: 'center' },
  acoes: { alignSelf: 'stretch', gap: 12, marginTop: 14 },
});
