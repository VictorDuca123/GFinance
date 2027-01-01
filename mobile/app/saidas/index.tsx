import { Href, useRouter } from 'expo-router';
import { TelaMovimentos } from '../../src/components/TelaMovimentos';
import { saidasApi } from '../../src/services/api';

/** Saídas (pagamentos a fornecedores) registradas, com filtro de período. */
export default function SaidasScreen() {
  const router = useRouter();
  return (
    <TelaMovimentos
      tipo="saida"
      onRegistrar={() => router.push('/saidas/novo' as Href)}
      onAbrirPessoa={(id) => router.push({ pathname: '/fornecedores/[id]', params: { id: String(id) } })}
      listar={async (periodo) => (await saidasApi.listar(periodo)).map((s) => ({
        id: s.id, pessoaId: s.fornecedorId, nome: s.fornecedorNome, valor: s.valor, data: s.data, dataHora: s.dataHora, detalhe: s.descricao,
      }))}
    />
  );
}
