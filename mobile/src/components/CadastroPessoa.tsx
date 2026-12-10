import { Stack } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useBarraDeStatusEscura } from '../hooks/useBarraDeStatusEscura';
import { useEffect, useState } from 'react';
import {
  AccessibilityInfo, KeyboardAvoidingView, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, gutter, radius, shadow } from '../constants/theme';
import { useResponsavelDaOperacao } from '../hooks/useResponsavelDaOperacao';
import { CAMPOS_PESSOA, errosDoFormulario } from '../services/contrato';
import { errosDeCampo } from '../services/http';
import { PessoaDados, Responsavel } from '../types';
import { parseMoney } from '../utils/format';
import { BotaoVoltar } from '../components/PecasOpcaoC';
import { useVoltar } from './BackButton';
import { Button } from './Button';
import { EstadoErro } from './EstadosLista';
import { FormField } from './FormField';
import { mascararMoeda, mostrarDigitado } from './NumericKeypad';
import { FaseEnvio, SaveConfirmation } from './SaveConfirmation';

interface Props {
  /** Título da tela, ex.: "Novo cliente". */
  titulo: string;
  /** Ação mostrada na identificação, ex.: "Adicionar cliente". */
  acao: string;
  rotuloNome: string;
  placeholderObservacao: string;
  textoBotao: string;
  tituloOk: string;
  /** Linha de sucesso a partir do nome salvo, ex.: (n) => `${n} foi adicionado aos clientes`. */
  resumoOk: (nome: string) => string;
  /** Grava no servidor e devolve o nome salvo. */
  enviar: (dados: PessoaDados, responsavelId: number) => Promise<{ nome: string }>;
  /** Edição: dados atuais. Enquanto carregam, use `carregando`; se falhar, `erro` + `onTentarDeNovo`. */
  inicial?: PessoaDados;
  carregando?: boolean;
  erro?: string | null;
  onTentarDeNovo?: () => void;
  /** Só no cliente: campo "Valor que deve" (R$, opcional; vazio = 0 = sem dívida). */
  campoValor?: { rotulo: string; placeholder?: string };
}

type CampoForm = 'nome' | 'observacao' | 'valor';

/** 1500 → "1500,00" (texto cru da máscara); 0 ou vazio → "". */
const valorParaTexto = (n?: number) => (n ? n.toFixed(2).replace('.', ',') : '');

interface Envio { fase: FaseEnvio; nome: string; responsavel: Responsavel; erro?: string }

/**
 * Formulário de cadastro (canvas, telas 11 e 12): uma folha branca centralizada com o nome,
 * a observação e Cancelar / Salvar lado a lado. Salvar → "Quem vai fazer…" → envia → sucesso.
 */
