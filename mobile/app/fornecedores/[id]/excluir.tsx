import { useLocalSearchParams } from 'expo-router';
import { TelaExclusao } from '../../../src/components/TelaExclusao';
import { useScreenData } from '../../../src/hooks/useScreenData';
import { fornecedoresApi } from '../../../src/services/api';

/** Excluir fornecedor: caixas do que mais apagar + senha de exclusão. */
export default function ExcluirFornecedorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const fornecedorId = Number(id);
  const { data, loading, error, reload } = useScreenData(() => fornecedoresApi.obter(fornecedorId), [fornecedorId]);

  return (
    <TelaExclusao
      tipo="fornecedor"
      nome={data?.nome}
      totalMovimentado={data?.totalPago}
      carregando={loading && !data}
      erro={!data ? error : null}
      onTentarDeNovo={reload}
      excluir={(opcoes, responsavelId) => fornecedoresApi.excluir(fornecedorId, opcoes, responsavelId)}
    />
  );
}
