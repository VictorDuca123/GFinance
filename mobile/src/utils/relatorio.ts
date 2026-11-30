import { Recebimento, Saida } from '../types';

/* Cálculos da tela de relatórios. Funções puras: recebem datas e listas e devolvem dados prontos para mostrar. */

export type AtalhoPeriodo = 'esta_semana' | 'este_mes' | 'mes_anterior' | 'tres_meses';

export interface PeriodoFechado { dataInicio: string; dataFim: string }

const pad = (n: number) => String(n).padStart(2, '0');
const paraISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const arred = (n: number) => Math.round(n * 100) / 100;
/** "2026-11-05" → Date local (nunca UTC, para não "voltar" um dia no Brasil). */
const deISO = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(a, m - 1, d);
};

export const NOMES_MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];
const maiuscula = (t: string) => t.charAt(0).toLocaleUpperCase('pt-BR') + t.slice(1);

export function periodoDoAtalho(atalho: AtalhoPeriodo, hoje = new Date()): PeriodoFechado {
  const ano = hoje.getFullYear();
  const mes = hoje.getMonth();
  switch (atalho) {
    case 'esta_semana': {
      const desdeSegunda = (hoje.getDay() + 6) % 7; // getDay(): 0 = domingo; a semana começa na segunda
      return { dataInicio: paraISO(new Date(ano, mes, hoje.getDate() - desdeSegunda)), dataFim: paraISO(hoje) };
    }
    case 'este_mes':
      return { dataInicio: paraISO(new Date(ano, mes, 1)), dataFim: paraISO(hoje) };
    case 'mes_anterior':
      // Dia 0 do mês atual = último dia do mês anterior.
      return { dataInicio: paraISO(new Date(ano, mes - 1, 1)), dataFim: paraISO(new Date(ano, mes, 0)) };
    case 'tres_meses':
      return { dataInicio: paraISO(new Date(ano, mes - 2, 1)), dataFim: paraISO(hoje) };
  }
}

function diasEntre(inicio: string, fim: string): number {
  return Math.round((deISO(fim).getTime() - deISO(inicio).getTime()) / 86400000) + 1;
}

/**
 * Período usado na comparação "x% a mais que…".
 * Mês corrente → mesmos dias do mês anterior (1 a hoje), para não comparar meio mês com um mês inteiro.
 * Mês anterior → o mês antes dele. Os outros → o mesmo número de dias, logo antes.
 */
export function periodoAnterior(
  p: PeriodoFechado,
  atalho: AtalhoPeriodo | null,
): { periodo: PeriodoFechado; rotulo: string } {
  const inicio = deISO(p.dataInicio);
  const fim = deISO(p.dataFim);
  if (atalho === 'este_mes' || atalho === 'mes_anterior') {
    const ini = new Date(inicio.getFullYear(), inicio.getMonth() - 1, 1);
    const ultimoDia = new Date(inicio.getFullYear(), inicio.getMonth(), 0).getDate();
    const diaFim = atalho === 'este_mes' ? Math.min(fim.getDate(), ultimoDia) : ultimoDia;
    return {
      periodo: { dataInicio: paraISO(ini), dataFim: paraISO(new Date(ini.getFullYear(), ini.getMonth(), diaFim)) },
      rotulo: `em ${NOMES_MESES[ini.getMonth()]}`,
    };
  }
  const dias = diasEntre(p.dataInicio, p.dataFim);
  const fimAnterior = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() - 1);
  const inicioAnterior = new Date(fimAnterior.getFullYear(), fimAnterior.getMonth(), fimAnterior.getDate() - dias + 1);
  return { periodo: { dataInicio: paraISO(inicioAnterior), dataFim: paraISO(fimAnterior) }, rotulo: 'no período anterior' };
}

/** Texto do período no cabeçalho: "Novembro de 2026", "Setembro a novembro de 2026", "23 a 29 de novembro de 2026". */
export function descreverPeriodo(p: PeriodoFechado): string {
  const i = deISO(p.dataInicio);
  const f = deISO(p.dataFim);
  const mesI = NOMES_MESES[i.getMonth()];
  const mesF = NOMES_MESES[f.getMonth()];
  const mesmoAno = i.getFullYear() === f.getFullYear();
  if (mesmoAno && i.getMonth() === f.getMonth()) {
    if (i.getDate() === 1) return `${maiuscula(mesI)} de ${i.getFullYear()}`;
    return `${i.getDate()} a ${f.getDate()} de ${mesI} de ${f.getFullYear()}`;
  }
  if (mesmoAno && i.getDate() === 1) return `${maiuscula(mesI)} a ${mesF} de ${f.getFullYear()}`;
  return `${pad(i.getDate())}/${pad(i.getMonth() + 1)}/${i.getFullYear()} a ${pad(f.getDate())}/${pad(f.getMonth() + 1)}/${f.getFullYear()}`;
}

/** Variação em % (inteiro). null quando o período anterior é zero: não há base para comparar. */
export function variacao(atual: number, anterior: number): number | null {
  if (!anterior) return null;
  return Math.round(((atual - anterior) / Math.abs(anterior)) * 100);
}

export interface MesGrafico {
  chave: string; // "2026-11"
  curto: string; // "Nov"
  nome: string; // "novembro"
  entradas: number;
  saidas: number;
  lucro: number;
}

/** Os 6 meses que terminam no mês atual (o gráfico do canvas não depende do período escolhido). */
export function ultimosSeisMeses(hoje = new Date()): { periodo: PeriodoFechado; chaves: string[] } {
  const chaves = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - 5 + i, 1);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  });
  return {
    periodo: { dataInicio: `${chaves[0]}-01`, dataFim: paraISO(hoje) },
    chaves,
  };
}

/** Soma entradas e saídas por mês. Meses sem lançamento aparecem com zero (a linha do tempo não tem buracos). */
export function agruparPorMes(chaves: string[], recebimentos: Recebimento[], saidas: Saida[]): MesGrafico[] {
  const meses = new Map<string, MesGrafico>(
    chaves.map((chave) => {
      const nome = NOMES_MESES[Number(chave.slice(5, 7)) - 1];
      return [chave, { chave, nome, curto: maiuscula(nome.slice(0, 3)), entradas: 0, saidas: 0, lucro: 0 }];
    }),
  );
  recebimentos.forEach((r) => { const m = meses.get(r.data.slice(0, 7)); if (m) m.entradas += r.valor; });
  saidas.forEach((s) => { const m = meses.get(s.data.slice(0, 7)); if (m) m.saidas += s.valor; });
  return chaves.map((c) => {
    const m = meses.get(c)!;
    return { ...m, entradas: arred(m.entradas), saidas: arred(m.saidas), lucro: arred(m.entradas - m.saidas) };
  });
}

/** 12400 → "12,4 mil"; 850 → "850". Só para rótulos curtos do gráfico; o valor exato fica no destaque do mês. */
export function valorCompacto(v: number): string {
  const abs = Math.abs(v);
  const sinal = v < 0 ? '−' : '';
  if (abs >= 1000) return `${sinal}${(abs / 1000).toFixed(1).replace('.', ',').replace(',0', '')} mil`;
  return `${sinal}${Math.round(abs)}`;
}
