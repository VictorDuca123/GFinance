import { useLocalSearchParams } from 'expo-router';
import { TelaApagarLancamento } from '../../../src/components/TelaApagarLancamento';
import { useScreenData } from '../../../src/hooks/useScreenData';
import { fornecedoresApi, saidasApi } from '../../../src/services/api';
import { formatCurrency } from '../../../src/utils/format';

/** Apagar uma saída deste fornecedor (aberta pela lixeira na tela dele). */
export default function ApagarSaidaScreen() {
  const { id, saidaId } = useLocalSearchParams<{ id: string; saidaId: string }>();
  const fornecedorId = Number(id);
  const { data, loading, error, reload } = useScreenData(async () => {
    const [fornecedor, saidas] = await Promise.all([fornecedoresApi.obter(fornecedorId), saidasApi.listar()]);
    return { fornecedor, saida: saidas.find((s) => s.id === Number(saidaId) && s.fornecedorId === fornecedorId) };
  }, [fornecedorId, saidaId]);

  const f = data?.fornecedor;
  const s = data?.saida;
  return (
    <TelaApagarLancamento
      tipo="saida"
      lancamento={s && { nome: s.fornecedorNome, valor: s.valor, data: s.data, dataHora: s.dataHora, detalhe: s.descricao }}
      efeito={f && s && `O total pago a este fornecedor passa de ${formatCurrency(f.totalPago)} para ${formatCurrency(Math.max(Math.round((f.totalPago - s.valor) * 100) / 100, 0))}.`}
      carregando={loading && !data}
      erro={error}
      onTentarDeNovo={reload}
      apagar={(responsavelId) => saidasApi.excluir(Number(saidaId), responsavelId)}
    />
  );
}
