import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useVoltar } from '../../../src/components/BackButton';
import { Button } from '../../../src/components/Button';
import { ErrorBanner } from '../../../src/components/ErrorBanner';
import { FormField } from '../../../src/components/FormField';
import { TelaMusgo } from '../../../src/components/TelaMusgo';
import { colors, radius, shadow } from '../../../src/constants/theme';
import { useResponsavelDaOperacao } from '../../../src/hooks/useResponsavelDaOperacao';
import { pedidosApi } from '../../../src/services/api';
import { errosDeCampo } from '../../../src/services/http';

const MAXIMO = 1000;

/** Adicionar pedido: o que o cliente pediu, numa caixa de texto. Pergunta quem está anotando só ao salvar. */
export default function NovoPedidoScreen() {
  const voltar = useVoltar();
  const { id } = useLocalSearchParams<{ id: string }>();
  const clienteId = Number(id);
  const { consumir } = useResponsavelDaOperacao('Adicionar pedido');

  const [texto, setTexto] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erroCampo, setErroCampo] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const vazio = !texto.trim();

  async function salvar() {
    if (vazio || salvando) return;
    setErro(null);
    setSalvando(true);
    try {
      const responsavelId = await consumir();
      if (responsavelId === null) return; // cancelou: o texto continua na caixa
      await pedidosApi.criar(clienteId, texto, responsavelId);
      AccessibilityInfo.announceForAccessibility('Pedido adicionado');
      voltar();
    } catch (e) {
      const campo = errosDeCampo(e).description;
      if (campo) setErroCampo(campo);
      else setErro(e instanceof Error ? e.message : 'Não foi possível salvar o pedido. Confira a lista antes de tentar de novo.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <TelaMusgo titulo="Adicionar pedido">
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView contentContainerStyle={styles.rolagem} keyboardShouldPersistTaps="handled">
          <View style={styles.cartao}>
            <FormField
              label="O que o cliente pediu"
              value={texto}
              onChangeText={(t) => { setTexto(t); setErroCampo(null); }}
              placeholder="Ex.: 2 bolos de chocolate para sábado"
              maxLength={MAXIMO}
              multiline
              minHeight={160}
              autoFocus
              error={erroCampo}
            />
            {!!erro && <ErrorBanner message={erro} />}
            <View style={styles.botoes}>
              <Button
                label="Salvar pedido"
                onPress={salvar}
                loading={salvando}
                disabled={vazio}
                hint={vazio ? 'Escreva o que o cliente pediu para salvar' : 'Pergunta quem está anotando e depois salva'}
                elevated
              />
              <Button label="Cancelar" variant="ghost" onPress={voltar} />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </TelaMusgo>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  rolagem: { flexGrow: 1 },
  cartao: {
    width: '100%', maxWidth: 720, gap: 20, padding: 24,
    backgroundColor: colors.surface, borderRadius: radius.sheet, borderWidth: 1, borderColor: colors.borderSoft,
    ...shadow.card,
  },
  botoes: { gap: 12 },
});
