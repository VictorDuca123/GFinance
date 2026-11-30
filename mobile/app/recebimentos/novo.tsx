import { Stack, useLocalSearchParams } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useEffect, useState } from 'react';
import {
  AccessibilityInfo, KeyboardAvoidingView, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton, useVoltar } from '../../src/components/BackButton';
import { Badge } from '../../src/components/Badge';
import { Button } from '../../src/components/Button';
import { ClientePicker } from '../../src/components/ClientePicker';
import { FormField } from '../../src/components/FormField';
import { GradientBackground } from '../../src/components/GradientBackground';
import { IconCheck, IconReceipt, IconWarning } from '../../src/components/icons';
import { aplicarTecla, NumericKeypad, Tecla, ValueDisplay } from '../../src/components/NumericKeypad';
import { FaseEnvio, SaveConfirmation } from '../../src/components/SaveConfirmation';
import { colors, fonts, gutter, radius, shadow } from '../../src/constants/theme';
import { useChaveIdempotencia } from '../../src/hooks/useChaveIdempotencia';
import { useResponsavelDaOperacao } from '../../src/hooks/useResponsavelDaOperacao';
import { clientesApi, recebimentosApi } from '../../src/services/api';
import { CAMPOS_RECEBIMENTO, errosDoFormulario } from '../../src/services/contrato';
import { errosDeCampo, foiFalhaDeRede } from '../../src/services/http';
import { Cliente, Responsavel } from '../../src/types';
import { dateBRToISO, formatCurrency, formatDate, maskDate, parseMoney, todayISO } from '../../src/utils/format';

type Campo = 'recebido' | 'pendente';
type CampoForm = (typeof CAMPOS_RECEBIMENTO)[keyof typeof CAMPOS_RECEBIMENTO];

interface Envio {
  fase: FaseEnvio;
  cliente: Cliente;
  valor: number;
  data: string; // ISO
  info: string;
  responsavel: Responsavel;
  /** Pendente atualizado vindo do servidor; null se não foi possível consultar. */
  saldo?: number | null;
  erro?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
function ontemBR(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1); // data local do tablet
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}
const arred = (n: number) => Math.round(n * 100) / 100;
/** 1234.5 → "1234,50" (o formato que o teclado edita). */
const paraTexto = (n: number) => n.toFixed(2).replace('.', ',');

const LARGURA_DUAS_COLUNAS = 1000;

