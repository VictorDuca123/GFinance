import { normalizar } from './historico';

/**
 * Busca pelo nome no próprio aparelho, sem acentos e sem diferenciar maiúsculas (a mesma regra do servidor).
 * A API devolve a lista inteira, então filtrar aqui responde na hora e não depende da internet a cada letra.
 */
export function filtrarPorNome<T extends { nome: string }>(itens: T[], busca: string): T[] {
  const termo = normalizar(busca);
  return termo ? itens.filter((x) => normalizar(x.nome).includes(termo)) : itens;
}
