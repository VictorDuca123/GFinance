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
import { FormField } from '../../src/components/FormField';
import { CampoData, ontemISO } from '../../src/components/MiniCalendario';
import { FornecedorPicker } from '../../src/components/FornecedorPicker';
import { FundoMusgo } from '../../src/components/FundoMusgo';
import { IconWarning } from '../../src/components/icons';
import { aplicarTecla, NumericKeypad, Tecla, ValueDisplay } from '../../src/components/NumericKeypad';
import { FaseEnvio, SaveConfirmation } from '../../src/components/SaveConfirmation';
import { colors, fonts, gutter, radius, shadow } from '../../src/constants/theme';
import { useChaveIdempotencia } from '../../src/hooks/useChaveIdempotencia';
import { apagarRascunho, useRascunho } from '../../src/hooks/useRascunho';
import { useResponsavelDaOperacao } from '../../src/hooks/useResponsavelDaOperacao';
import { fornecedoresApi, saidasApi } from '../../src/services/api';
import { CAMPOS_SAIDA, errosDoFormulario } from '../../src/services/contrato';
import { errosDeCampo, foiFalhaDeRede } from '../../src/services/http';
import { Fornecedor, ID, Responsavel } from '../../src/types';
import { formatCurrency, formatDate, parseMoney, todayISO } from '../../src/utils/format';
import { EntradaPorCirculo } from '../../src/components/EntradaPorCirculo';

/*
 * Registrar saída (canvas, tela 9) = registrar um valor pago a um fornecedor cadastrado em Pagamentos.
 * Envia supplierId (campo novo, pedido à Pessoa A). "A pagar" do canvas fica de fora: não existe valor
 * devido a fornecedor na API.
 */

type CampoForm = (typeof CAMPOS_SAIDA)[keyof typeof CAMPOS_SAIDA];

interface Envio {
  fase: FaseEnvio;
  fornecedor: Fornecedor;
  descricao: string;
  valor: number;
  data: string; // ISO
  responsavel: Responsavel;
  erro?: string;
}


const LARGURA_DUAS_COLUNAS = 1000;

interface RascunhoSaida {
  fornecedorId: ID | null; descricao: string; valorTxt: string; dataISO: string; tocouValor: boolean;
}

