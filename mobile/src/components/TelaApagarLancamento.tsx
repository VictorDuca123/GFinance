import { Stack } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useState } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBarraDeStatusEscura } from '../hooks/useBarraDeStatusEscura';
import { useResponsavelDaOperacao } from '../hooks/useResponsavelDaOperacao';
import { CAMPOS_EXCLUSAO, errosDoFormulario } from '../services/contrato';
import { errosDeCampo } from '../services/http';
import { canto, cor, espacamentoTitulo, fonte } from '../theme/opcaoC';
import { Responsavel } from '../types';
import { formatCurrency, formatDate } from '../utils/format';
import { useVoltar } from './BackButton';
import { EstadoErro, Esqueleto } from './EstadosLista';
import { FormField } from './FormField';
import { IconArrowIn, IconArrowOut } from './icons';
import { BotaoPrincipal, BotaoVoltar } from './PecasOpcaoC';
import { FaseEnvio, SaveConfirmation } from './SaveConfirmation';

/*
 * Apagar uma entrada ou uma saída. Só se chega aqui pela lixeira na tela do cliente ou do fornecedor.
 * Mostra o registro e o que muda, pede a senha de exclusão e pergunta quem está fazendo.
 */

export interface Lancamento { nome: string; valor: number; data: string; detalhe?: string }

interface Envio { fase: FaseEnvio; responsavel: Responsavel; erro?: string }

const TEXTOS = {
  entrada: {
    titulo: 'Apagar entrada', ok: 'Entrada apagada', Icone: IconArrowIn, fundo: cor.entrouFundo, tinta: cor.entrouTexto,
  },
  saida: {
    titulo: 'Apagar saída', ok: 'Saída apagada', Icone: IconArrowOut, fundo: cor.saiuFundo, tinta: cor.saiuTexto,
  },
} as const;