export default function NovoRecebimentoScreen() {
  const voltar = useVoltar();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const largo = width >= LARGURA_DUAS_COLUNAS;
  const margem = largo ? gutter.wide : width >= 600 ? gutter.medium : gutter.narrow;
  const { consumirResponsavel } = useResponsavelDaOperacao('Registrar entrada');
  const idempotencia = useChaveIdempotencia();
  const { clienteId } = useLocalSearchParams<{ clienteId?: string }>();

  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [campo, setCampo] = useState<Campo>('recebido');
  const [valorTxt, setValorTxt] = useState('');
  const [pendenteTxt, setPendenteTxt] = useState('');
  const [tocouValor, setTocouValor] = useState(false);
  const [dataTxt, setDataTxt] = useState(formatDate(todayISO()));
  const [info, setInfo] = useState('');
  const [erroData, setErroData] = useState<string | null>(null);
  const [identificando, setIdentificando] = useState(false);
  const [envio, setEnvio] = useState<Envio | null>(null);
  // Erros que o servidor apontou em cada campo; somem quando a pessoa mexe no campo.
  const [errosServidor, setErrosServidor] = useState<Partial<Record<CampoForm, string>>>({});
  const limparErro = (c: CampoForm) => errosServidor[c] && setErrosServidor((e) => ({ ...e, [c]: undefined }));

  useEffect(() => {
    if (clienteId) {
      // Se falhar, a pessoa escolhe o cliente manualmente.
      clientesApi.obter(Number(clienteId)).then(setCliente).catch(() => undefined);
    }
  }, [clienteId]);

  const hoje = formatDate(todayISO());
  const ontem = ontemBR();
  const pendenteAtual = cliente?.valorPendente ?? 0;
  const semPendencia = !!cliente && pendenteAtual <= 0;

  // Os dois mostradores são ligados: digitar o recebido calcula o pendente, e vice-versa.
  // Só para mostrar: quem calcula o valor oficial é o servidor.
  const pendenteDigitado = parseMoney(pendenteTxt);
  const valor = campo === 'recebido'
    ? parseMoney(valorTxt)
    : pendenteDigitado === null ? null : arred(pendenteAtual - pendenteDigitado);
  const valorValido = valor !== null && valor > 0;
  // O valor da entrada é livre (pode passar do pendente). O pendente aqui é só informação; a dívida fica em Clientes.
  const pendenteDepois = cliente && valor !== null && valor >= 0 ? Math.max(arred(pendenteAtual - valor), 0) : null;

  const textoRecebido = campo === 'recebido' ? valorTxt : valor !== null && valor >= 0 ? paraTexto(valor) : '';
  const textoPendente = campo === 'pendente' ? pendenteTxt
    : cliente ? paraTexto(pendenteDepois ?? pendenteAtual) : '';

  const podeSalvar = !!cliente && valorValido;

  // O Salvar fica desabilitado enquanto falta algo, então o erro do valor aparece pelo que foi digitado:
  // depois de apagar tudo, ou com um valor que dá zero/negativo. Não acende enquanto a pessoa ainda
  // está digitando "0", "0," ou "0,0" (o começo de um valor como 0,50).
  const textoAtivo = campo === 'recebido' ? valorTxt : pendenteTxt;
  const digitandoZero = /^0(,0?)?$/.test(textoAtivo);
  const faltaValor = !valorValido && (textoAtivo === '' ? tocouValor : !digitandoZero);
  const motivoDesabilitado = podeSalvar ? null
    : !cliente && !valorValido ? 'Para salvar, escolha o cliente e informe o valor.'
    : !cliente ? 'Para salvar, escolha o cliente.'
    : 'Para salvar, informe o valor.';

  function tecla(t: Tecla) {
    setTocouValor(true);
    limparErro('valor');
    if (campo === 'recebido') setValorTxt((v) => aplicarTecla(v, t));
    else setPendenteTxt((v) => aplicarTecla(v, t));
  }

  function limpar() {
    limparErro('valor');
    if (campo === 'recebido') setValorTxt('');
    else setPendenteTxt('');
  }

  // Trocar de mostrador: o tocado começa vazio e o outro passa a ser calculado.
  function editar(novo: Campo) {
    if (novo === campo) return;
    if (novo === 'pendente') setPendenteTxt('');
    else setValorTxt('');
    setTocouValor(false); // o mostrador recém-tocado começa vazio sem acender erro
    setCampo(novo);
  }

  function trocarCliente(c: Cliente) {
    setCliente(c);
    limparErro('cliente');
    setCampo('recebido');
    setValorTxt('');
    setPendenteTxt('');
    setTocouValor(false);
  }

  async function salvar() {
    const data = dateBRToISO(dataTxt);
    setErroData(data ? null : 'Informe uma data válida (dd/mm/aaaa).');
    if (!podeSalvar || !cliente || valor === null || !data) return;

    setIdentificando(true);
    const responsavel = await consumirResponsavel();
    setIdentificando(false);
    if (!responsavel) return; // cancelou: nada foi enviado e o formulário continua preenchido

    // Escolheu o nome: envia na hora. Gravações nunca são repetidas automaticamente (RF14).
    const pedido: Envio = { fase: 'enviando', cliente, valor, data, info: info.trim(), responsavel };
    setEnvio(pedido);
    // Mesmos dados depois de falha de rede = mesma operação = mesma Idempotency-Key (o servidor não duplica).
    const chave = idempotencia.chavePara(JSON.stringify([cliente.id, valor, data, pedido.info]));
    try {
      const salvo = await recebimentosApi.criar(
        { clienteId: pedido.cliente.id, valor: pedido.valor, data: pedido.data, informacoesAdicionais: pedido.info },
        pedido.responsavel.id,
        chave,
      );
      // O saldo vem do servidor; se a consulta falhar, não mostramos número.
      const saldo = await clientesApi.obter(pedido.cliente.id).then((c) => c.valorPendente).catch(() => null);
      setEnvio({ ...pedido, valor: salvo.valor, data: salvo.data, saldo, fase: 'ok' });
      AccessibilityInfo.announceForAccessibility('Entrada registrada com sucesso');
    } catch (e) {
      if (foiFalhaDeRede(e)) idempotencia.falhouPorRede();
      // Erro de um campo específico: volta ao formulário e mostra a mensagem junto do campo.
      const porCampo = errosDoFormulario(errosDeCampo(e), CAMPOS_RECEBIMENTO);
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

  // Enquanto envia, a saída espera a resposta do servidor: ninguém sai sem saber se foi gravado.
  usePreventRemove(envio?.fase === 'enviando', () => undefined);

  const nomeCliente = cliente?.nome ?? 'o cliente';

  const folhaDados = (
    <View style={[styles.folha, largo && styles.folhaDados]}>
      <View style={styles.grupo}>
        <ClientePicker selecionado={cliente} onSelect={trocarCliente} erro={errosServidor.cliente} />
        {cliente && (
          <View style={styles.linhaPendente} accessible accessibilityLabel={`Total pendente do cliente: ${formatCurrency(pendenteAtual)}`}>
            <Text style={styles.rotuloPendente}>Total pendente do cliente</Text>
            {semPendencia ? <Badge tipo="ok" /> : <Badge tipo="pending" valor={pendenteAtual} />}
          </View>
        )}
      </View>

      <View style={styles.linhaData}>
        <View style={styles.campoData}>
          <FormField
            label="Data"
            value={dataTxt}
            onChangeText={(t) => {
              setDataTxt(maskDate(t));
              if (erroData) setErroData(null);
              limparErro('data');
            }}
            placeholder="dd/mm/aaaa"
            keyboardType="numeric"
            maxLength={10}
            error={erroData ?? errosServidor.data}
          />
        </View>
        <View style={styles.atalhosData}>
          <Button label="Hoje" variant={dataTxt === hoje ? 'primary' : 'outline'} compact selected={dataTxt === hoje} onPress={() => setDataTxt(hoje)} />
          <Button label="Ontem" variant={dataTxt === ontem ? 'primary' : 'outline'} compact selected={dataTxt === ontem} onPress={() => setDataTxt(ontem)} />
        </View>
      </View>

      <FormField
        label="Observação (opcional)"
        value={info}
        onChangeText={(t) => { setInfo(t); limparErro('observacao'); }}
        placeholder="Ex.: pagamento parcial"
        maxLength={255}
        multiline
        minHeight={72}
        error={errosServidor.observacao}
      />

      {largo && <View style={styles.espaco} />}

      {pendenteDepois !== null && valorValido && (
        <View style={styles.resumo} accessible accessibilityLiveRegion="polite">
          <View style={styles.circuloResumo}>
            {pendenteDepois === 0
              ? <IconCheck size={22} color={colors.action} strokeWidth={2.6} />
              : <IconReceipt size={22} color={colors.action} strokeWidth={2} />}
          </View>
          <View style={styles.textosResumo}>
            <Text style={styles.rotuloResumo}>Depois de salvar</Text>
            {pendenteDepois === 0 ? (
              <Text style={styles.textoResumo}>{nomeCliente} fica <Text style={styles.forte}>em dia</Text>.</Text>
            ) : (
              <Text style={styles.textoResumo}>
                {nomeCliente} fica com <Text style={styles.forte}>{formatCurrency(pendenteDepois)}</Text> pendente.
              </Text>
            )}
          </View>
        </View>
      )}

      {largo && <Button label="Cancelar" variant="ghost" onPress={voltar} />}
    </View>
  );

  const folhaValor = (
    <View style={[styles.folha, styles.folhaValor, largo && styles.folhaValorLarga]}>
      <ValueDisplay
        rotulo="Valor recebido"
        valor={textoRecebido}
        ativo={campo === 'recebido'}
        erro={(faltaValor || !!errosServidor.valor) && campo === 'recebido'}
        onPress={() => editar('recebido')}
      />
      <ValueDisplay
        rotulo="Valor pendente"
        valor={textoPendente}
        ativo={campo === 'pendente'}
        erro={faltaValor && campo === 'pendente'}
        // Só dá para calcular a partir do pendente quando o cliente deve algo.
        onPress={cliente && !semPendencia ? () => editar('pendente') : undefined}
      />

      {(faltaValor || !!errosServidor.valor) && (
        <View style={styles.erroValor} accessibilityRole="alert" accessibilityLiveRegion="polite">
          <IconWarning size={20} color={colors.error} strokeWidth={2.2} />
          <Text style={styles.textoErroValor}>
            {!faltaValor ? errosServidor.valor
              : campo === 'recebido'
              ? 'Informe o valor recebido.'
              : textoAtivo === ''
                ? 'Digite quanto fica pendente.'
                : `O valor pendente precisa ser menor que o atual (${formatCurrency(pendenteAtual)}).`}
          </Text>
        </View>
      )}

      <NumericKeypad onTecla={tecla} onLimpar={limpar} />

      <View style={styles.salvar}>
        <Button
          label="Salvar entrada"
          onPress={salvar}
          loading={identificando}
          disabled={!podeSalvar}
          hint={motivoDesabilitado ?? 'Pergunta quem está fazendo e depois salva'}
          elevated
        />
        {/* Botão cinza sem explicação confunde: o motivo fica escrito logo abaixo. */}
        {!!motivoDesabilitado && <Text style={styles.motivo}>{motivoDesabilitado}</Text>}
      </View>
      {!largo && <Button label="Cancelar" variant="ghost" onPress={voltar} />}
    </View>
  );

  return (
    // KeyboardAvoidingView: no Android de ponta a ponta o teclado não encolhe a tela sozinho.
    <KeyboardAvoidingView style={styles.tela} behavior="padding">
      <Stack.Screen options={{ headerShown: false, title: 'Registrar entrada' }} />
      <GradientBackground />
      <ScrollView
        contentContainerStyle={[
          styles.conteudo,
          { paddingHorizontal: margem, paddingTop: insets.top + (largo ? 40 : 24), paddingBottom: insets.bottom + 32 },
        ]}
        keyboardShouldPersistTaps="handled"
        // Com a janela de confirmação aberta, o leitor de tela não deve "ver" o formulário por trás.
        importantForAccessibility={envio ? 'no-hide-descendants' : 'auto'}
      >
        <View style={styles.linhaTitulo}>
          <BackButton />
          <Text style={styles.titulo} accessibilityRole="header">Registrar entrada</Text>
        </View>

        <View style={[styles.folhas, largo && styles.folhasLado]}>
          {folhaDados}
          {folhaValor}
        </View>
      </ScrollView>

      {envio && (
        <SaveConfirmation
          fase={envio.fase}
          tituloOk="Registro de entrada concluído com sucesso"
          resumo={`${formatCurrency(envio.valor)} de ${envio.cliente.nome}`}
          detalhe={`${envio.fase === 'ok' ? 'Registrado' : 'Feito'} por ${envio.responsavel.nome} · ${formatDate(envio.data)}`}
          extraOk={envio.saldo != null && (
            <View style={styles.saldo} accessible accessibilityLabel={`Saldo restante: ${formatCurrency(envio.saldo)}`}>
              <Text style={styles.rotuloSaldo}>Saldo restante</Text>
              <Text style={styles.valorSaldo}>{formatCurrency(envio.saldo)}</Text>
            </View>
          )}
          erro={envio.erro}
          onConcluir={voltar}
          onVoltar={() => setEnvio(null)}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.forest },
  conteudo: { flexGrow: 1, width: '100%', maxWidth: 1280, alignSelf: 'center', gap: 22 },
  linhaTitulo: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  titulo: { flex: 1, fontFamily: fonts.heavy, fontSize: 32, color: colors.onDark },

  folhas: { gap: 20 },
  folhasLado: { flexDirection: 'row', alignItems: 'stretch' },
  folha: {
    backgroundColor: colors.surface,
    borderRadius: radius.sheet,
    paddingVertical: 28,
    paddingHorizontal: 28,
    gap: 16,
    ...shadow.sheet,
  },
  folhaDados: { flex: 1, minWidth: 0, paddingHorizontal: 36 },
  folhaValor: { gap: 14, paddingBottom: 24 },
  folhaValorLarga: { width: 440 },
  espaco: { flex: 1 },

  grupo: { gap: 8 },
  linhaPendente: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  rotuloPendente: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted },

  linhaData: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 12 },
  campoData: { flexGrow: 1, flexBasis: 220 },
  // Alinha os atalhos com o campo (rótulo de ~21 dp + 8 dp de espaço acima dele; campo de 56 e botão de 52).
  atalhosData: { flexDirection: 'row', gap: 12, paddingTop: 31 },

  resumo: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    paddingVertical: 16, paddingHorizontal: 20,
    backgroundColor: colors.summaryBg, borderWidth: 1, borderColor: colors.summaryBorder, borderRadius: radius.filter,
  },
  circuloResumo: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.summaryBorder, alignItems: 'center', justifyContent: 'center',
  },
  textosResumo: { flex: 1, gap: 2 },
  rotuloResumo: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted },
  textoResumo: { fontFamily: fonts.semibold, fontSize: 19, color: colors.ink, fontVariant: ['tabular-nums'] },
  forte: { fontFamily: fonts.heavy },

  erroValor: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6 },
  textoErroValor: { flex: 1, fontFamily: fonts.bold, fontSize: 16, color: colors.error },
  salvar: { marginTop: 'auto', paddingTop: 4, gap: 8 },
  motivo: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted, textAlign: 'center' },

  saldo: {
    alignSelf: 'stretch', marginTop: 12,
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    backgroundColor: colors.tint, borderRadius: radius.sheet, paddingVertical: 16, paddingHorizontal: 22,
  },
  rotuloSaldo: { fontFamily: fonts.semibold, fontSize: 17, color: colors.action },
  valorSaldo: { fontFamily: fonts.heavy, fontSize: 22, color: colors.ink, fontVariant: ['tabular-nums'] },
});
