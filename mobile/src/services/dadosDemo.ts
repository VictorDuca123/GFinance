import { Atividade, FormaPagamento, ID, Pedido, Responsavel } from '../types';
import { todayISO } from '../utils/format';

/*
 * Dados do modo demonstração (revisor da Apple e apresentações). TUDO aqui é inventado: nunca coloque nomes,
 * valores ou contatos reais. As datas acompanham o dia de hoje, para o mês atual nunca aparecer vazio.
 */

export interface ClienteRegistro { id: ID; nome: string; outrasInformacoes?: string; totalAReceber: number }
export interface FornecedorRegistro { id: ID; nome: string; outrasInformacoes?: string }
export interface RecebimentoRegistro {
  id: ID; clienteId: ID | null; valor: number; data: string; informacoesAdicionais?: string; formaPagamento?: FormaPagamento;
}
export interface SaidaRegistro { id: ID; fornecedorId: ID | null; descricao?: string; valor: number; data: string }

export interface DadosDemo {
  clientes: ClienteRegistro[];
  fornecedores: FornecedorRegistro[];
  recebimentos: RecebimentoRegistro[];
  saidas: SaidaRegistro[];
  pedidos: Pedido[];
  atividades: Atividade[];
}

/** Funções, e não nomes de pessoas: nada aqui pode coincidir com alguém da família. */
export const RESPONSAVEIS_DEMO: Responsavel[] = [
  { id: 1, nome: 'Financeiro' },
  { id: 2, nome: 'Atendimento' },
  { id: 3, nome: 'Gerência' },
];

const CLIENTES = [
  { id: 1, nome: 'Padaria Girassol', outrasInformacoes: 'Entrega às terças e sextas', falta: 480 },
  { id: 2, nome: 'Mercado Boa Praça', outrasInformacoes: 'Paga todo dia 10', falta: 0 },
  { id: 3, nome: 'Café Jardim', falta: 260 },
  { id: 4, nome: 'Oficina Três Irmãos', falta: 0 },
  { id: 5, nome: 'Ateliê Flor de Lis', outrasInformacoes: 'Prefere contato pela manhã', falta: 150 },
];
const FORNECEDORES = [
  { id: 1, nome: 'Distribuidora Horizonte', outrasInformacoes: 'Pedido mínimo de R$ 200' },
  { id: 2, nome: 'Papelaria Central' },
  { id: 3, nome: 'Gráfica Aurora', outrasInformacoes: 'Prazo de 5 dias úteis' },
];

/** `parte`: em que altura do mês acontece (1 = hoje). Vale igual em todos os meses, e a comparação fica justa. */
const ENTRADAS_DO_MES: { clienteId: ID; valor: number; parte: number; forma: FormaPagamento; obs?: string }[] = [
  { clienteId: 5, valor: 320, parte: 0.15, forma: 'dinheiro' },
  { clienteId: 4, valor: 650, parte: 0.35, forma: 'pix' },
  { clienteId: 2, valor: 1200, parte: 0.55, forma: 'pix', obs: 'Pagamento do mês' },
  { clienteId: 3, valor: 480, parte: 0.8, forma: 'dinheiro' },
  { clienteId: 1, valor: 850, parte: 1, forma: 'pix', obs: 'Primeira parcela' },
];
const SAIDAS_DO_MES: { fornecedorId: ID; valor: number; parte: number; descricao: string }[] = [
  { fornecedorId: 2, valor: 190, parte: 0.2, descricao: 'Material de escritório' },
  { fornecedorId: 1, valor: 680, parte: 0.6, descricao: 'Mercadorias' },
  { fornecedorId: 3, valor: 340, parte: 0.9, descricao: 'Impressão de folhetos' },
];
/** Quanto cada mês rendeu em relação ao atual, do mais antigo (5 meses atrás) ao atual. */
const RITMO = { entradas: [0.7, 0.82, 0.76, 0.9, 0.88, 1], saidas: [0.8, 0.75, 1, 0.85, 0.95, 1] };

const pad = (n: number) => String(n).padStart(2, '0');
const dezena = (n: number) => Math.round(n / 10) * 10;

/** Data/hora no fuso do Brasil; nunca passa de `limite`, para nada aparecer no futuro. */
function instante(data: string, hora: number, minuto: number, limite: number): string {
  const ms = Math.min(new Date(`${data}T${pad(hora)}:${pad(minuto)}:00-03:00`).getTime(), limite);
  return `${new Date(ms - 3 * 60 * 60 * 1000).toISOString().slice(0, 19)}-03:00`;
}

