import { useLocalSearchParams } from 'expo-router';
import { CadastroPessoa } from '../../../src/components/CadastroPessoa';
import { useScreenData } from '../../../src/hooks/useScreenData';
import { fornecedoresApi } from '../../../src/services/api';

/** Editar pagamento (cadastro de fornecedor): mesma folha do "Novo pagamento", já preenchida. */
export default function EditarFornecedorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const fornecedorId = Number(id);
  const { data, loading, error, reload } = useScreenData(() => fornecedoresApi.obter(fornecedorId), [fornecedorId]);

  return (
    <CadastroPessoa
      titulo="Editar pagamento"
      acao="Editar pagamento"
      rotuloNome="Nome do fornecedor"
      placeholderObservacao="Ex.: entrega às terças"
      textoBotao="Salvar alterações"
      tituloOk="Alterações do pagamento salvas com sucesso"
      resumoOk={(nome) => `Os dados de ${nome} foram atualizados`}
      enviar={(dados, responsavelId) => fornecedoresApi.atualizar(fornecedorId, dados, responsavelId)}
      inicial={data ? { nome: data.nome, outrasInformacoes: data.outrasInformacoes ?? '' } : undefined}
      carregando={loading && !data}
      erro={!data ? error : null}
      onTentarDeNovo={reload}
    />
  );
}
