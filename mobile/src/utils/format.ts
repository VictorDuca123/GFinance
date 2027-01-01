const pad = (n: number) => String(n).padStart(2, '0');

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const formatCurrency = (valor: number) => brl.format(valor);

// "2026-11-05" -> "05/11/2026". Separa o texto em vez de usar new Date(),
// porque new Date('2026-11-05') vira UTC e pode mostrar o dia anterior no Brasil.
export function formatDate(iso: string): string {
  const [ano, mes, dia] = iso.slice(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Junta a hora em que o registro foi feito ao dia dele: "Hoje às 14:20". Se foi anotado em outro dia, diz qual:
 * "30/12 · anotado 31/12 às 09:05". Sem a hora (servidor antigo), fica só o dia.
 */
export function comHora(dia: string, dataISO: string, dataHora?: string): string {
  const d = new Date(dataHora ?? '');
  if (Number.isNaN(d.getTime())) return dia;
  const hora = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const anotado = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return anotado === dataISO.slice(0, 10) ? `${dia} às ${hora}` : `${dia} · anotado ${pad(d.getDate())}/${pad(d.getMonth() + 1)} às ${hora}`;
}

const FUSO = 'America/Sao_Paulo';

/**
 * Hoje no fuso de São Paulo, em ISO (aaaa-mm-dd). Se o aparelho não souber converter o fuso,
 * usa a data local do tablet (que no Brasil é a mesma na prática).
 */
export function todayISO(): string {
  try {
    const partes = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date());
    const pega = (t: string) => partes.find((p) => p.type === t)?.value;
    const [a, m, d] = [pega('year'), pega('month'), pega('day')];
    if (a && m && d) return `${a}-${m}-${d}`;
  } catch {
    // segue para a data local
  }
  const n = new Date();
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`;
}

/** Soma (ou subtrai) dias a uma data ISO, sem passar por UTC: "2026-12-01", -1 → "2026-11-30". */
export function addDaysISO(iso: string, dias: number): string {
  const [a, m, d] = iso.split('-').map(Number);
  const dt = new Date(a, m - 1, d + dias);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

/** "2026-11-26" → "26 de novembro de 2026" (para o leitor de tela). */
export function formatDateLong(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

// Aceita "1.234,56", "1234,56" e "12.5". Devolve null se inválido.
export function parseMoney(texto: string): number | null {
  let t = texto.trim().replace(/[^\d.,]/g, '');
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (!/^\d+\.\d{1,2}$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}
/** "Pix · observação": a forma de pagamento (se houver) antes da observação, para as listas de entradas. */
export function detalheDaEntrada(forma?: 'pix' | 'dinheiro', observacao?: string): string | undefined {
  const partes = [forma === 'pix' ? 'Pix' : forma === 'dinheiro' ? 'Dinheiro' : '', observacao ?? ''].filter(Boolean);
  return partes.length ? partes.join(' · ') : undefined;
}

const brlSemCentavos = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0, maximumFractionDigits: 0 });

/** "R$ 5.700" quando o valor é redondo; "R$ 5.700,50" quando tem centavos (novo visual, valores grandes). */
export function formatCurrencyCurto(valor: number): string {
  return Math.round(valor * 100) % 100 === 0 ? brlSemCentavos.format(valor) : formatCurrency(valor);
}

/** "hoje às 14:20" quando a data é hoje; "em 05/12/2026" nos outros dias. */
export function quandoFoi(dataISO: string, agora = new Date()): string {
  if (dataISO.slice(0, 10) === todayISO()) {
    return `hoje às ${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;
  }
  return `em ${formatDate(dataISO)}`;
}
