import { Stack } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useBarraDeStatusEscura } from '../hooks/useBarraDeStatusEscura';
import { ReactNode, useState } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cor, fonte } from '../theme/opcaoC';
import { useResponsavelDaOperacao } from '../hooks/useResponsavelDaOperacao';
import { CAMPOS_PESSOA, errosDoFormulario } from '../services/contrato';
import { errosDeCampo } from '../services/http';
import { PessoaDados, Responsavel } from '../types';
import { parseMoney } from '../utils/format';
import { BotaoPrincipal } from './PecasOpcaoC';
import { CampoFlutuante } from './CampoFlutuante';
import { useVoltar } from './BackButton';
import { EstadoErro, Esqueleto } from './EstadosLista';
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

const LARGURA_MAXIMA = 640;

interface Envio { fase: FaseEnvio; nome: string; responsavel: Responsavel; erro?: string }

/**
 * Formulário de cadastro: Cancelar e título no topo, campos com rótulo por cima e o botão Salvar embaixo.
 * Salvar → "Quem vai fazer…" → envia → sucesso.
 */
export function CadastroPessoa(p: Props) {
  const voltar = useVoltar();
  const insets = useSafeAreaInsets();
  useBarraDeStatusEscura();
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
  const chaveInicial = nomeInicial === undefined ? null : JSON.stringify([nomeInicial, obsInicial, valorInicial]);
  const [chavePreenchida, setChavePreenchida] = useState(chaveInicial);
  if (nomeInicial !== undefined && chaveInicial !== chavePreenchida) {
    setChavePreenchida(chaveInicial);
    setNome(nomeInicial);
    setObs(obsInicial ?? '');
    setValorTxt(valorParaTexto(valorInicial));
  }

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

  const podeSalvar = !!nomeLimpo && !identificando;

  return (
    <KeyboardAvoidingView style={styles.tela} behavior="padding">
      <Stack.Screen options={{ headerShown: false, title: p.titulo }} />
      <View style={[styles.barraTopo, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={voltar} accessibilityRole="button" accessibilityHint="Fecha sem salvar" hitSlop={8} style={styles.lado}>
          <Text style={styles.cancelar}>Cancelar</Text>
        </Pressable>
        <Text style={styles.titulo} accessibilityRole="header" numberOfLines={1}>{p.titulo}</Text>
        <View style={styles.lado} />
      </View>
      <ScrollView
        contentContainerStyle={[styles.conteudo, { paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
        importantForAccessibility={envio ? 'no-hide-descendants' : 'auto'}
      >
        {p.erro ? (
          <EstadoErro mensagem={p.erro} onRetry={p.onTentarDeNovo ?? voltar} />
        ) : p.carregando ? (
          <Esqueleto linhas={3} altura={84} />
        ) : (
          <>
            <View style={styles.campos}>
              <Campo rotulo={p.rotuloNome} erro={erroNome}>
                <CampoFlutuante
                  rotulo={p.rotuloNome}
                  dica={p.campoValor ? 'Ex.: João' : 'Ex.: Fornecedor A'}
                  value={nome}
                  onChangeText={(t) => { setNome(t); limparErro('nome'); }}
                  onBlur={() => setTocouNome(true)}
                  maxLength={150}
                  autoCapitalize="words"
                  returnKeyType="next"
                  erro={!!erroNome}
                />
              </Campo>
              {p.campoValor && (
                <Campo
                  rotulo={p.campoValor.rotulo}
                  erro={errosServidor.valor}
                  ajuda="Deixe vazio se ele não deve nada agora."
                >
                  <CampoFlutuante
                    rotulo={p.campoValor.rotulo}
                    dica="0,00"
                    Icone={() => <Text style={styles.prefixo}>R$</Text>}
                    value={valorTxt ? mostrarDigitado(valorTxt) : ''}
                    onChangeText={(t) => { setValorTxt(mascararMoeda(t)); limparErro('valor'); }}
                    keyboardType="decimal-pad"
                    erro={!!errosServidor.valor}
                  />
                </Campo>
              )}
              <Campo rotulo="Observação (opcional)" erro={errosServidor.observacao}>
                <CampoFlutuante
                  rotulo="Observação (opcional)"
                  dica={p.placeholderObservacao}
                  value={obs}
                  onChangeText={(t) => { setObs(t); limparErro('observacao'); }}
                  maxLength={255}
                  multiline
                  erro={!!errosServidor.observacao}
                />
              </Campo>
            </View>
            <View style={styles.rodape}>
              <BotaoPrincipal
                rotulo={p.textoBotao}
                onPress={salvar}
                desabilitado={!podeSalvar}
                carregando={identificando}
                dica={nomeLimpo ? 'Pergunta quem está fazendo e depois salva' : 'Para salvar, informe o nome.'}
              />
              {!nomeLimpo && <Text style={styles.motivo}>Para salvar, informe o nome.</Text>}
            </View>
          </>
        )}
      </ScrollView>

      {envio && (
        <SaveConfirmation
          fase={envio.fase}
          tituloOk={p.tituloOk}
          resumo={p.resumoOk(envio.nome)}
          detalhe={`por ${envio.responsavel.nome}`}
          erro={envio.erro}
          onConcluir={voltar}
          onVoltar={() => setEnvio(null)}
        />
      )}
    </KeyboardAvoidingView>
  );
}

/** Rótulo acima do campo, ajuda e erro embaixo. */
function Campo({ rotulo, erro, ajuda, children }: { rotulo: string; erro?: string | null; ajuda?: string; children: ReactNode }) {
  return (
    <View style={styles.campo}>
      <Text style={styles.rotulo} importantForAccessibility="no" accessibilityElementsHidden>{rotulo}</Text>
      {children}
      {erro ? <Text style={styles.erro} accessibilityRole="alert">{erro}</Text>
        : ajuda ? <Text style={styles.ajuda}>{ajuda}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cor.fundo },
  barraTopo: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8,
    width: '100%', maxWidth: LARGURA_MAXIMA, alignSelf: 'center',
  },
  lado: { width: 96, minHeight: 44, justifyContent: 'center' },
  cancelar: { fontFamily: fonte.textoSemi, fontSize: 17, color: cor.destaque },
  titulo: { flex: 1, fontFamily: fonte.textoForte, fontSize: 17, color: cor.musgo, textAlign: 'center' },
  conteudo: { flexGrow: 1, width: '100%', maxWidth: LARGURA_MAXIMA, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 16 },
  campos: { gap: 20 },
  campo: { gap: 8 },
  rotulo: { fontFamily: fonte.textoSemi, fontSize: 15, color: cor.musgo, paddingLeft: 4 },
  ajuda: { fontFamily: fonte.texto, fontSize: 14, color: cor.textoSecundario, paddingLeft: 4 },
  erro: { fontFamily: fonte.textoSemi, fontSize: 14, color: cor.negativo, paddingLeft: 4 },
  prefixo: { fontFamily: fonte.textoForte, fontSize: 17, color: cor.textoSecundario },
  rodape: { marginTop: 'auto', paddingTop: 28, gap: 8 },
  motivo: { fontFamily: fonte.textoMedio, fontSize: 14, color: cor.textoSecundario, textAlign: 'center' },
});
