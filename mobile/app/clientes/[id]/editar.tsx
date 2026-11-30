import { useLocalSearchParams } from 'expo-router';
import { CadastroPessoa } from '../../../src/components/CadastroPessoa';
import { useScreenData } from '../../../src/hooks/useScreenData';
import { clientesApi } from '../../../src/services/api';

/** Editar cliente: mesma folha do "Novo cliente", já preenchida. */
export default function EditarClienteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const clienteId = Number(id);
  const { data, loading, error, reload } = useScreenData(() => clientesApi.obter(clienteId), [clienteId]);

  return (
    <CadastroPessoa
      titulo="Editar cliente"
      acao="Editar cliente"
      rotuloNome="Nome do cliente"
      placeholderObservacao="Ex.: prefere pagar às sextas"
      campoValor={{ rotulo: 'Valor que deve (opcional)', placeholder: '0,00 (sem dívida)' }}
      textoBotao="Salvar alterações"
      tituloOk="Alterações do cliente salvas com sucesso"
      resumoOk={(nome) => `Os dados de ${nome} foram atualizados`}
      enviar={(dados, responsavelId) => clientesApi.atualizar(clienteId, dados, responsavelId)}
      inicial={data ? { nome: data.nome, outrasInformacoes: data.outrasInformacoes ?? '', totalAReceber: data.totalAReceber } : undefined}
      carregando={loading && !data}
      erro={!data ? error : null}
      onTentarDeNovo={reload}
    />
  );
}
