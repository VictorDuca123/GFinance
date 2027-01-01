import { randomUUID } from 'expo-crypto';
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
import { FormaPagamento, ID, PessoaDados, Responsavel } from '../types';
import { normalizar } from '../utils/historico';
import { formatCurrencyCurto, parseMoney, quandoFoi, todayISO } from '../utils/format';
import { vibrar } from '../utils/vibrar';
import { periodoDeDuplicado, RegistroIgual, useAvisoDuplicado } from './AvisoDuplicado';
import { BotaoPrincipal, Chip } from './PecasOpcaoC';
import { CampoFlutuante } from './CampoFlutuante';
import { useVoltar } from './BackButton';
import { EstadoErro, Esqueleto } from './EstadosLista';
import { IconCash, IconPix } from './icons';
import { CampoData, ontemISO } from './MiniCalendario';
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
  /** Grava no servidor e devolve o cadastro salvo. */
  enviar: (dados: PessoaDados, responsavelId: number) => Promise<{ id: ID; nome: string }>;
  /** Cadastro novo aberto pela busca: o nome digitado nela. */
  nomeSugerido?: string;
  /** Edição: dados atuais. Enquanto carregam, use `carregando`; se falhar, `erro` + `onTentarDeNovo`. */
  inicial?: PessoaDados;
  carregando?: boolean;
  erro?: string | null;
  onTentarDeNovo?: () => void;
  /** Só no cliente: campo "Valor que deve" (R$, opcional; vazio = 0 = sem dívida). */
  campoValor?: { rotulo: string; placeholder?: string };
  /** Só no cadastro novo: primeira entrada (cliente) ou saída (fornecedor), opcional, gravada logo depois do cadastro. */
  movimento?: {
    nome: 'entrada' | 'saída';
    ajuda: string;
    /** Entrada: com valor digitado, a data e Pix ou dinheiro são obrigatórios. Sem isso, fica com a data de hoje. */
    pedirDataEForma?: boolean;
    registrar: (m: PrimeiroMovimento, responsavelId: ID, chave: string) => Promise<unknown>;
    /** Movimentos do período, de todas as pessoas: acha um repetido de quem já estava cadastrado com o mesmo nome. */
    listar: (periodo: { dataInicio: string; dataFim: string }) => Promise<RegistroIgual[]>;
  };
}

export interface PrimeiroMovimento {
  pessoaId: ID;
  valor: number;
  /** "Valor que deve" já gravado no cadastro (0 no fornecedor). */
  deve: number;
  data: string; // ISO
  formaPagamento: FormaPagamento | null;
}

type CampoForm = 'nome' | 'observacao' | 'valor';

/** 1500 → "1500,00" (texto cru da máscara); 0 ou vazio → "". */
const valorParaTexto = (n?: number) => (n ? n.toFixed(2).replace('.', ',') : '');

const LARGURA_MAXIMA = 640;

interface Envio {
  fase: FaseEnvio; nome: string; responsavel: Responsavel; erro?: string;
  /** Existe quando o cadastro já foi gravado: só falta (ou já foi) a entrada/saída. Tentar de novo usa a mesma chave. */
  movimento?: PrimeiroMovimento & { chave: string };
}

/**
 * Formulário de cadastro: Cancelar e título no topo, campos com rótulo por cima e o botão Salvar embaixo.
 * Salvar → "Quem vai fazer…" → envia → sucesso.
 */
