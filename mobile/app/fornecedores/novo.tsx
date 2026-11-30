import { CadastroPessoa } from '../../src/components/CadastroPessoa';
import { fornecedoresApi } from '../../src/services/api';

/** Novo pagamento (canvas, tela 12). "Pagamento" é o nome na tela; o cadastro é de um fornecedor. */
export default function NovoFornecedorScreen() {
  return (
    <CadastroPessoa
      titulo="Novo pagamento"
      acao="Adicionar pagamento"
      rotuloNome="Nome do fornecedor"
      placeholderObservacao="Ex.: entrega às terças"
      textoBotao="Salvar pagamento"
      tituloOk="Cadastro de pagamento concluído com sucesso"
      resumoOk={(nome) => `${nome} foi adicionado aos pagamentos`}
      enviar={(dados, responsavelId) => fornecedoresApi.criar(dados, responsavelId)}
    />
  );
}