function NovaSaidaScreenConteudo() {
  const voltar = useVoltar();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const largo = width >= LARGURA_DUAS_COLUNAS;
  const margem = largo ? gutter.wide : width >= 600 ? gutter.medium : gutter.narrow;
  const { consumirResponsavel } = useResponsavelDaOperacao('Registrar saída');
  const idempotencia = useChaveIdempotencia();

  const [fornecedor, setFornecedor] = useState<Fornecedor | null>(null);
  // Aberta pelo detalhe do fornecedor: já vem com ele escolhido. Se falhar, a pessoa escolhe na lista.
  const { fornecedorId } = useLocalSearchParams<{ fornecedorId?: string }>();
  useEffect(() => {
    if (fornecedorId) fornecedoresApi.obter(Number(fornecedorId)).then(setFornecedor).catch(() => undefined);
  }, [fornecedorId]);
  const [descricao, setDescricao] = useState('');
  const [valorTxt, setValorTxt] = useState('');
  const [tocouValor, setTocouValor] = useState(false);
  const [dataISO, setDataISO] = useState(todayISO()); // aaaa-mm-dd, como vai para a API
  const [identificando, setIdentificando] = useState(false);
  const [envio, setEnvio] = useState<Envio | null>(null);
  // Erros que o servidor apontou em cada campo; somem quando a pessoa mexe no campo.
  const [errosServidor, setErrosServidor] = useState<Partial<Record<CampoForm, string>>>({});
  const limparErro = (c: CampoForm) => errosServidor[c] && setErrosServidor((e) => ({ ...e, [c]: undefined }));
  const escolherData = (iso: string) => { setDataISO(iso); limparErro('data'); };

  // Rascunho: se o iOS fechar o app em segundo plano, o formulário volta como estava.
  useRascunho<RascunhoSaida>('rascunho.saida', {
    dados: envio === null && (fornecedor || valorTxt || descricao.trim())
      ? { fornecedorId: fornecedor?.id ?? null, descricao, valorTxt, dataISO, tocouValor }
      : null,
    podeRestaurar: !fornecedorId,
    restaurar: (r) => {
      setDescricao(r.descricao);
      setValorTxt(r.valorTxt);
      setDataISO(r.dataISO);
      setTocouValor(r.tocouValor);
      if (r.fornecedorId !== null) fornecedoresApi.obter(r.fornecedorId).then(setFornecedor).catch(() => undefined);
    },
  });

  const hoje = todayISO();
  const ontem = ontemISO();
  const valor = parseMoney(valorTxt);
  const valorValido = valor !== null && valor > 0;
  const podeSalvar = !!fornecedor && valorValido;

  // Mesma regra da entrada: o erro do valor acende pelo que foi digitado, não enquanto se digita "0,".
  const digitandoZero = /^0(,0?)?$/.test(valorTxt);
  const faltaValor = !valorValido && (valorTxt === '' ? tocouValor : !digitandoZero);
  const motivoDesabilitado = podeSalvar ? null
    : !fornecedor && !valorValido ? 'Para salvar, escolha o fornecedor e informe o valor.'
    : !fornecedor ? 'Para salvar, escolha o fornecedor.'
    : 'Para salvar, informe o valor.';

  function tecla(t: Tecla) {
    setTocouValor(true);
    limparErro('valor');
    setValorTxt((v) => aplicarTecla(v, t));
  }

  async function salvar() {
    const data = dataISO;
    if (!podeSalvar || !fornecedor || valor === null || !data) return;

    setIdentificando(true);
    const responsavel = await consumirResponsavel();
    setIdentificando(false);
    if (!responsavel) return; // cancelou: nada foi enviado e o formulário continua preenchido

    // Escolheu o nome: envia na hora. Gravações nunca são repetidas automaticamente (RF14).
    const pedido: Envio = { fase: 'enviando', fornecedor, descricao: descricao.trim(), valor, data, responsavel };
    setEnvio(pedido);
    // Mesmos dados depois de falha de rede = mesma operação = mesma Idempotency-Key (o servidor não duplica).
    const chave = idempotencia.chavePara(JSON.stringify([fornecedor.id, valor, data, pedido.descricao]));
    try {
      const salvo = await saidasApi.criar(
        { fornecedorId: fornecedor.id, descricao: pedido.descricao, valor: pedido.valor, data: pedido.data },
        responsavel.id,
        chave,
      );
      setEnvio({ ...pedido, valor: salvo.valor, data: salvo.data, fase: 'ok' });
      apagarRascunho('rascunho.saida');
      AccessibilityInfo.announceForAccessibility('Saída registrada com sucesso');
    } catch (e) {
      if (foiFalhaDeRede(e)) idempotencia.falhouPorRede();
      // Erro de um campo específico: volta ao formulário e mostra a mensagem junto do campo.
      const porCampo = errosDoFormulario(errosDeCampo(e), CAMPOS_SAIDA);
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

  const folhaDados = (
    <View style={[styles.folha, largo && styles.folhaDados]}>
      <View style={styles.grupo}>
        <FornecedorPicker
          selecionado={fornecedor}
          onSelect={(f) => { setFornecedor(f); limparErro('fornecedor'); }}
          erro={errosServidor.fornecedor}
        />
        {fornecedor && (
          <View style={styles.linhaPago} accessible accessibilityLabel={`Já pago a este fornecedor: ${formatCurrency(fornecedor.totalPago)}`}>
            <Text style={styles.rotuloPago}>Já pago a este fornecedor</Text>
            {fornecedor.totalPago > 0
              ? <Badge tipo="pago" valor={fornecedor.totalPago} />
              : <Badge tipo="neutro" texto="Nenhuma saída ainda" />}
          </View>
        )}
      </View>

      <View style={styles.linhaData}>
        <View style={styles.campoData}>
          {/* Mini calendário suspenso (canvas, tela 16). */}
          <CampoData rotulo="Data" valor={dataISO} onChange={escolherData} erro={errosServidor.data} />
        </View>
        <View style={styles.atalhosData}>
          <Button label="Hoje" tom="vermelho" variant={dataISO === hoje ? 'primary' : 'outline'} compact selected={dataISO === hoje} onPress={() => escolherData(hoje)} />
          <Button label="Ontem" tom="vermelho" variant={dataISO === ontem ? 'primary' : 'outline'} compact selected={dataISO === ontem} onPress={() => escolherData(ontem)} />
        </View>
      </View>

      <FormField
        label="Observação (opcional)"
        value={descricao}
        onChangeText={(t) => { setDescricao(t); limparErro('observacao'); }}
        placeholder="Ex.: pagamento parcial"
        maxLength={255}
        multiline
        minHeight={72}
        error={errosServidor.observacao}
      />

      {largo && <View style={styles.espaco} />}
      {largo && <Button label="Cancelar" variant="ghost" onPress={voltar} />}
    </View>
  );

  const folhaValor = (
    <View style={[styles.folha, styles.folhaValor, largo && styles.folhaValorLarga]}>
      <ValueDisplay rotulo="Valor pago" valor={valorTxt} ativo erro={faltaValor || !!errosServidor.valor} />
      {(faltaValor || !!errosServidor.valor) && (
        <View style={styles.erroValor} accessibilityRole="alert" accessibilityLiveRegion="polite">
          <IconWarning size={20} color={colors.error} strokeWidth={2.2} />
          <Text style={styles.textoErroValor}>{faltaValor ? 'Informe o valor pago.' : errosServidor.valor}</Text>
        </View>
      )}

      <NumericKeypad onTecla={tecla} onLimpar={() => { setValorTxt(''); limparErro('valor'); }} />

      <View style={styles.salvar}>
        <Button
          label="Salvar saída"
          tom="vermelho"
          onPress={salvar}
          loading={identificando}
          disabled={!podeSalvar}
          hint={motivoDesabilitado ?? 'Pergunta quem está fazendo e depois salva'}
          elevated
        />
        {!!motivoDesabilitado && <Text style={styles.motivo}>{motivoDesabilitado}</Text>}
      </View>
      {!largo && <Button label="Cancelar" variant="ghost" onPress={voltar} />}
    </View>
  );

  return (
    // KeyboardAvoidingView: no Android de ponta a ponta o teclado não encolhe a tela sozinho.
    <KeyboardAvoidingView style={styles.tela} behavior="padding">
      <Stack.Screen options={{ headerShown: false, title: 'Registrar saída' }} />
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
          <Text style={styles.titulo} accessibilityRole="header">Registrar saída</Text>
        </View>

        <View style={[styles.folhas, largo && styles.folhasLado]}>
          {folhaDados}
          {folhaValor}
        </View>
      </ScrollView>

      {envio && (
        <SaveConfirmation
          fase={envio.fase}
          tituloOk="Registro de saída concluído com sucesso"
          resumo={`${formatCurrency(envio.valor)} para ${envio.fornecedor.nome}`}
          detalhe={`${envio.fase === 'ok' ? 'Registrado' : 'Feito'} por ${envio.responsavel.nome} · ${formatDate(envio.data)}`}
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
  linhaPago: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  rotuloPago: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted },
  linhaData: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 12 },
  campoData: { flexGrow: 1, flexBasis: 220 },
  // Alinha os atalhos com o campo (rótulo de ~21 dp + 8 dp acima dele; campo de 56 e botão de 52).
  atalhosData: { flexDirection: 'row', gap: 12, paddingTop: 31 },

  erroValor: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6 },
  textoErroValor: { flex: 1, fontFamily: fonts.bold, fontSize: 16, color: colors.error },
  salvar: { marginTop: 'auto', paddingTop: 4, gap: 8 },
  motivo: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted, textAlign: 'center' },
});

/** Aberta pela transição em círculo da tela inicial: fade de entrada e de saída por cima do fundo musgo. */
export default function NovaSaidaScreen() {
  return (
    <EntradaPorCirculo>
      <NovaSaidaScreenConteudo />
    </EntradaPorCirculo>
  );
}
