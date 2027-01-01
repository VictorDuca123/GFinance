import { useLocalSearchParams } from 'expo-router';
import { CadastroPessoa } from '../../src/components/CadastroPessoa';
import { fornecedoresApi, saidasApi } from '../../src/services/api';

/** Novo fornecedor (aparece na aba Pagamentos). Pode já registrar a primeira saída. `nome`: vem da busca sem resultado. */
export default function NovoFornecedorScreen() {
  const { nome: nomeSugerido } = useLocalSearchParams<{ nome?: string }>();
  return (
    <CadastroPessoa
      titulo="Novo fornecedor"
      acao="Adicionar fornecedor"
      rotuloNome="Nome do fornecedor"
      placeholderObservacao="Ex.: entrega às terças"
      nomeSugerido={nomeSugerido}
      movimento={{
        nome: 'saída',
        ajuda: 'Quanto você está pagando agora. Fica com a data de hoje.',
        registrar: (m, responsavelId, chave) => saidasApi.criar(
          { fornecedorId: m.pessoaId, descricao: '', valor: m.valor, data: m.data }, responsavelId, chave,
        ),
        listar: async (periodo) => (await saidasApi.listar(periodo)).map((s) => ({
          id: s.id, nome: s.fornecedorNome, valor: s.valor, data: s.data, dataHora: s.dataHora, detalhe: s.descricao,
        })),
      }}
      textoBotao="Salvar fornecedor"
      tituloOk="Fornecedor cadastrado"
      resumoOk={(nome) => `${nome} foi adicionado aos pagamentos`}
      enviar={(dados, responsavelId) => fornecedoresApi.criar(dados, responsavelId)}
    />
  );
}
