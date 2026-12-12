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
      listar={async (periodo) => (await saidasApi.listar(periodo)).map((s) => ({
        id: s.id, nome: s.fornecedorNome, valor: s.valor, data: s.data, detalhe: s.descricao,
      }))}
    />
  );
}
