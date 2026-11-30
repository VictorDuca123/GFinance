import { CadastroPessoa } from '../../src/components/CadastroPessoa';
import { clientesApi } from '../../src/services/api';

/** Novo cliente (canvas, tela 11). */
export default function NovoClienteScreen() {
  return (
    <CadastroPessoa
      titulo="Novo cliente"
      acao="Adicionar cliente"
      rotuloNome="Nome do cliente"
      placeholderObservacao="Ex.: prefere pagar às sextas"
      campoValor={{ rotulo: 'Valor que deve (opcional)', placeholder: '0,00 (sem dívida)' }}
      textoBotao="Salvar cliente"
      tituloOk="Cadastro de cliente concluído com sucesso"
      resumoOk={(nome) => `${nome} foi adicionado aos clientes`}
      enviar={(dados, responsavelId) => clientesApi.criar(dados, responsavelId)}
    />
  );
}
