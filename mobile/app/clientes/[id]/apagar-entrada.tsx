import { useLocalSearchParams } from 'expo-router';
import { TelaApagarLancamento } from '../../../src/components/TelaApagarLancamento';
import { useScreenData } from '../../../src/hooks/useScreenData';
import { clientesApi, recebimentosApi } from '../../../src/services/api';
import { detalheDaEntrada, formatCurrency } from '../../../src/utils/format';

/** Apagar uma entrada deste cliente (aberta pela lixeira na tela dele). */
export default function ApagarEntradaScreen() {
  const { id, entradaId } = useLocalSearchParams<{ id: string; entradaId: string }>();
  const clienteId = Number(id);
  const { data, loading, error, reload } = useScreenData(async () => {
    const [cliente, entradas] = await Promise.all([clientesApi.obter(clienteId), recebimentosApi.listar({ clienteId })]);
    return { cliente, entrada: entradas.find((r) => r.id === Number(entradaId)) };
  }, [clienteId, entradaId]);

  const c = data?.cliente;
  const e = data?.entrada;
  // Mesma conta do servidor: falta pagar = total combinado - o que já pagou, nunca menos que zero.
  const depois = c && e ? Math.max(Math.round((c.totalAReceber - c.totalRecebido + e.valor) * 100) / 100, 0) : 0;
  return (
    <TelaApagarLancamento
      tipo="entrada"
      lancamento={e && { nome: e.clienteNome, valor: e.valor, data: e.data, dataHora: e.dataHora, detalhe: detalheDaEntrada(e.formaPagamento, e.informacoesAdicionais) }}
      efeito={c && (depois === c.valorPendente
        ? 'O que falta o cliente pagar não muda.'
        : `O que falta o cliente pagar passa de ${formatCurrency(c.valorPendente)} para ${formatCurrency(depois)}.`)}
      carregando={loading && !data}
      erro={error}
      onTentarDeNovo={reload}
      apagar={(responsavelId) => recebimentosApi.excluir(Number(entradaId), responsavelId)}
    />
  );
}
