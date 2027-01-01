import { Href, useRouter } from 'expo-router';
import { TelaMovimentos } from '../../src/components/TelaMovimentos';
import { recebimentosApi } from '../../src/services/api';
import { detalheDaEntrada } from '../../src/utils/format';

/** Entradas registradas, com filtro de período. "Quem vai fazer…" aparece só ao salvar uma entrada nova. */
export default function RecebimentosScreen() {
  const router = useRouter();
  return (
    <TelaMovimentos
      tipo="entrada"
      onRegistrar={() => router.push('/recebimentos/novo' as Href)}
      onAbrirPessoa={(id) => router.push({ pathname: '/clientes/[id]', params: { id: String(id) } })}
      listar={async (periodo) => (await recebimentosApi.listar(periodo)).map((r) => ({
        id: r.id, pessoaId: r.clienteId, nome: r.clienteNome, valor: r.valor, data: r.data, dataHora: r.dataHora,
        detalhe: detalheDaEntrada(r.formaPagamento, r.informacoesAdicionais),
      }))}
    />
  );
}