export function CadastroPessoa(p: Props) {
  const voltar = useVoltar();
  const insets = useSafeAreaInsets();
  useBarraDeStatusEscura();
  const { consumirResponsavel } = useResponsavelDaOperacao(p.acao);
  const duplicado = useAvisoDuplicado(p.movimento?.nome === 'saída' ? 'saida' : 'entrada');

  const [nome, setNome] = useState(p.inicial?.nome ?? p.nomeSugerido ?? '');
  const [obs, setObs] = useState(p.inicial?.outrasInformacoes ?? '');
  const [valorTxt, setValorTxt] = useState(valorParaTexto(p.inicial?.totalAReceber));
  const [movimentoTxt, setMovimentoTxt] = useState('');
  const [dataMovimento, setDataMovimento] = useState(''); // ISO; vazio = ainda não escolheu
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento | null>(null);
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
  const valorMovimento = parseMoney(movimentoTxt) ?? 0;
  const valorQueDeve = parseMoney(valorTxt) ?? 0;
  const pedeDataEForma = !!p.movimento?.pedirDataEForma && valorMovimento > 0;
  // Tocar em salvar com algo faltando pinta de vermelho o que falta; o vermelho some quando a pessoa escolhe.
  const [tentou, setTentou] = useState(false);
  const faltaData = pedeDataEForma && !dataMovimento;
  const faltaForma = pedeDataEForma && !formaPagamento;
  const erroData = tentou && faltaData ? 'Escolha a data da entrada.' : null;
  const erroForma = tentou && faltaForma ? 'Escolha Pix ou dinheiro.' : null;
  const limparErro = (c: CampoForm) => errosServidor[c] && setErrosServidor((e) => ({ ...e, [c]: undefined }));

  /**
   * Segunda gravação: a entrada ou a saída de quem acabou de ser cadastrado.
   * Se falhar, o cadastro não é repetido: a nova tentativa envia só o movimento, com os mesmos dados e a mesma chave.
   */
  async function salvarMovimento(pedido: Envio) {
    if (!p.movimento || !pedido.movimento) return;
    setEnvio({ ...pedido, fase: 'enviando', erro: undefined });
    const { chave, ...dados } = pedido.movimento;
    try {
      await p.movimento.registrar(dados, pedido.responsavel.id, chave);
      setEnvio({ ...pedido, fase: 'ok', erro: undefined });
      AccessibilityInfo.announceForAccessibility(p.tituloOk);
    } catch (e) {
      setEnvio({ ...pedido, fase: 'erro', erro: e instanceof Error ? e.message : 'Não foi possível salvar. Tente de novo.' });
    }
  }

  async function salvar() {
    setTocouNome(true);
    if (!nomeLimpo) return;
    if (faltaData || faltaForma) {
      setTentou(true);
      vibrar.erro();
      AccessibilityInfo.announceForAccessibility(faltaData && faltaForma ? 'Escolha a data e se foi Pix ou dinheiro.'
        : faltaData ? 'Escolha a data da entrada.' : 'Escolha Pix ou dinheiro.');
      return;
    }
    const data = pedeDataEForma ? dataMovimento : todayISO();
    const movimento = p.movimento;
    if (movimento && valorMovimento > 0) {
      const centavos = Math.round(valorMovimento * 100);
      const seguir = await duplicado.conferir(async () => (await movimento.listar(periodoDeDuplicado(data)))
        .filter((m) => Math.round(m.valor * 100) === centavos && normalizar(m.nome) === normalizar(nomeLimpo)));
      if (!seguir) return;
    }
    setIdentificando(true);
    const responsavel = await consumirResponsavel();
    setIdentificando(false);
    if (!responsavel) return; // cancelou: nada foi enviado e o formulário continua preenchido

    // Escolheu o nome: envia na hora. Gravações nunca são repetidas automaticamente (RF14).
    const pedido: Envio = { fase: 'enviando', nome: nomeLimpo, responsavel };
    setEnvio(pedido);
    try {
      const dados: PessoaDados = { nome: nomeLimpo, outrasInformacoes: obs.trim() };
      if (p.campoValor) dados.totalAReceber = valorQueDeve; // vazio = 0 = sem dívida
      const salvo = await p.enviar(dados, responsavel.id);
      const cadastrado: Envio = { ...pedido, nome: salvo.nome || nomeLimpo };
      if (p.movimento && valorMovimento > 0) {
        await salvarMovimento({
          ...cadastrado,
          movimento: {
            pessoaId: salvo.id, valor: valorMovimento, deve: dados.totalAReceber ?? 0,
            data, formaPagamento: pedeDataEForma ? formaPagamento : null,
            chave: randomUUID(),
          },
        });
        return;
      }
      setEnvio({ ...cadastrado, fase: 'ok' });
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

  const podeSalvar = !!nomeLimpo && !identificando && !duplicado.conferindo;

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
              {p.movimento && (
                <Campo rotulo={`Valor da ${p.movimento.nome} (opcional)`} ajuda={p.movimento.ajuda}>
                  <CampoFlutuante
                    rotulo={`Valor da ${p.movimento.nome} (opcional)`}
                    dica="0,00"
                    Icone={() => <Text style={styles.prefixo}>R$</Text>}
                    value={movimentoTxt ? mostrarDigitado(movimentoTxt) : ''}
                    onChangeText={(t) => setMovimentoTxt(mascararMoeda(t))}
                    keyboardType="decimal-pad"
                  />
                </Campo>
              )}
              {pedeDataEForma && (
                <>
                  <Campo rotulo="Data da entrada" erro={erroData}>
                    <View style={styles.escolhas}>
                      <Chip largo erro={!!erroData} rotulo="Hoje" selecionado={dataMovimento === todayISO()} onPress={() => { vibrar.selecao(); setDataMovimento(todayISO()); }} dica="Data da entrada" />
                      <Chip largo erro={!!erroData} rotulo="Ontem" selecionado={dataMovimento === ontemISO()} onPress={() => { vibrar.selecao(); setDataMovimento(ontemISO()); }} dica="Data da entrada" />
                      <CampoData aparencia="icone" rotulo="Data da entrada" valor={dataMovimento} onChange={setDataMovimento} erro={erroData ?? undefined} />
                    </View>
                  </Campo>
                  <Campo rotulo="Forma de pagamento" erro={erroForma}>
                    <View style={styles.escolhas}>
                      <Chip
                        largo erro={!!erroForma} rotulo="Pix" selecionado={formaPagamento === 'pix'} onPress={() => { vibrar.selecao(); setFormaPagamento('pix'); }}
                        icone={(c) => <IconPix size={16} color={c} />} dica="Forma de pagamento"
                      />
                      <Chip
                        largo erro={!!erroForma} rotulo="Dinheiro" selecionado={formaPagamento === 'dinheiro'} onPress={() => { vibrar.selecao(); setFormaPagamento('dinheiro'); }}
                        icone={(c) => <IconCash size={16} color={c} />} dica="Forma de pagamento"
                      />
                    </View>
                  </Campo>
                </>
              )}
              {p.campoValor && (
                <Campo
                  rotulo={p.campoValor.rotulo}
                  erro={errosServidor.valor}
                  ajuda={valorMovimento > 0 && valorQueDeve > 0
                    ? `Além da entrada, ainda fica devendo ${formatCurrencyCurto(valorQueDeve)}.`
                    : 'Deixe vazio se ele não deve nada agora.'}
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
                carregando={identificando || duplicado.conferindo}
                dica={nomeLimpo ? 'Pergunta quem está fazendo e depois salva' : 'Para salvar, informe o nome.'}
              />
              {!nomeLimpo && <Text style={styles.motivo}>Para salvar, informe o nome.</Text>}
            </View>
          </>
        )}
      </ScrollView>

      {!envio && duplicado.aviso}
      {envio && (
        <SaveConfirmation
          fase={envio.fase}
          tituloOk={p.tituloOk}
          resumo={p.resumoOk(envio.nome)}
          detalhe={envio.movimento && envio.fase === 'ok'
            ? `${p.movimento?.nome === 'entrada' ? 'Entrada' : 'Saída'} de ${formatCurrencyCurto(envio.movimento.valor)}, por ${envio.responsavel.nome}, ${quandoFoi(envio.movimento.data)}`
            : `por ${envio.responsavel.nome}`}
          erro={envio.erro}
          onConcluir={voltar}
          {...(envio.movimento ? {
            // O cadastro já está salvo: voltar ao formulário faria cadastrar de novo.
            tituloErro: `Falta salvar a ${p.movimento?.nome}`,
            textoVoltar: `Tentar salvar a ${p.movimento?.nome} de novo`,
            dicaVoltar: 'O cadastro já foi salvo e não será repetido.',
            onVoltar: () => salvarMovimento(envio),
            outraSaidaNoErro: { rotulo: `Concluir sem a ${p.movimento?.nome}`, onPress: voltar },
          } : { onVoltar: () => setEnvio(null) })}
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
  escolhas: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rotulo: { fontFamily: fonte.textoSemi, fontSize: 15, color: cor.musgo, paddingLeft: 4 },
  ajuda: { fontFamily: fonte.texto, fontSize: 14, color: cor.textoSecundario, paddingLeft: 4 },
  erro: { fontFamily: fonte.textoSemi, fontSize: 14, color: cor.negativo, paddingLeft: 4 },
  prefixo: { fontFamily: fonte.textoForte, fontSize: 17, color: cor.textoSecundario },
  rodape: { marginTop: 'auto', paddingTop: 28, gap: 8 },
  motivo: { fontFamily: fonte.textoMedio, fontSize: 14, color: cor.textoSecundario, textAlign: 'center' },
});
