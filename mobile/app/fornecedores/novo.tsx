import { CadastroPessoa } from '../../src/components/CadastroPessoa';
import { fornecedoresApi } from '../../src/services/api';

/** Novo fornecedor (aparece na aba Pagamentos). */
export default function NovoFornecedorScreen() {
  return (
    <CadastroPessoa
      titulo="Novo fornecedor"
      acao="Adicionar fornecedor"
      rotuloNome="Nome do fornecedor"
      placeholderObservacao="Ex.: entrega às terças"
      textoBotao="Salvar fornecedor"
      tituloOk="Fornecedor cadastrado"
      resumoOk={(nome) => `${nome} foi adicionado aos pagamentos`}
      enviar={(dados, responsavelId) => fornecedoresApi.criar(dados, responsavelId)}
    />
  );
}
