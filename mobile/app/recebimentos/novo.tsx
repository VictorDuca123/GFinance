import { Stack, useLocalSearchParams } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useEffect, useState } from 'react';
import {
  AccessibilityInfo, KeyboardAvoidingView, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton, useVoltar } from '../../src/components/BackButton';
import { Button } from '../../src/components/Button';
import { ClientePicker } from '../../src/components/ClientePicker';
import { FormField } from '../../src/components/FormField';
import { CampoData, ontemISO } from '../../src/components/MiniCalendario';
import { FundoMusgo } from '../../src/components/FundoMusgo';
import { IconCash, IconCheck, IconPix, IconReceipt, IconWarning } from '../../src/components/icons';
import { aplicarTecla, NumericKeypad, Tecla, ValueDisplay } from '../../src/components/NumericKeypad';
import { FaseEnvio, SaveConfirmation } from '../../src/components/SaveConfirmation';
import { colors, fonts, gutter, radius, shadow } from '../../src/constants/theme';
import { useChaveIdempotencia } from '../../src/hooks/useChaveIdempotencia';
import { apagarRascunho, useRascunho } from '../../src/hooks/useRascunho';
import { useResponsavelDaOperacao } from '../../src/hooks/useResponsavelDaOperacao';
import { clientesApi, recebimentosApi } from '../../src/services/api';
import { CAMPOS_RECEBIMENTO, errosDoFormulario } from '../../src/services/contrato';
import { errosDeCampo, foiFalhaDeRede } from '../../src/services/http';
import { Cliente, FormaPagamento, ID, Responsavel } from '../../src/types';
import { formatCurrency, formatDate, parseMoney, todayISO } from '../../src/utils/format';
import { EntradaPorCirculo } from '../../src/components/EntradaPorCirculo';

type Campo = 'recebido' | 'pendente';
type CampoForm = (typeof CAMPOS_RECEBIMENTO)[keyof typeof CAMPOS_RECEBIMENTO];

interface Envio {
  fase: FaseEnvio;
  cliente: Cliente;
  valor: number;
  /** Quanto o cliente passou a dever nesta entrada. */
  pendente: number;
  data: string; // ISO
  info: string;
  formaPagamento: FormaPagamento | null;
  responsavel: Responsavel;
  /** Pendente atualizado vindo do servidor; null se não foi possível consultar. */
  saldo?: number | null;
  erro?: string;
}

const arred = (n: number) => Math.round(n * 100) / 100;

const LARGURA_DUAS_COLUNAS = 1000;

function resumoDoEnvio(e: Envio) {
  const partes = [];
  if (e.valor > 0) partes.push(`${formatCurrency(e.valor)} recebido`);
  if (e.pendente > 0) partes.push(`${formatCurrency(e.pendente)} pendente`);
  const forma = e.formaPagamento === 'pix' ? ' (Pix)' : e.formaPagamento === 'dinheiro' ? ' (dinheiro)' : '';
  return `${partes.join(' + ')}${forma} de ${e.cliente.nome}`;
}

interface RascunhoRecebimento {
  clienteId: ID | null; campo: Campo; valorTxt: string; pendenteTxt: string; dataISO: string; info: string; tocouValor: boolean;
  formaPagamento?: FormaPagamento | null;
}

