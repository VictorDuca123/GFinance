import { useLocalSearchParams } from 'expo-router';
import { CadastroPessoa } from '../../src/components/CadastroPessoa';
import { clientesApi, recebimentosApi } from '../../src/services/api';

/** Novo cliente (canvas, tela 11). Pode já registrar a primeira entrada. `nome`: vem da busca sem resultado. */
export default function NovoClienteScreen() {
  const { nome: nomeSugerido } = useLocalSearchParams<{ nome?: string }>();
  return (
    <CadastroPessoa
      titulo="Novo cliente"
      acao="Adicionar cliente"
      rotuloNome="Nome do cliente"
      placeholderObservacao="Ex.: prefere pagar às sextas"
      nomeSugerido={nomeSugerido}
      campoValor={{ rotulo: 'Valor que deve (opcional)' }}
      movimento={{
        nome: 'entrada',
        ajuda: 'Quanto ele está pagando agora.',
        pedirDataEForma: true,
        // O servidor abate a entrada da dívida que já existe. Aqui "Valor que deve" é o que fica faltando ALÉM da
        // entrada, então o que seria abatido volta como pendente e a dívida termina igual ao valor digitado.
        registrar: (m, responsavelId, chave) => recebimentosApi.criar({
          clienteId: m.pessoaId, valor: m.valor, pendente: Math.min(m.deve, m.valor),
          data: m.data, informacoesAdicionais: '', formaPagamento: m.formaPagamento,
        }, responsavelId, chave),
      }}
      textoBotao="Salvar cliente"
      tituloOk="Cliente cadastrado"
      resumoOk={(nome) => `${nome} foi adicionado aos clientes`}
      enviar={(dados, responsavelId) => clientesApi.criar(dados, responsavelId)}
    />
  );
}