export function TelaApagarLancamento({ tipo, lancamento, efeito, carregando, erro, onTentarDeNovo, apagar }: {
  tipo: keyof typeof TEXTOS;
  /** undefined enquanto carrega ou quando não existe mais. */
  lancamento?: Lancamento;
  /** O que muda para o cliente ou fornecedor, ex.: "O que falta pagar passa de R$ 0 para R$ 50." */
  efeito?: string;
  carregando: boolean;
  erro?: string | null;
  onTentarDeNovo: () => void;
  apagar: (senha: string, responsavelId: number) => Promise<void>;
}) {
  const t = TEXTOS[tipo];
  const voltar = useVoltar();
  const insets = useSafeAreaInsets();
  useBarraDeStatusEscura();
  const { consumirResponsavel } = useResponsavelDaOperacao(t.titulo);
  const [senha, setSenha] = useState('');
  const [erroSenha, setErroSenha] = useState<string | null>(null);
  const [identificando, setIdentificando] = useState(false);
  const [envio, setEnvio] = useState<Envio | null>(null);

  async function confirmar() {
    if (!senha || !lancamento || identificando || envio) return;
    setIdentificando(true);
    const responsavel = await consumirResponsavel();
    setIdentificando(false);
    if (!responsavel) return; // cancelou: nada foi enviado
    setEnvio({ fase: 'enviando', responsavel });
    try {
      await apagar(senha, responsavel.id);
      setSenha('');
      setEnvio({ fase: 'ok', responsavel });
      AccessibilityInfo.announceForAccessibility(t.ok);
    } catch (e) {
      const porCampo = errosDoFormulario(errosDeCampo(e), CAMPOS_EXCLUSAO);
      if (porCampo.senha) {
        setErroSenha(porCampo.senha);
        setSenha('');
      }
      setEnvio({
        fase: 'erro', responsavel,
        erro: porCampo.senha ? `${porCampo.senha} Nada foi apagado.`
          : e instanceof Error ? e.message : 'Não foi possível apagar. Confira a lista antes de tentar de novo.',
      });
    }
  }

  // Enquanto envia, ninguém sai da tela sem saber se foi apagado.
  usePreventRemove(envio?.fase === 'enviando', () => undefined);

  return (
    <KeyboardAvoidingView style={styles.tela} behavior="padding">
      <Stack.Screen options={{ headerShown: false, title: t.titulo }} />
      <ScrollView
        contentContainerStyle={[styles.conteudo, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
        importantForAccessibility={envio ? 'no-hide-descendants' : 'auto'}
      >
        <View style={styles.topo}><BotaoVoltar /></View>
        <Text style={styles.titulo} accessibilityRole="header">{t.titulo}</Text>

        {!lancamento ? (
          carregando ? <Esqueleto linhas={2} altura={120} />
            : <EstadoErro mensagem={erro ?? 'Este registro não existe mais. Ele pode já ter sido apagado.'} onRetry={onTentarDeNovo} />
        ) : (
          <>
            <View
              style={[styles.registro, { backgroundColor: t.fundo }]}
              accessible
              accessibilityLabel={`${lancamento.nome}, ${formatCurrency(lancamento.valor)}, ${formatDate(lancamento.data)}${lancamento.detalhe ? `, ${lancamento.detalhe}` : ''}`}
            >
              <View style={styles.linhaNome}>
                <t.Icone size={18} color={t.tinta} strokeWidth={2.3} />
                <Text style={[styles.nome, { color: t.tinta }]} numberOfLines={2}>{lancamento.nome}</Text>
              </View>
              <Text style={[styles.valor, { color: t.tinta }]} numberOfLines={1} adjustsFontSizeToFit>{formatCurrency(lancamento.valor)}</Text>
              <Text style={[styles.detalhe, { color: t.tinta }]}>{formatDate(lancamento.data)}{lancamento.detalhe ? ` · ${lancamento.detalhe}` : ''}</Text>
            </View>

            <View style={styles.cartao}>
              <Text style={styles.aviso}>Não pode ser desfeito</Text>
              {!!efeito && <Text style={styles.texto}>{efeito}</Text>}
              <Text style={styles.texto}>O valor sai dos relatórios. No Histórico fica anotado quem apagou.</Text>
              <View style={styles.campo}>
                <FormField
                  label="Senha de exclusão"
                  value={senha}
                  onChangeText={(v) => { setSenha(v); setErroSenha(null); }}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="off"
                  textContentType="none"
                  maxLength={200}
                  error={erroSenha}
                  onSubmitEditing={confirmar}
                />
              </View>
            </View>

            <View style={styles.botoes}>
              <BotaoPrincipal
                rotulo={t.titulo} fundo={cor.negativo} onPress={confirmar} desabilitado={!senha} carregando={identificando}
                dica={senha ? 'Pergunta quem está fazendo e depois apaga' : 'Digite a senha de exclusão'}
              />
              <BotaoPrincipal rotulo="Cancelar" onPress={voltar} secundario />
              {!senha && <Text style={styles.motivo}>Para apagar, digite a senha de exclusão.</Text>}
            </View>
          </>
        )}
      </ScrollView>

      {envio && lancamento && (
        <SaveConfirmation
          fase={envio.fase}
          tituloOk={t.ok}
          tituloEnviando="Apagando…"
          tituloErro="Não foi possível apagar"
          textoVoltar="Voltar"
          dicaVoltar="Volta para a confirmação"
          fundo={t.fundo}
          resumo={`${formatCurrency(lancamento.valor)} · ${lancamento.nome}`}
          detalhe={envio.fase === 'ok' ? `por ${envio.responsavel.nome}` : undefined}
          erro={envio.erro}
          onConcluir={voltar}
          onVoltar={() => setEnvio(null)}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cor.fundo },
  conteudo: { flexGrow: 1, width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20, gap: 14 },
  topo: { flexDirection: 'row' },
  titulo: { fontFamily: fonte.tituloForte, fontSize: 36, lineHeight: 42, letterSpacing: espacamentoTitulo(36), color: cor.musgo },
  registro: { borderRadius: canto.bloco, paddingVertical: 18, paddingHorizontal: 20, gap: 4 },
  linhaNome: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nome: { flex: 1, fontFamily: fonte.textoForte, fontSize: 17 },
  valor: { fontFamily: fonte.tituloForte, fontSize: 40, lineHeight: 48, letterSpacing: espacamentoTitulo(40), fontVariant: ['tabular-nums'] },
  detalhe: { fontFamily: fonte.textoMedio, fontSize: 15 },
  cartao: { backgroundColor: cor.superficie, borderRadius: canto.bloco, padding: 20, gap: 8 },
  aviso: { fontFamily: fonte.textoForte, fontSize: 17, color: cor.negativo },
  texto: { fontFamily: fonte.texto, fontSize: 16, lineHeight: 23, color: cor.musgo },
  campo: { paddingTop: 10 },
  botoes: { gap: 10, paddingTop: 4 },
  motivo: { fontFamily: fonte.textoMedio, fontSize: 15, color: cor.textoSecundario, textAlign: 'center' },
});
