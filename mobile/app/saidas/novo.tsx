import { Stack } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useState } from 'react';
import {
  AccessibilityInfo, KeyboardAvoidingView, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton, useVoltar } from '../../src/components/BackButton';
import { Button } from '../../src/components/Button';
import { FormField } from '../../src/components/FormField';
import { GradientBackground } from '../../src/components/GradientBackground';
import { IconWarning } from '../../src/components/icons';
import { aplicarTecla, NumericKeypad, Tecla, ValueDisplay } from '../../src/components/NumericKeypad';
import { FaseEnvio, SaveConfirmation } from '../../src/components/SaveConfirmation';
import { colors, fonts, gutter, radius, shadow } from '../../src/constants/theme';
import { useResponsavelDaOperacao } from '../../src/hooks/useResponsavelDaOperacao';
import { saidasApi } from '../../src/services/api';
import { Responsavel } from '../../src/types';
import { dateBRToISO, formatCurrency, formatDate, maskDate, parseMoney, todayISO } from '../../src/utils/format';

/*
 * Registrar saída (canvas, tela 9). O canvas mostra fornecedor e "a pagar", mas a API de saída
 * só guarda descrição, valor e data; por isso o primeiro campo é a descrição da despesa.
 */

interface Envio {
  fase: FaseEnvio;
  descricao: string;
  valor: number;
  data: string; // ISO
  responsavel: Responsavel;
  erro?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
function ontemBR(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1); // data local do tablet
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

const LARGURA_DUAS_COLUNAS = 1000;

export default function NovaSaidaScreen() {
  const voltar = useVoltar();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const largo = width >= LARGURA_DUAS_COLUNAS;
  const margem = largo ? gutter.wide : width >= 600 ? gutter.medium : gutter.narrow;
  const { consumirResponsavel } = useResponsavelDaOperacao('Registrar saída');

  const [descricao, setDescricao] = useState('');
  const [valorTxt, setValorTxt] = useState('');
  const [tocouValor, setTocouValor] = useState(false);
  const [dataTxt, setDataTxt] = useState(formatDate(todayISO()));
  const [erroData, setErroData] = useState<string | null>(null);
  const [identificando, setIdentificando] = useState(false);
  const [envio, setEnvio] = useState<Envio | null>(null);

  const hoje = formatDate(todayISO());
  const ontem = ontemBR();
  const valor = parseMoney(valorTxt);
  const valorValido = valor !== null && valor > 0;
  const temDescricao = !!descricao.trim();
  const podeSalvar = temDescricao && valorValido;

  // Mesma regra da entrada: o erro do valor acende pelo que foi digitado, não enquanto se digita "0,".
  const digitandoZero = /^0(,0?)?$/.test(valorTxt);
  const faltaValor = !valorValido && (valorTxt === '' ? tocouValor : !digitandoZero);
  const motivoDesabilitado = podeSalvar ? null
    : !temDescricao && !valorValido ? 'Para salvar, informe a descrição e o valor.'
    : !temDescricao ? 'Para salvar, informe a descrição.'
    : 'Para salvar, informe o valor.';

  function tecla(t: Tecla) {
    setTocouValor(true);
    setValorTxt((v) => aplicarTecla(v, t));
  }

  async function salvar() {
    const data = dateBRToISO(dataTxt);
    setErroData(data ? null : 'Informe uma data válida (dd/mm/aaaa).');
    if (!podeSalvar || valor === null || !data) return;

    setIdentificando(true);
    const responsavel = await consumirResponsavel();
    setIdentificando(false);
    if (!responsavel) return; // cancelou: nada foi enviado e o formulário continua preenchido

    // Escolheu o nome: envia na hora. Gravações nunca são repetidas automaticamente (RF14).
    const pedido: Envio = { fase: 'enviando', descricao: descricao.trim(), valor, data, responsavel };
    setEnvio(pedido);
    try {
      const salvo = await saidasApi.criar({ descricao: pedido.descricao, valor: pedido.valor, data: pedido.data }, responsavel.id);
      setEnvio({ ...pedido, descricao: salvo.descricao, valor: salvo.valor, data: salvo.data, fase: 'ok' });
      AccessibilityInfo.announceForAccessibility('Saída registrada com sucesso');
    } catch (e) {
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
      <FormField
        label="Descrição da despesa"
        value={descricao}
        onChangeText={setDescricao}
        placeholder="Ex.: conta de luz"
        maxLength={255}
      />

      <View style={styles.linhaData}>
        <View style={styles.campoData}>
          <FormField
            label="Data"
            value={dataTxt}
            onChangeText={(t) => {
              setDataTxt(maskDate(t));
              if (erroData) setErroData(null);
            }}
            placeholder="dd/mm/aaaa"
            keyboardType="numeric"
            maxLength={10}
            error={erroData}
          />
        </View>
        <View style={styles.atalhosData}>
          <Button label="Hoje" tom="vermelho" variant={dataTxt === hoje ? 'primary' : 'outline'} compact selected={dataTxt === hoje} onPress={() => setDataTxt(hoje)} />
          <Button label="Ontem" tom="vermelho" variant={dataTxt === ontem ? 'primary' : 'outline'} compact selected={dataTxt === ontem} onPress={() => setDataTxt(ontem)} />
        </View>
      </View>

      {largo && <View style={styles.espaco} />}
      {largo && <Button label="Cancelar" variant="ghost" onPress={voltar} />}
    </View>
  );

  const folhaValor = (
    <View style={[styles.folha, styles.folhaValor, largo && styles.folhaValorLarga]}>
      <ValueDisplay rotulo="Valor pago" valor={valorTxt} ativo erro={faltaValor} />
      {faltaValor && (
        <View style={styles.erroValor} accessibilityRole="alert" accessibilityLiveRegion="polite">
          <IconWarning size={20} color={colors.error} strokeWidth={2.2} />
          <Text style={styles.textoErroValor}>Informe o valor pago.</Text>
        </View>
      )}

      <NumericKeypad onTecla={tecla} onLimpar={() => setValorTxt('')} />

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
          resumo={`${formatCurrency(envio.valor)} · ${envio.descricao}`}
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
  folhaDados: { flex: 1, minWidth: 0, paddingHorizontal: 36 },
  folhaValor: { gap: 14, paddingBottom: 24 },
  folhaValorLarga: { width: 440 },
  espaco: { flex: 1 },

  linhaData: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 12 },
  campoData: { flexGrow: 1, flexBasis: 220 },
  // Alinha os atalhos com o campo (rótulo de ~21 dp + 8 dp acima dele; campo de 56 e botão de 52).
  atalhosData: { flexDirection: 'row', gap: 12, paddingTop: 31 },

  erroValor: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6 },
  textoErroValor: { flex: 1, fontFamily: fonts.bold, fontSize: 16, color: colors.error },
  salvar: { marginTop: 'auto', paddingTop: 4, gap: 8 },
  motivo: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted, textAlign: 'center' },
});
