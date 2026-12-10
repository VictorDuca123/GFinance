import { useLocalSearchParams } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text } from 'react-native';
import { useVoltar } from '../../src/components/BackButton';
import { CampoObservacao } from '../../src/components/CampoObservacao';
import { FornecedorPicker } from '../../src/components/FornecedorPicker';
import { CampoData } from '../../src/components/MiniCalendario';
import { aplicarTecla, Tecla } from '../../src/components/NumericKeypad';
import { Chip } from '../../src/components/PecasOpcaoC';
import { FaseEnvio, SaveConfirmation } from '../../src/components/SaveConfirmation';
import { estiloResumoForte, LinhaResumo, TelaDeValor } from '../../src/components/TelaDeValor';
import { useChaveIdempotencia } from '../../src/hooks/useChaveIdempotencia';
import { apagarRascunho, useRascunho } from '../../src/hooks/useRascunho';
import { useResponsavelDaOperacao } from '../../src/hooks/useResponsavelDaOperacao';
import { fornecedoresApi, saidasApi } from '../../src/services/api';
import { CAMPOS_SAIDA, errosDoFormulario } from '../../src/services/contrato';
import { errosDeCampo, foiFalhaDeRede } from '../../src/services/http';
import { cor, fonte } from '../../src/theme/opcaoC';
import { Fornecedor, ID, Responsavel } from '../../src/types';
import { formatCurrency, formatCurrencyCurto, parseMoney, quandoFoi, todayISO } from '../../src/utils/format';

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


interface RascunhoSaida {
  fornecedorId: ID | null; descricao: string; valorTxt: string; dataISO: string; tocouValor: boolean;
}

function NovaSaidaScreen() {
  const voltar = useVoltar();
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
  // Observação: aparece ao tocar em "+ Observação" (ou já aberta, se houver texto do rascunho).
  const [verObservacao, setVerObservacao] = useState(false);
  const listaDeFornecedores = useRef<{ abrir: () => void }>(null);
  const mostrarObservacao = verObservacao || !!descricao;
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

  // Quanto já foi pago a este fornecedor no mês (soma das saídas do mês). null enquanto carrega ou se falhar.
  const [pagoNoMes, setPagoNoMes] = useState<number | null>(null);
  useEffect(() => {
    let ativo = true;
    if (!fornecedor) return;
    const hoje = todayISO();
    saidasApi.listar({ dataInicio: `${hoje.slice(0, 8)}01`, dataFim: hoje })
      .then((lista) => {
        if (!ativo) return;
        setPagoNoMes(lista.filter((x) => x.fornecedorId === fornecedor.id).reduce((t, x) => t + x.valor, 0));
      })
      .catch(() => { if (ativo) setPagoNoMes(null); });
    return () => { ativo = false; };
  }, [fornecedor]);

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

  function registrarOutra() {
    setEnvio(null);
    setFornecedor(null);
    setValorTxt('');
    setTocouValor(false);
    setDataISO(todayISO());
    setDescricao('');
    setVerObservacao(false);
    setErrosServidor({});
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

  const nomeFornecedor = fornecedor?.nome ?? 'o fornecedor';
  const errosDosDados = [errosServidor.fornecedor, errosServidor.data].filter(Boolean) as string[];

  return (
    <TelaDeValor
      titulo="Saída"
      fundo={cor.saiuFundo}
      rotuloValor={fornecedor ? 'Você vai pagar' : 'Escolha o fornecedor'}
      corValor={cor.saiuTexto}
      valorTxt={valorTxt}
      onRotuloPress={fornecedor ? undefined : () => listaDeFornecedores.current?.abrir()}
      dicaRotulo="Abre a lista de fornecedores"
      erroValor={faltaValor ? 'Informe o valor pago.' : errosServidor.valor}
      chips={(
        <>
          <FornecedorPicker
            aparencia="chip"
            controle={listaDeFornecedores}
            selecionado={fornecedor}
            onSelect={(f) => { setFornecedor(f); limparErro('fornecedor'); }}
            erro={errosServidor.fornecedor}
          />
          <CampoData aparencia="chip" rotulo="Data" valor={dataISO} onChange={escolherData} erro={errosServidor.data} />
        </>
      )}
      chipsOpcionais={!mostrarObservacao && (
        <Chip fundo="rgba(255,255,255,0.6)" rotulo="+ Observação" onPress={() => setVerObservacao(true)} />
      )}
      resumo={(
        <>
          {errosDosDados.map((e) => <Text key={e} style={styles.erro} accessibilityRole="alert">{e}</Text>)}
          {fornecedor && pagoNoMes !== null && (
            pagoNoMes > 0 ? (
              <LinhaResumo rotuloAcessivel={`Já pagou ${formatCurrency(pagoNoMes)} a ${nomeFornecedor} este mês`}>
                Já pagou <Text style={estiloResumoForte}>{formatCurrencyCurto(pagoNoMes)}</Text> a ele este mês
              </LinhaResumo>
            ) : (
              <LinhaResumo rotuloAcessivel={`Nenhum pagamento a ${nomeFornecedor} este mês`}>Nenhum pagamento a ele este mês</LinhaResumo>
            )
          )}
        </>
      )}
      extra={mostrarObservacao && (
        <CampoObservacao
          valor={descricao}
          onChange={(t) => { setDescricao(t); limparErro('observacao'); }}
          erro={errosServidor.observacao}
          placeholder="Ex.: pagamento parcial"
          focar={!descricao}
        />
      )}
      onTecla={tecla}
      onLimpar={() => { setValorTxt(''); limparErro('valor'); }}
      botao={{
        rotulo: valorValido && valor ? `Salvar saída de ${formatCurrencyCurto(valor)}` : 'Salvar saída',
        fundo: cor.saiuTexto,
        onPress: salvar, desabilitado: !podeSalvar, carregando: identificando,
        dica: motivoDesabilitado ?? 'Pergunta quem está fazendo e depois salva',
      }}
      motivo={motivoDesabilitado}
      escondido={!!envio}
      sobreposicao={envio && (
        <SaveConfirmation
          fase={envio.fase}
          tituloOk="Saída salva"
          fundo={cor.saiuFundo}
          resumo={`${formatCurrencyCurto(envio.valor)} para ${envio.fornecedor.nome}`}
          detalhe={`por ${envio.responsavel.nome}, ${quandoFoi(envio.data)}`}
          onOutra={registrarOutra}
          erro={envio.erro}
          onConcluir={voltar}
          onVoltar={() => setEnvio(null)}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  erro: { fontFamily: fonte.textoSemi, fontSize: 15, color: cor.negativo, textAlign: 'center' },
});

export default NovaSaidaScreen;
