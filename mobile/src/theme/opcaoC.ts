/*
 * Tokens do novo visual (Opção C). Todas as telas redesenhadas usam só estes valores.
 * Regras: texto mínimo 15 (rótulos das abas 11) e alvos de toque de 44 pt ou mais.
 */

export const cor = {
  fundo: '#F1F3EE', // fundo das telas
  superficie: '#FFFFFF',
  musgo: '#13261A', // texto principal, botão principal, bloco de Relatórios
  destaque: '#2A5530', // musgo de destaque

  entrouFundo: '#D5E6CB',
  entrouTexto: '#13261A',

  saiuFundo: '#F8D6CF',
  saiuTexto: '#5A1E14',
  negativo: '#8A2E1E', // valores negativos

  receberFundo: '#FFF6C4', // a receber / falta pagar
  receberTexto: '#4A3B05',

  textoSecundario: '#5E645B',
  iconeInativo: '#9AA095',
  divisoria: '#EEF0EB',
  tecla: '#F1F3EE',

  barraDoMes: '#A8D69A', // última barra do mini gráfico de Relatórios
  sobreEscuro: '#FFFFFF',
} as const;

export const fonte = {
  // Bricolage Grotesque: títulos e valores
  titulo: 'BricolageGrotesque_700Bold',
  tituloForte: 'BricolageGrotesque_800ExtraBold',
  // Inter: o resto
  texto: 'Inter_400Regular',
  textoMedio: 'Inter_500Medium',
  textoSemi: 'Inter_600SemiBold',
  textoForte: 'Inter_700Bold',
} as const;

/** Letter-spacing levemente negativo dos títulos e valores (proporcional ao tamanho). */
export const espacamentoTitulo = (tamanho: number) => -tamanho * 0.02;

export const canto = {
  bloco: 26,
  cartao: 22,
  pilula: 999, // campos e chips
  tecla: 18,
  folha: 30, // folha inferior
  barraAbas: 28,
  valorDestaque: 12,
} as const;

export const tamanho = {
  textoMinimo: 15,
  rotuloAba: 11,
  toqueMinimo: 44,
  chip: 36,
  busca: 48,
  tecla: 60,
  botaoPrincipal: 58,
  botaoMais: 64,
  elevacaoBotaoMais: 34, // quanto o + sobe acima da barra
  alturaBarraAbas: 64,
} as const;

export const sombra = {
  leve: {
    shadowColor: '#13261A', shadowOpacity: 0.08, shadowRadius: 16, shadowOffset: { width: 0, height: -2 }, elevation: 8,
  },
  botao: {
    shadowColor: '#13261A', shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 10,
  },
} as const;

export const movimento = {
  escalaToque: 0.96,
  leque: 250, // ms: giro do + e abertura das ações
  rolagemValor: 600, // ms: valor do mês no Início
  fadeCurto: 150, // ms: o que sobra com "Reduzir movimento"
  mola: { damping: 14, stiffness: 220, mass: 0.8 },
} as const;
