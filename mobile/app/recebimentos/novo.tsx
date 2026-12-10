import { useLocalSearchParams } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { useVoltar } from '../../src/components/BackButton';
import { CampoObservacao } from '../../src/components/CampoObservacao';
import { ClientePicker } from '../../src/components/ClientePicker';
import { IconCash, IconPix } from '../../src/components/icons';
import { CampoData } from '../../src/components/MiniCalendario';
import { aplicarTecla, Tecla } from '../../src/components/NumericKeypad';
import { Chip } from '../../src/components/PecasOpcaoC';
import { FaseEnvio, SaveConfirmation } from '../../src/components/SaveConfirmation';
import { estiloResumoForte, LinhaResumo, TelaDeValor } from '../../src/components/TelaDeValor';
import { useChaveIdempotencia } from '../../src/hooks/useChaveIdempotencia';
import { apagarRascunho, useRascunho } from '../../src/hooks/useRascunho';
import { useResponsavelDaOperacao } from '../../src/hooks/useResponsavelDaOperacao';
import { clientesApi, recebimentosApi } from '../../src/services/api';
import { CAMPOS_RECEBIMENTO, errosDoFormulario } from '../../src/services/contrato';
import { errosDeCampo, foiFalhaDeRede } from '../../src/services/http';
import { canto, cor, fonte } from '../../src/theme/opcaoC';
import { Cliente, FormaPagamento, ID, Responsavel } from '../../src/types';
import { formatCurrency, formatCurrencyCurto, formatDate, parseMoney, todayISO } from '../../src/utils/format';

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