export function CadastroPessoa(p: Props) {
  const voltar = useVoltar();
  const insets = useSafeAreaInsets();
  useBarraDeStatusEscura();
  const { width, height } = useWindowDimensions();
  const largo = width >= 900;
  const margem = largo ? 140 : width >= 600 ? gutter.medium : gutter.narrow;
  const { consumirResponsavel } = useResponsavelDaOperacao(p.acao);

  const [nome, setNome] = useState(p.inicial?.nome ?? '');
  const [obs, setObs] = useState(p.inicial?.outrasInformacoes ?? '');
  const [valorTxt, setValorTxt] = useState(valorParaTexto(p.inicial?.totalAReceber));
  // Erros que o servidor apontou em cada campo; somem quando a pessoa mexe no campo.
  const [errosServidor, setErrosServidor] = useState<Partial<Record<CampoForm, string>>>({});
  const [tocouNome, setTocouNome] = useState(false);
  const [identificando, setIdentificando] = useState(false);
  const [envio, setEnvio] = useState<Envio | null>(null);

  // Na edição os dados chegam depois da tela abrir: preenche quando chegarem.
  // Depende dos valores (não do objeto), para não apagar o que a pessoa digitou a cada nova renderização.
  const nomeInicial = p.inicial?.nome;
  const obsInicial = p.inicial?.outrasInformacoes;
  const valorInicial = p.inicial?.totalAReceber;
  useEffect(() => {
    if (nomeInicial !== undefined) {
      setNome(nomeInicial);
      setObs(obsInicial ?? '');
      setValorTxt(valorParaTexto(valorInicial));
    }
  }, [nomeInicial, obsInicial, valorInicial]);

  const nomeLimpo = nome.trim();
  const erroNome = (tocouNome && !nomeLimpo ? 'Informe o nome.' : null) ?? errosServidor.nome ?? null; // RF01
  const limparErro = (c: CampoForm) => errosServidor[c] && setErrosServidor((e) => ({ ...e, [c]: undefined }));

  async function salvar() {
    setTocouNome(true);
    if (!nomeLimpo) return;
    setIdentificando(true);
    const responsavel = await consumirResponsavel();
    setIdentificando(false);
    if (!responsavel) return; // cancelou: nada foi enviado e o formulário continua preenchido

    // Escolheu o nome: envia na hora. Gravações nunca são repetidas automaticamente (RF14).
    const pedido: Envio = { fase: 'enviando', nome: nomeLimpo, responsavel };
    setEnvio(pedido);
    try {
      const dados: PessoaDados = { nome: nomeLimpo, outrasInformacoes: obs.trim() };
      if (p.campoValor) dados.totalAReceber = parseMoney(valorTxt) ?? 0; // vazio = 0 = sem dívida
      const salvo = await p.enviar(dados, responsavel.id);
      setEnvio({ ...pedido, nome: salvo.nome || nomeLimpo, fase: 'ok' });
      AccessibilityInfo.announceForAccessibility(p.tituloOk);
    } catch (e) {
      // Erro de um campo específico: volta ao formulário e mostra a mensagem junto do campo.
      const porCampo = errosDoFormulario(errosDeCampo(e), CAMPOS_PESSOA);
      if (Object.keys(porCampo).length) {
        setErrosServidor(porCampo);
        setEnvio(null);
        AccessibilityInfo.announceForAccessibility('Confira os campos destacados.');
        return;
      }
      setEnvio({
        ...pedido,
        fase: 'erro',
        erro: e instanceof Error ? e.message : 'Não foi possível salvar. Confira a lista antes de tentar de novo.',
      });
    }
  }

  // Enquanto envia, a saída da tela espera a resposta do servidor.
  usePreventRemove(envio?.fase === 'enviando', () => undefined);

  return (
    <KeyboardAvoidingView style={styles.tela} behavior="padding">
      <Stack.Screen options={{ headerShown: false, title: p.titulo }} />
      <ScrollView
        contentContainerStyle={[
          styles.conteudo,
          {
            paddingHorizontal: margem,
            // No tablet deitado a folha fica mais ou menos no meio da altura, como no canvas.
            paddingTop: insets.top + (largo && height >= 700 ? 108 : 24),
            paddingBottom: insets.bottom + 32,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        importantForAccessibility={envio ? 'no-hide-descendants' : 'auto'}
      >
        <View style={styles.linhaTitulo}>
          <BotaoVoltar />
          <Text style={styles.titulo} accessibilityRole="header">{p.titulo}</Text>
        </View>

        {p.erro ? (
          <EstadoErro mensagem={p.erro} onRetry={p.onTentarDeNovo ?? voltar} />
        ) : p.carregando ? (
          <View style={[styles.folha, styles.folhaVazia]} accessible accessibilityLabel="Carregando os dados" />
        ) : (
          <View style={styles.folha}>
            <FormField
              label={p.rotuloNome}
              value={nome}
              onChangeText={(t) => { setNome(t); limparErro('nome'); }}
              onBlur={() => setTocouNome(true)}
              maxLength={150}
              autoCapitalize="words"
              minHeight={64}
              error={erroNome}
            />
            {p.campoValor && (
              <FormField
                label={p.campoValor.rotulo}
                prefix="R$"
                value={valorTxt ? mostrarDigitado(valorTxt) : ''}
                onChangeText={(t) => { setValorTxt(mascararMoeda(t)); limparErro('valor'); }}
                placeholder={p.campoValor.placeholder ?? '0,00'}
                keyboardType="decimal-pad"
                minHeight={64}
                error={errosServidor.valor}
              />
            )}
            <FormField
              label="Observação (opcional)"
              value={obs}
              onChangeText={(t) => { setObs(t); limparErro('observacao'); }}
              placeholder={p.placeholderObservacao}
              maxLength={255}
              multiline
              minHeight={84}
              error={errosServidor.observacao}
            />
            <View style={[styles.botoes, !largo && styles.botoesEmPe]}>
              <View style={largo && styles.cancelar}>
                <Button label="Cancelar" variant="ghost" onPress={voltar} />
              </View>
              <View style={largo && styles.salvar}>
                <Button
                  label={p.textoBotao}
                  onPress={salvar}
                  loading={identificando}
                  disabled={!nomeLimpo}
                  hint={nomeLimpo ? 'Pergunta quem está fazendo e depois salva' : 'Para salvar, informe o nome.'}
                  elevated
                />
              </View>
            </View>
            {!nomeLimpo && <Text style={styles.motivo}>Para salvar, informe o nome.</Text>}
          </View>
        )}
      </ScrollView>

      {envio && (
        <SaveConfirmation
          fase={envio.fase}
          tituloOk={p.tituloOk}
          resumo={p.resumoOk(envio.nome)}
          detalhe={`${envio.fase === 'ok' ? 'Registrado' : 'Feito'} por ${envio.responsavel.nome}`}
          erro={envio.erro}
          onConcluir={voltar}
          onVoltar={() => setEnvio(null)}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.bg },
  conteudo: { flexGrow: 1, width: '100%', maxWidth: 1280, alignSelf: 'center', gap: 22 },
  linhaTitulo: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  titulo: { flex: 1, fontFamily: fonts.heavy, fontSize: 36, lineHeight: 42, letterSpacing: -0.7, color: colors.ink },
  folha: {
    backgroundColor: colors.surface,
    borderRadius: radius.sheet,
    paddingVertical: 36,
    paddingHorizontal: 44,
    gap: 20,
    ...shadow.sheet,
  },
  folhaVazia: { height: 320, backgroundColor: colors.skeleton },
  botoes: { flexDirection: 'row', gap: 14, marginTop: 4 },
  botoesEmPe: { flexDirection: 'column-reverse' },
  cancelar: { flex: 1 },
  salvar: { flex: 2 },
  motivo: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted, textAlign: 'center', marginTop: -8 },
});
