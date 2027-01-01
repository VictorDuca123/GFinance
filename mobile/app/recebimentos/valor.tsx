import { Href, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text } from 'react-native';
import { AbasValor } from '../../src/components/AbasValor';
import { periodoDeDuplicado, useAvisoDuplicado } from '../../src/components/AvisoDuplicado';
import { useVoltar } from '../../src/components/BackButton';
import { IconCash, IconPix } from '../../src/components/icons';
import { CampoData, ontemISO } from '../../src/components/MiniCalendario';
import { aplicarTecla, Tecla } from '../../src/components/NumericKeypad';
import { Chip } from '../../src/components/PecasOpcaoC';
import { FaseEnvio, SaveConfirmation } from '../../src/components/SaveConfirmation';
import { estiloResumoForte, LinhaResumo, TelaDeValor } from '../../src/components/TelaDeValor';
import { useChaveIdempotencia } from '../../src/hooks/useChaveIdempotencia';
import { apagarRascunho, useRascunho } from '../../src/hooks/useRascunho';
import { useResponsavelDaOperacao } from '../../src/hooks/useResponsavelDaOperacao';
import { vibrar } from '../../src/utils/vibrar';
import { clientesApi, recebimentosApi } from '../../src/services/api';
import { CAMPOS_RECEBIMENTO, errosDoFormulario } from '../../src/services/contrato';
import { errosDeCampo, foiFalhaDeRede } from '../../src/services/http';
import { cor, fonte } from '../../src/theme/opcaoC';
import { Cliente, FormaPagamento, Responsavel } from '../../src/types';
import { detalheDaEntrada, formatCurrency, formatCurrencyCurto, parseMoney, quandoFoi, todayISO } from '../../src/utils/format';

/*
 * Registrar entrada, passo 2 (o passo 1 é a lista de clientes em recebimentos/novo).
 * Abas "Entrada" e "Pendente": cada uma tem o seu valor, digitado no mesmo teclado.
 * Na aba Pendente a tela fica amarela (a cor de "falta pagar" no app todo).
 * A data é Hoje ou Ontem com um toque; outro dia, pelo calendário no topo.
 * A data começa sem escolha e é obrigatória. Pix ou dinheiro é obrigatório quando há valor recebido
 * (só pendente: ninguém pagou nada ainda, então não pede). Sem observação.
 */

type Campo = 'recebido' | 'pendente';
type CampoForm = (typeof CAMPOS_RECEBIMENTO)[keyof typeof CAMPOS_RECEBIMENTO];

interface Envio {
  fase: FaseEnvio;
  cliente: Cliente;
  valor: number;
  /** Quanto o cliente passou a dever nesta entrada. */
  pendente: number;
  data: string; // ISO
  formaPagamento: FormaPagamento | null;
  responsavel: Responsavel;
  /** Pendente atualizado vindo do servidor; null se não foi possível consultar. */
  saldo?: number | null;
  erro?: string;
}

const arred = (n: number) => Math.round(n * 100) / 100;

function resumoDoEnvio(e: Envio) {
  const partes = [];
  if (e.valor > 0) partes.push(formatCurrencyCurto(e.valor));
  if (e.pendente > 0) partes.push(`${formatCurrencyCurto(e.pendente)} pendente`);
  const forma = e.formaPagamento === 'pix' ? ' (Pix)' : e.formaPagamento === 'dinheiro' ? ' (dinheiro)' : '';
  return `${partes.join(' + ')}${forma} de ${e.cliente.nome}`;
}

function destaqueDoEnvio(e: Envio): string | null {
  if (e.saldo == null) return null;
  return e.saldo > 0 ? `${e.cliente.nome} agora deve ${formatCurrencyCurto(e.saldo)}` : `${e.cliente.nome} está em dia`;
}

interface RascunhoRecebimento {
  clienteId: number | null; campo: Campo; valorTxt: string; pendenteTxt: string; dataISO: string; tocouValor: boolean;
  formaPagamento?: FormaPagamento | null;
}

