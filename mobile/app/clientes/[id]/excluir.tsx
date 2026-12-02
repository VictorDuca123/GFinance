import { useLocalSearchParams } from 'expo-router';
import { TelaExclusao } from '../../../src/components/TelaExclusao';
import { useScreenData } from '../../../src/hooks/useScreenData';
import { clientesApi } from '../../../src/services/api';

/** Excluir cliente: caixas do que mais apagar + senha de exclusão. */
export default function ExcluirClienteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const clienteId = Number(id);
  const { data, loading, error, reload } = useScreenData(() => clientesApi.obter(clienteId), [clienteId]);

  return (
    <TelaExclusao
      tipo="cliente"
      nome={data?.nome}
      totalMovimentado={data?.totalRecebido}
      carregando={loading && !data}
      erro={!data ? error : null}
      onTentarDeNovo={reload}
      excluir={(opcoes, responsavelId) => clientesApi.excluir(clienteId, opcoes, responsavelId)}
    />
  );
}
