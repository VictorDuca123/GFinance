import { Atividade, TipoRegistro } from '../types';
import { NOMES_MESES } from './relatorio';

/*
 * Textos e agrupamento do histórico. A API de atividades traz quem, ação, tipo, nº do registro e data/hora;
 * nome do registro, valores e "antes → depois" do canvas não existem nela, então não aparecem aqui.
 */

const pad = (n: number) => String(n).padStart(2, '0');
const chaveDia = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const NOME_TIPO: Record<TipoRegistro, string> = {
  CLIENTE: 'cliente',
  FORNECEDOR: 'fornecedor',
  RECEBIMENTO: 'entrada',
  SAIDA: 'saída',
};

/** "Cadastrou cliente", "Editou fornecedor", "Registrou entrada", "Editou saída". */
export function descreverAtividade(a: Atividade): string {
  const tipo = NOME_TIPO[a.tipoRegistro];
  if (a.acao === 'EDICAO') return `Editou ${tipo}`;
  return a.tipoRegistro === 'CLIENTE' || a.tipoRegistro === 'FORNECEDOR' ? `Cadastrou ${tipo}` : `Registrou ${tipo}`;
}

export type TomSelo = 'entrada' | 'saida' | 'cadastro' | 'edicao';

/** Selo da linha: o tipo de movimento vem sempre escrito (nunca só a cor). */
export function seloAtividade(a: Atividade): { tom: TomSelo; texto: string } {
  if (a.acao === 'EDICAO') return { tom: 'edicao', texto: 'Edição' };
  if (a.tipoRegistro === 'RECEBIMENTO') return { tom: 'entrada', texto: 'Entrada' };
  if (a.tipoRegistro === 'SAIDA') return { tom: 'saida', texto: 'Saída' };
  return { tom: 'cadastro', texto: 'Novo cadastro' };
}

export interface GrupoHistorico { titulo: string; data: Atividade[] }

/**
 * Agrupa (lista já do mais recente para o mais antigo): "Hoje", "Ontem" e depois um grupo por mês
 * ("Novembro de 2026"). Usa a hora local do tablet.
 */
export function agruparPorDia(atividades: Atividade[], agora = new Date()): GrupoHistorico[] {
  const hoje = chaveDia(agora);
  const ontem = chaveDia(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 1));
  const grupos: GrupoHistorico[] = [];
  atividades.forEach((a) => {
    const d = new Date(a.dataHora);
    const dia = chaveDia(d);
    const mes = NOMES_MESES[d.getMonth()];
    const titulo = dia === hoje ? 'Hoje'
      : dia === ontem ? 'Ontem'
      : `${mes.charAt(0).toLocaleUpperCase('pt-BR')}${mes.slice(1)} de ${d.getFullYear()}`;
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.titulo === titulo) ultimo.data.push(a);
    else grupos.push({ titulo, data: [a] });
  });
  return grupos;
}

/** "09:15" em Hoje e Ontem; "26/11 · 16:40" nos meses. */
export function formatarHora(dataHora: string, grupo: string): string {
  const d = new Date(dataHora);
  if (Number.isNaN(d.getTime())) return dataHora;
  const hora = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return grupo === 'Hoje' || grupo === 'Ontem' ? hora : `${pad(d.getDate())}/${pad(d.getMonth() + 1)} · ${hora}`;
}

/** Texto usado pela busca: responsável, ação, tipo e nº, sem acentos e em minúsculas. */
export function textoBusca(a: Atividade): string {
  return normalizar(`${a.nomeResponsavel} ${descreverAtividade(a)} ${seloAtividade(a).texto} ${a.idRegistro}`);
}

export const normalizar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