/** Monta um conjunto novo de dados, sempre igual para o mesmo dia. */
export function criarDadosDemo(): DadosDemo {
  const [ano, mes, hoje] = todayISO().split('-').map(Number);
  const agora = Date.now();
  const recebimentos: RecebimentoRegistro[] = [];
  const saidas: SaidaRegistro[] = [];
  const atividades: Omit<Atividade, 'id'>[] = [];

  const dataDe = (mesesAtras: number, parte: number) => {
    const inicio = new Date(Date.UTC(ano, mes - 1 - mesesAtras, 1));
    const ultimoDia = new Date(Date.UTC(ano, mes - mesesAtras, 0)).getUTCDate();
    const dia = Math.min(Math.max(1, Math.round(hoje * parte)), ultimoDia);
    return `${inicio.getUTCFullYear()}-${pad(inicio.getUTCMonth() + 1)}-${pad(dia)}`;
  };
  const responsavel = (n: number) => RESPONSAVEIS_DEMO[n % RESPONSAVEIS_DEMO.length].nome;

  RITMO.entradas.forEach((ritmo, i) => {
    const mesesAtras = RITMO.entradas.length - 1 - i;
    ENTRADAS_DO_MES.forEach((e, n) => {
      const r: RecebimentoRegistro = {
        id: recebimentos.length + 1, clienteId: e.clienteId, valor: dezena(e.valor * ritmo), data: dataDe(mesesAtras, e.parte),
        informacoesAdicionais: e.obs, formaPagamento: e.forma,
      };
      recebimentos.push(r);
      atividades.push({
        nomeResponsavel: responsavel(n), acao: 'INCLUSAO', tipoRegistro: 'RECEBIMENTO', idRegistro: r.id,
        nomeRegistro: CLIENTES.find((c) => c.id === e.clienteId)?.nome, valor: r.valor,
        dataHora: instante(r.data, 9 + n, 10 + n * 7, agora - (ENTRADAS_DO_MES.length - n) * 5 * 60 * 1000),
      });
    });
    SAIDAS_DO_MES.forEach((x, n) => {
      const s: SaidaRegistro = {
        id: saidas.length + 1, fornecedorId: x.fornecedorId, descricao: x.descricao,
        valor: dezena(x.valor * RITMO.saidas[i]), data: dataDe(mesesAtras, x.parte),
      };
      saidas.push(s);
      atividades.push({
        nomeResponsavel: responsavel(n + 1), acao: 'INCLUSAO', tipoRegistro: 'SAIDA', idRegistro: s.id,
        nomeRegistro: FORNECEDORES.find((f) => f.id === x.fornecedorId)?.nome, valor: s.valor,
        dataHora: instante(s.data, 14 + n, 5 + n * 9, agora - (30 + (SAIDAS_DO_MES.length - n) * 5) * 60 * 1000),
      });
    });
  });

  // "Valor que deve" = o que já pagou + o que falta, como o servidor calcula.
  const clientes = CLIENTES.map(({ falta, ...c }) => ({
    ...c, totalAReceber: recebimentos.filter((r) => r.clienteId === c.id).reduce((t, r) => t + r.valor, 0) + falta,
  }));
  const fornecedores = FORNECEDORES.map((f) => ({ ...f }));

  const cadastro = dataDe(6, 0.5);
  clientes.forEach((c, n) => atividades.push({
    nomeResponsavel: responsavel(n), acao: 'INCLUSAO', tipoRegistro: 'CLIENTE', idRegistro: c.id, nomeRegistro: c.nome,
    dataHora: instante(cadastro, 9, n * 6, agora),
  }));
  fornecedores.forEach((f, n) => atividades.push({
    nomeResponsavel: responsavel(n), acao: 'INCLUSAO', tipoRegistro: 'FORNECEDOR', idRegistro: f.id, nomeRegistro: f.nome,
    dataHora: instante(cadastro, 10, n * 6, agora),
  }));
  atividades.push({
    nomeResponsavel: responsavel(1), acao: 'EDICAO', tipoRegistro: 'CLIENTE', idRegistro: 5, nomeRegistro: 'Ateliê Flor de Lis',
    dataHora: instante(dataDe(1, 0.7), 11, 20, agora),
  });

  const pedidos: Pedido[] = [
    { id: 1, clienteId: 1, descricao: '12 pacotes de guardanapo e 4 caixas de copos', nomeResponsavel: responsavel(1), dataHora: instante(dataDe(1, 0.8), 10, 15, agora) },
    { id: 2, clienteId: 1, descricao: '20 sacolas médias para a entrega de sexta', nomeResponsavel: responsavel(1), dataHora: instante(dataDe(0, 0.7), 9, 40, agora - 60 * 60 * 1000) },
    { id: 3, clienteId: 3, descricao: '6 pacotes de filtro de papel', nomeResponsavel: responsavel(0), dataHora: instante(dataDe(0, 0.5), 16, 5, agora - 60 * 60 * 1000) },
  ];

  return { clientes, fornecedores, recebimentos, saidas, pedidos, atividades: atividades.map((a, i) => ({ id: i + 1, ...a })) };
}