function NovoRecebimentoScreenConteudo() {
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
  const [dataISO, setDataISO] = useState(todayISO()); // aaaa-mm-dd, como vai para a API
  const [info, setInfo] = useState('');
  // Pix ou dinheiro: só para registro e opcional. Tocar de novo na escolhida desmarca.
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento | null>(null);
  const alternarForma = (f: FormaPagamento) => setFormaPagamento((atual) => (atual === f ? null : f));
  const [identificando, setIdentificando] = useState(false);
  const [envio, setEnvio] = useState<Envio | null>(null);
  // Erros que o servidor apontou em cada campo; somem quando a pessoa mexe no campo.
  const [errosServidor, setErrosServidor] = useState<Partial<Record<CampoForm, string>>>({});
  const limparErro = (c: CampoForm) => errosServidor[c] && setErrosServidor((e) => ({ ...e, [c]: undefined }));
  const escolherData = (iso: string) => { setDataISO(iso); limparErro('data'); };

  // Rascunho: se o iOS fechar o app em segundo plano, o formulário volta como estava.
  useRascunho<RascunhoRecebimento>('rascunho.recebimento', {
    dados: envio === null && (cliente || valorTxt || pendenteTxt || info.trim())
      ? { clienteId: cliente?.id ?? null, campo, valorTxt, pendenteTxt, dataISO, info, tocouValor, formaPagamento }
      : null,
    podeRestaurar: !clienteId,
    restaurar: (r) => {
      setCampo(r.campo);
      setValorTxt(r.valorTxt);
      setPendenteTxt(r.pendenteTxt);
      setDataISO(r.dataISO);
      setInfo(r.info);
      setTocouValor(r.tocouValor);
      setFormaPagamento(r.formaPagamento ?? null);
      // O cliente vem do servidor de novo (o pendente pode ter mudado). Se falhar, a pessoa escolhe de novo.
      if (r.clienteId !== null) clientesApi.obter(r.clienteId).then(setCliente).catch(() => undefined);
    },
  });

  useEffect(() => {
    if (clienteId) {
      // Se falhar, a pessoa escolhe o cliente manualmente.
      clientesApi.obter(Number(clienteId)).then(setCliente).catch(() => undefined);
    }
  }, [clienteId]);

  const hoje = todayISO();
  const ontem = ontemISO();
  const pendenteAtual = cliente?.valorPendente ?? 0;

  // Os dois mostradores são independentes e começam em zero:
  // "Valor recebido" é o que o cliente pagou agora; "Valor pendente" é o que ele passou a dever hoje.
  // Só para mostrar: quem calcula o pendente oficial é o servidor.
  const valor = valorTxt === '' ? 0 : parseMoney(valorTxt);
  const pendente = pendenteTxt === '' ? 0 : parseMoney(pendenteTxt);
  const algumValor = valor !== null && pendente !== null && (valor > 0 || pendente > 0);
  // Regra (igual à do servidor): o recebido abate só a dívida que já existia;
  // o pendente lançado entra inteiro e só cai nas próximas entradas.
  const dividaAoVivo = arred(Math.max(pendenteAtual - (valor ?? 0), 0) + (pendente ?? 0));
  const pendenteDepois = cliente && algumValor ? dividaAoVivo : null;

  const podeSalvar = !!cliente && algumValor;

  // O erro só acende depois que a pessoa mexeu no teclado e apagou tudo (os dois em zero).
  const faltaValor = tocouValor && !algumValor && !/^0(,0?)?$/.test(campo === 'recebido' ? valorTxt : pendenteTxt);
  const motivoDesabilitado = podeSalvar ? null
    : !cliente && !algumValor ? 'Para salvar, escolha o cliente e informe um valor.'
    : !cliente ? 'Para salvar, escolha o cliente.'
    : 'Para salvar, informe o valor recebido ou o pendente.';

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

  // Trocar de mostrador: o teclado passa a editar o outro; o que já foi digitado fica.
  function editar(novo: Campo) {
    if (novo !== campo) setCampo(novo);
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
    const data = dataISO;
    if (!podeSalvar || !cliente || valor === null || pendente === null || !data) return;

    setIdentificando(true);
    const responsavel = await consumirResponsavel();
    setIdentificando(false);
    if (!responsavel) return; // cancelou: nada foi enviado e o formulário continua preenchido

    // Escolheu o nome: envia na hora. Gravações nunca são repetidas automaticamente (RF14).
    const pedido: Envio = { fase: 'enviando', cliente, valor, pendente, data, info: info.trim(), formaPagamento, responsavel };
    setEnvio(pedido);
    // Mesmos dados depois de falha de rede = mesma operação = mesma Idempotency-Key (o servidor não duplica).
    const chave = idempotencia.chavePara(JSON.stringify([cliente.id, valor, pendente, data, pedido.info, formaPagamento]));
    try {
      const salvo = await recebimentosApi.criar(
        {
          clienteId: pedido.cliente.id, valor: pedido.valor, pendente: pedido.pendente,
          data: pedido.data, informacoesAdicionais: pedido.info, formaPagamento: pedido.formaPagamento,
        },
        pedido.responsavel.id,
        chave,
      );
      // O saldo vem do servidor; se a consulta falhar, não mostramos número.
      const saldo = await clientesApi.obter(pedido.cliente.id).then((c) => c.valorPendente).catch(() => null);
      setEnvio({ ...pedido, valor: salvo.valor, pendente: salvo.pendenteLancado, data: salvo.data, saldo, fase: 'ok' });
      apagarRascunho('rascunho.recebimento');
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
        <ClientePicker selecionado={cliente} onSelect={trocarCliente} erro={errosServidor.cliente}
          pendente={cliente ? dividaAoVivo : null} />
      </View>

      <View style={styles.linhaData}>
        <View style={styles.campoData}>
          {/* Mini calendário suspenso (canvas, tela 16). */}
          <CampoData rotulo="Data" valor={dataISO} onChange={escolherData} erro={errosServidor.data} />
        </View>
        <View style={styles.atalhosData}>
          <Button label="Hoje" variant={dataISO === hoje ? 'primary' : 'outline'} compact selected={dataISO === hoje} onPress={() => escolherData(hoje)} />
          <Button label="Ontem" variant={dataISO === ontem ? 'primary' : 'outline'} compact selected={dataISO === ontem} onPress={() => escolherData(ontem)} />
        </View>
      </View>

      <View style={styles.grupoForma}>
        <Text style={styles.rotuloForma} nativeID="rotulo-forma">Forma de pagamento (opcional)</Text>
        <View style={styles.formas} accessibilityRole="radiogroup" accessibilityLabelledBy="rotulo-forma">
          <Button
            label="Pix" compact icon={(cor) => <IconPix size={20} color={cor} />}
            variant={formaPagamento === 'pix' ? 'primary' : 'outline'} selected={formaPagamento === 'pix'}
            onPress={() => alternarForma('pix')}
          />
          <Button
            label="Dinheiro" compact icon={(cor) => <IconCash size={20} color={cor} />}
            variant={formaPagamento === 'dinheiro' ? 'primary' : 'outline'} selected={formaPagamento === 'dinheiro'}
            onPress={() => alternarForma('dinheiro')}
          />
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

      {pendenteDepois !== null && (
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
        valor={valorTxt}
        ativo={campo === 'recebido'}
        erro={(faltaValor || !!errosServidor.valor) && campo === 'recebido'}
        onPress={() => editar('recebido')}
      />
      <ValueDisplay
        rotulo="Valor pendente"
        valor={pendenteTxt}
        ativo={campo === 'pendente'}
        erro={faltaValor && campo === 'pendente'}
        onPress={() => editar('pendente')}
      />

      {(faltaValor || !!errosServidor.valor) && (
        <View style={styles.erroValor} accessibilityRole="alert" accessibilityLiveRegion="polite">
          <IconWarning size={20} color={colors.error} strokeWidth={2.2} />
          <Text style={styles.textoErroValor}>
            {!faltaValor ? errosServidor.valor : 'Informe o valor recebido ou o valor pendente.'}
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
      <FundoMusgo />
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
          resumo={resumoDoEnvio(envio)}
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
  folhaDados: { flex: 1, minWidth: 380, paddingHorizontal: 36 },
  folhaValor: { gap: 14, paddingBottom: 24 },
  // Com pouco espaço (iPad Pro em pé), o valor cede até 360 para os dados não ficarem espremidos.
  folhaValorLarga: { width: 440, flexShrink: 1, minWidth: 360 },
  espaco: { flex: 1 },

  grupo: { gap: 8 },

  linhaData: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 12 },
  campoData: { flexGrow: 1, flexBasis: 220 },
  // Alinha os atalhos com o campo (rótulo de ~21 dp + 8 dp de espaço acima dele; campo de 56 e botão de 52).
  atalhosData: { flexDirection: 'row', gap: 12, paddingTop: 31 },
  grupoForma: { gap: 8 },
  rotuloForma: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted },
  formas: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },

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

/** Aberta pela transição em círculo da tela inicial: fade de entrada e de saída por cima do fundo musgo. */
export default function NovoRecebimentoScreen() {
  return (
    <EntradaPorCirculo>
      <NovoRecebimentoScreenConteudo />
    </EntradaPorCirculo>
  );
}