function NovoRecebimentoScreen() {
  const voltar = useVoltar();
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
  // Observação: aparece ao tocar em "+ Observação" (ou já aberta, se houver texto do rascunho).
  const [verObservacao, setVerObservacao] = useState(false);
  const listaDeClientes = useRef<{ abrir: () => void }>(null);
  const mostrarObservacao = verObservacao || !!info;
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
  const errosDosDados = [errosServidor.cliente, errosServidor.data].filter(Boolean) as string[];

  // Resumo abaixo dos chips: como o cliente fica depois de salvar (ou como está hoje, antes de digitar).
  let resumo = null;
  if (pendenteDepois !== null) {
    resumo = pendenteDepois === 0
      ? <LinhaResumo rotuloAcessivel={`Depois de salvar, ${nomeCliente} fica em dia`}>{nomeCliente} fica <Text style={estiloResumoForte}>em dia</Text></LinhaResumo>
      : (
        <LinhaResumo rotuloAcessivel={`Depois de salvar, fica faltando ${formatCurrency(pendenteDepois)}`}>
          Fica faltando <Text style={estiloResumoForte}>{formatCurrencyCurto(pendenteDepois)}</Text>
        </LinhaResumo>
      );
  } else if (cliente) {
    resumo = pendenteAtual > 0
      ? (
        <LinhaResumo rotuloAcessivel={`Hoje ${nomeCliente} deve ${formatCurrency(pendenteAtual)}`}>
          Hoje deve <Text style={estiloResumoForte}>{formatCurrencyCurto(pendenteAtual)}</Text>
        </LinhaResumo>
      )
      : <LinhaResumo rotuloAcessivel={`${nomeCliente} está em dia`}>{nomeCliente} está <Text style={estiloResumoForte}>em dia</Text></LinhaResumo>;
  }

  const emPendente = campo === 'pendente';

  return (
    <TelaDeValor
      titulo="Entrada"
      fundo={cor.entrouFundo}
      rotuloValor={!cliente ? 'Escolha o cliente' : emPendente ? `${nomeCliente} fica devendo` : `${nomeCliente} vai pagar`}
      valorTxt={emPendente ? pendenteTxt : valorTxt}
      onRotuloPress={cliente ? undefined : () => listaDeClientes.current?.abrir()}
      dicaRotulo="Abre a lista de clientes"
      erroValor={faltaValor ? 'Informe o valor recebido ou o valor pendente.' : errosServidor.valor}
      chips={(
        <>
          <ClientePicker
            aparencia="chip" controle={listaDeClientes} selecionado={cliente} onSelect={trocarCliente} erro={errosServidor.cliente}
          />
          <CampoData aparencia="chip" rotulo="Data" valor={dataISO} onChange={escolherData} erro={errosServidor.data} />
        </>
      )}
      chipsOpcionais={(
        <>
          {/* Recebido e pendente: o que não está no teclado continua à vista, num chip que volta para ele. */}
          {emPendente ? (
            <Chip
              fundo={CHIP_OPCIONAL}
              rotulo={valor ? `Recebido ${formatCurrencyCurto(valor)}` : 'Recebido'}
              rotuloAcessivel={`Valor recebido: ${formatCurrency(valor ?? 0)}`}
              dica="O teclado volta a editar o valor recebido"
              onPress={() => editar('recebido')}
            />
          ) : (
            <Chip
              fundo={CHIP_OPCIONAL}
              rotulo={pendente ? `Pendente ${formatCurrencyCurto(pendente)}` : '+ Pendente'}
              rotuloAcessivel={`Valor pendente: ${formatCurrency(pendente ?? 0)}`}
              dica="O teclado passa a editar o que o cliente fica devendo"
              onPress={() => editar('pendente')}
            />
          )}
          <Chip
            fundo={CHIP_OPCIONAL}
            rotulo="Pix" selecionado={formaPagamento === 'pix'} onPress={() => alternarForma('pix')}
            icone={(c) => <IconPix size={16} color={c} />} dica="Forma de pagamento (opcional)"
          />
          <Chip
            fundo={CHIP_OPCIONAL}
            rotulo="Dinheiro" selecionado={formaPagamento === 'dinheiro'} onPress={() => alternarForma('dinheiro')}
            icone={(c) => <IconCash size={16} color={c} />} dica="Forma de pagamento (opcional)"
          />
          {!mostrarObservacao && <Chip fundo={CHIP_OPCIONAL} rotulo="+ Observação" onPress={() => setVerObservacao(true)} />}
        </>
      )}
      resumo={(
        <>
          {errosDosDados.map((e) => <Text key={e} style={styles.erro} accessibilityRole="alert">{e}</Text>)}
          {resumo}
        </>
      )}
      extra={mostrarObservacao && (
        <CampoObservacao
          valor={info}
          onChange={(t) => { setInfo(t); limparErro('observacao'); }}
          erro={errosServidor.observacao}
          placeholder="Ex.: pagamento parcial"
          focar={!info}
        />
      )}
      onTecla={tecla}
      onLimpar={limpar}
      botao={{
        rotulo: 'Salvar entrada', onPress: salvar, desabilitado: !podeSalvar, carregando: identificando,
        dica: motivoDesabilitado ?? 'Pergunta quem está fazendo e depois salva',
      }}
      motivo={motivoDesabilitado}
      escondido={!!envio}
      sobreposicao={envio && (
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
    />
  );
}

/** Chips opcionais: branco translúcido, um degrau abaixo dos principais. */
const CHIP_OPCIONAL = 'rgba(255,255,255,0.6)';

const styles = StyleSheet.create({
  erro: { fontFamily: fonte.textoSemi, fontSize: 15, color: cor.negativo, textAlign: 'center' },
  saldo: {
    alignSelf: 'stretch', marginTop: 12,
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    backgroundColor: cor.entrouFundo, borderRadius: canto.cartao, paddingVertical: 16, paddingHorizontal: 22,
  },
  rotuloSaldo: { fontFamily: fonte.textoSemi, fontSize: 17, color: cor.musgo },
  valorSaldo: { fontFamily: fonte.tituloForte, fontSize: 22, color: cor.musgo, fontVariant: ['tabular-nums'] },
});

export default NovoRecebimentoScreen;