function ValorDaEntradaScreen() {
  const voltar = useVoltar();
  const router = useRouter();
  const navegacao = useNavigation();
  const { consumirResponsavel } = useResponsavelDaOperacao('Registrar entrada');
  const idempotencia = useChaveIdempotencia();
  const duplicado = useAvisoDuplicado('entrada');
  // Trocar de cliente é voltar para a lista (passo 1).
  const { clienteId } = useLocalSearchParams<{ clienteId?: string }>();

  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [campo, setCampo] = useState<Campo>('recebido');
  const [valorTxt, setValorTxt] = useState('');
  const [pendenteTxt, setPendenteTxt] = useState('');
  const [tocouValor, setTocouValor] = useState(false);
  const hoje = todayISO();
  const ontem = ontemISO();
  const [dataISO, setDataISO] = useState(''); // aaaa-mm-dd, como vai para a API; vazio = ainda não escolheu
  // Pix ou dinheiro: só para registro. Tocar de novo na escolhida desmarca.
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento | null>(null);
  const alternarForma = (f: FormaPagamento) => { vibrar.selecao(); setFormaPagamento((atual) => (atual === f ? null : f)); };
  const [identificando, setIdentificando] = useState(false);
  const [envio, setEnvio] = useState<Envio | null>(null);
  // Erros que o servidor apontou em cada campo; somem quando a pessoa mexe no campo.
  const [errosServidor, setErrosServidor] = useState<Partial<Record<CampoForm, string>>>({});
  const limparErro = (c: CampoForm) => errosServidor[c] && setErrosServidor((e) => ({ ...e, [c]: undefined }));
  const escolherData = (iso: string) => { setDataISO(iso); limparErro('data'); };

  // Rascunho: se o iOS fechar o app em segundo plano, o formulário volta como estava.
  useRascunho<RascunhoRecebimento>('rascunho.recebimento', {
    dados: envio === null && cliente && (valorTxt || pendenteTxt)
      ? { clienteId: cliente.id, campo, valorTxt, pendenteTxt, dataISO, tocouValor, formaPagamento }
      : null,
    podeRestaurar: true,
    restaurar: (r) => {
      // Só volta o rascunho do mesmo cliente que foi escolhido agora.
      if (r.clienteId !== Number(clienteId)) return;
      setCampo(r.campo);
      setValorTxt(r.valorTxt);
      setPendenteTxt(r.pendenteTxt);
      setDataISO(r.dataISO);
      setTocouValor(r.tocouValor);
      setFormaPagamento(r.formaPagamento ?? null);
    },
  });

  const [erroCliente, setErroCliente] = useState<string | null>(null);
  useEffect(() => {
    if (!clienteId) return;
    clientesApi.obter(Number(clienteId))
      .then((c) => { setCliente(c); setErroCliente(null); })
      .catch((e) => setErroCliente(e instanceof Error ? e.message : 'Não foi possível carregar o cliente.'));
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

  // Exigido só aqui na tela: o servidor continua aceitando sem forma, por causa das versões antigas do app.
  const faltaForma = (valor ?? 0) > 0 && !formaPagamento;
  const faltaEscolher = !dataISO && faltaForma ? 'Escolha a data e se foi Pix ou dinheiro.'
    : !dataISO ? 'Escolha a data da entrada.'
    : faltaForma ? 'Escolha Pix ou dinheiro.'
    : null;
  // Com valor digitado o botão já funciona: se faltar uma escolha, tocar nele pinta de vermelho o que falta.
  // O vermelho só aparece depois dessa tentativa e some assim que a pessoa escolhe.
  const [tentativa, setTentativa] = useState(0);
  const erroEscolha = tentativa > 0 && algumValor ? faltaEscolher : null;
  const podeSalvar = !!cliente && algumValor;

  // O erro só acende depois que a pessoa mexeu no teclado e apagou tudo (os dois em zero).
  const faltaValor = tocouValor && !algumValor && !/^0(,0?)?$/.test(campo === 'recebido' ? valorTxt : pendenteTxt);
  const motivoDesabilitado = podeSalvar ? null
    : erroCliente || !clienteId ? 'Volte e escolha o cliente de novo.'
    : !cliente ? 'Carregando o cliente…'
    : 'Para salvar, informe o valor da entrada ou o pendente.';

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

  // Registrar outra: volta para a lista de clientes que já está aberta (não empilha outra), para o "voltar"
  // dela levar à tela de onde a pessoa veio. Sem lista aberta (veio do cliente), a lista entra no lugar desta tela.
  function registrarOutra() {
    router.dismissTo({ pathname: '/recebimentos/novo', params: { nova: String(Date.now()) } } as Href);
  }

  // Concluir: quem veio da lista "Quem está pagando?" pula a lista e volta para onde estava antes dela
  // (em geral o Início). Quem veio do cliente volta para o cliente.
  function concluir() {
    const pilha = navegacao.getState();
    if (pilha?.routes[pilha.index - 1]?.name !== 'recebimentos/novo') voltar();
    else if (pilha.index >= 2) router.dismiss(2);
    else router.dismissTo('/' as Href); // lista aberta direto pelo endereço: não há tela antes dela
  }

  async function salvar() {
    if (podeSalvar && faltaEscolher) {
      setTentativa((n) => n + 1);
      vibrar.erro();
      AccessibilityInfo.announceForAccessibility(faltaEscolher);
      return;
    }
    const data = dataISO;
    if (!podeSalvar || !cliente || valor === null || pendente === null || !data) return;

    // Só pendente não vira registro na lista de entradas: não há com o que comparar.
    let repetidoConfirmado = false;
    if (valor > 0) {
      const seguir = await duplicado.conferir(async () => (
        await recebimentosApi.listar({ clienteId: cliente.id, ...periodoDeDuplicado(data) }))
        .filter((r) => arred(r.valor) === valor)
        .map((r) => ({ id: r.id, nome: r.clienteNome, valor: r.valor, data: r.data, dataHora: r.dataHora, detalhe: detalheDaEntrada(r.formaPagamento, r.informacoesAdicionais) })));
      if (!seguir) return;
      repetidoConfirmado = seguir.confirmado;
    }

    setIdentificando(true);
    const responsavel = await consumirResponsavel();
    setIdentificando(false);
    if (!responsavel) return; // cancelou: nada foi enviado e o formulário continua preenchido

    // Escolheu o nome: envia na hora. Gravações nunca são repetidas automaticamente (RF14).
    const pedido: Envio = { fase: 'enviando', cliente, valor, pendente, data, formaPagamento, responsavel };
    setEnvio(pedido);
    // Mesmos dados depois de falha de rede = mesma operação = mesma Idempotency-Key (o servidor não duplica).
    const chave = idempotencia.chavePara(JSON.stringify([cliente.id, valor, pendente, data, formaPagamento]));
    try {
      const salvo = await recebimentosApi.criar(
        {
          clienteId: pedido.cliente.id, valor: pedido.valor, pendente: pedido.pendente,
          data: pedido.data, informacoesAdicionais: '', formaPagamento: pedido.formaPagamento, repetidoConfirmado,
        },
        pedido.responsavel.id,
        chave,
      );
      // O saldo vem do servidor; se a consulta falhar, não mostramos número.
      const saldo = await clientesApi.obter(pedido.cliente.id).then((c) => c.valorPendente).catch(() => null);
      setEnvio({ ...pedido, valor: salvo.valor, pendente: salvo.pendenteLancado, data: salvo.data, saldo, fase: 'ok' });
      vibrar.sucesso();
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
  const errosDosDados = [erroCliente, errosServidor.cliente, errosServidor.data, errosServidor.observacao].filter(Boolean) as string[];

  // Resumo abaixo dos chips: como o cliente fica depois de salvar (ou como está hoje, antes de digitar).
  let resumo = null;
  if (pendenteDepois !== null) {
    resumo = pendenteDepois === 0
      ? <LinhaResumo rotuloAcessivel={`Depois de salvar, ${nomeCliente} fica em dia`}>Depois disso, fica <Text style={estiloResumoForte}>em dia</Text></LinhaResumo>
      : (
        <LinhaResumo rotuloAcessivel={`Depois de salvar, fica faltando ${formatCurrency(pendenteDepois)}`}>
          Depois disso, fica faltando <Text style={estiloResumoForte}>{formatCurrencyCurto(pendenteDepois)}</Text>
        </LinhaResumo>
      );
  } else if (cliente) {
    resumo = pendenteAtual > 0
      ? (
        <LinhaResumo rotuloAcessivel={`Hoje ${nomeCliente} deve ${formatCurrency(pendenteAtual)}`}>
          Hoje deve <Text style={estiloResumoForte}>{formatCurrencyCurto(pendenteAtual)}</Text>
        </LinhaResumo>
      )
      : <LinhaResumo rotuloAcessivel={`${nomeCliente} está em dia`}>Hoje está <Text style={estiloResumoForte}>em dia</Text></LinhaResumo>;
  }

  const emPendente = campo === 'pendente';

  return (
    <TelaDeValor
      titulo="Entrada"
      fundo={emPendente ? cor.receberFundo : cor.entrouFundo}
      corValor={emPendente ? cor.receberTexto : undefined}
      abas={(
        <AbasValor<Campo>
          rotuloAcessivel="O que o teclado está preenchendo"
          valor={campo}
          onMudar={setCampo}
          opcoes={[
            {
              chave: 'recebido', rotulo: 'Entrada', detalhe: valor ? formatCurrencyCurto(valor) : null,
              rotuloAcessivel: `Entrada: ${formatCurrency(valor ?? 0)}`,
            },
            {
              chave: 'pendente', rotulo: 'Pendente', detalhe: pendente ? formatCurrencyCurto(pendente) : null,
              rotuloAcessivel: `Pendente: ${formatCurrency(pendente ?? 0)}`,
            },
          ]}
        />
      )}
      chaveValor={campo}
      rotuloValor={!cliente ? 'Valor' : emPendente ? `${nomeCliente} fica devendo` : `${nomeCliente} vai pagar`}
      valorTxt={emPendente ? pendenteTxt : valorTxt}
      erroValor={faltaValor ? 'Informe o valor da entrada ou o pendente.' : errosServidor.valor}
      direita={<CampoData aparencia="icone" rotulo="Data" valor={dataISO} onChange={escolherData} erro={errosServidor.data ?? (erroEscolha && !dataISO ? 'Escolha a data da entrada.' : undefined)} />}
      chipsLargos
      chips={(
        <>
          <Chip largo erro={!!erroEscolha && !dataISO} rotulo="Hoje" selecionado={dataISO === hoje} onPress={() => { vibrar.selecao(); escolherData(hoje); }} dica="Data da entrada" />
          <Chip largo erro={!!erroEscolha && !dataISO} rotulo="Ontem" selecionado={dataISO === ontem} onPress={() => { vibrar.selecao(); escolherData(ontem); }} dica="Data da entrada" />
        </>
      )}
      chipsOpcionais={(
        <>
          <Chip
            largo erro={!!erroEscolha && faltaForma} rotulo="Pix" selecionado={formaPagamento === 'pix'} onPress={() => alternarForma('pix')}
            icone={(c) => <IconPix size={16} color={c} />} dica="Forma de pagamento"
          />
          <Chip
            largo erro={!!erroEscolha && faltaForma} rotulo="Dinheiro" selecionado={formaPagamento === 'dinheiro'} onPress={() => alternarForma('dinheiro')}
            icone={(c) => <IconCash size={16} color={c} />} dica="Forma de pagamento"
          />
        </>
      )}
      resumo={(
        <>
          {errosDosDados.map((e) => <Text key={e} style={styles.erro} accessibilityRole="alert">{e}</Text>)}
          {erroEscolha ? <Text style={styles.erro} accessibilityRole="alert">{erroEscolha}</Text> : resumo}
        </>
      )}
      tentativa={tentativa}
      onTecla={tecla}
      onLimpar={limpar}
      botao={{
        rotulo: valor && valor > 0 && pendente && pendente > 0 ? `Salvar ${formatCurrencyCurto(valor)} + ${formatCurrencyCurto(pendente)} pendente`
          : valor && valor > 0 ? `Salvar entrada de ${formatCurrencyCurto(valor)}` : pendente && pendente > 0 ? `Salvar pendente de ${formatCurrencyCurto(pendente)}` : 'Salvar entrada',
        fundo: emPendente ? cor.receberTexto : undefined,
        onPress: salvar, desabilitado: !podeSalvar, carregando: identificando || duplicado.conferindo,
        dica: motivoDesabilitado ?? 'Pergunta quem está fazendo e depois salva',
      }}
      motivo={motivoDesabilitado}
      escondido={!!envio}
      sobreposicao={!envio ? duplicado.aviso : (
        <SaveConfirmation
          fase={envio.fase}
          tituloOk={envio.valor > 0 ? 'Entrada salva' : 'Pendente salvo'}
          fundo={envio.valor > 0 ? undefined : cor.receberFundo}
          resumo={resumoDoEnvio(envio)}
          detalhe={`por ${envio.responsavel.nome}, ${quandoFoi(envio.data)}`}
          destaque={destaqueDoEnvio(envio)}
          onOutra={registrarOutra}
          erro={envio.erro}
          onConcluir={concluir}
          onVoltar={() => setEnvio(null)}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  erro: { fontFamily: fonte.textoSemi, fontSize: 15, color: cor.negativo, textAlign: 'center' },
});

export default ValorDaEntradaScreen;
