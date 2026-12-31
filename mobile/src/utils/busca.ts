import { addDaysISO, formatDate, todayISO } from './format';
import { normalizar } from './historico';

/**
 * Busca pelo nome no próprio aparelho, sem acentos e sem diferenciar maiúsculas (a mesma regra do servidor).
 * A API devolve a lista inteira, então filtrar aqui responde na hora e não depende da internet a cada letra.
 */
export function filtrarPorNome<T extends { nome: string }>(itens: T[], busca: string): T[] {
  const termo = normalizar(busca);
  return termo ? itens.filter((x) => normalizar(x.nome).includes(termo)) : itens;
}


/*
 * Busca de Entradas e Saídas: um campo só entende nome, valor e data, juntos ou separados.
 * "maria", "150", "1.500,50", "30/12", "30/12/2026", "ontem", "maria 150 30/12". Cada palavra precisa bater.
 */

const PALAVRA_DATA = /^\d{1,2}[/-](\d{0,2}([/-]\d{0,4})?)?$/;
const PALAVRA_VALOR = /^\d[\d.,]*$/;

/** Palavras digitadas, já sem acento e sem o "R$". */
const palavras = (busca: string) => normalizar(busca).replace(/r\$\s*/g, ' ').split(/\s+/).filter(Boolean);
const ehData = (p: string) => p === 'hoje' || p === 'ontem' || PALAVRA_DATA.test(p);

function dataBate(iso: string, p: string): boolean {
  if (p === 'hoje') return iso === todayISO();
  if (p === 'ontem') return iso === addDaysISO(todayISO(), -1);
  const [ano, mes, dia] = iso.slice(0, 10).split('-');
  const [d, m = '', a = ''] = p.split(/[/-]/);
  if (Number(d) !== Number(dia)) return false;
  // Mês ainda pela metade ("30/1") já mostra janeiro, outubro, novembro e dezembro.
  const mesAberto = m.length < 2 && !a;
  if (m && Number(m) !== Number(mes) && !(mesAberto && mes.startsWith(m))) return false;
  return !a || ano.startsWith(a) || (a.length === 2 && ano.endsWith(a));
}

/** "1.500,5" -> { texto: "1500,5", centavos: true }. Ponto só vale como vírgula em "12.5" ou "12.50". */
function lerValor(p: string) {
  const texto = p.includes(',') || !/^\d+\.\d{1,2}$/.test(p) ? p.replace(/\./g, '') : p.replace('.', ',');
  return { texto: texto.replace(/,$/, ''), centavos: /,\d/.test(texto) };
}

export function buscarMovimentos<T extends { nome: string; valor: number; data: string }>(itens: T[], busca: string): T[] {
  let lista = itens;
  const todas = palavras(busca);
  // Nome e data primeiro: o valor escolhe entre "igual" e "parecido" olhando o que sobrou.
  for (const p of todas.filter((x) => ehData(x) || !PALAVRA_VALOR.test(x))) {
    lista = lista.filter((x) => (ehData(p) && dataBate(x.data, p)) || normalizar(x.nome).includes(p));
  }
  for (const p of todas.filter((x) => !ehData(x) && PALAVRA_VALOR.test(x))) {
    const { texto, centavos } = lerValor(p);
    const valorDe = (x: T) => x.valor.toFixed(2).replace('.', ',');
    const noNome = (x: T) => normalizar(x.nome).includes(p);
    // "150" mostra os de R$ 150; só quando não há nenhum, mostra os que começam assim (R$ 1.500).
    const iguais = lista.filter((x) => (centavos ? Number(texto.replace(',', '.')) === x.valor : valorDe(x).split(',')[0] === texto) || noNome(x));
    lista = iguais.length ? iguais : lista.filter((x) => valorDe(x).startsWith(texto));
  }
  return lista;
}

/** A data completa escrita na busca, em ISO ('' se não houver): marca o dia no calendário. */
export function dataDaBusca(busca: string): string {
  for (const p of palavras(busca)) {
    if (p === 'hoje') return todayISO();
    if (p === 'ontem') return addDaysISO(todayISO(), -1);
    const m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(p);
    if (!m) continue;
    const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    if (addDaysISO(iso, 0) === iso) return iso; // recusa 31/02
  }
  return '';
}

/** Põe o dia escolhido no calendário na busca, no lugar da data que já estava escrita. O resto fica. */
export function comData(busca: string, iso: string): string {
  return [...busca.split(/\s+/).filter((p) => p && !ehData(normalizar(p))), formatDate(iso)].join(' ');
}
