/*
 * Tokens do novo visual (Opção C). Todas as telas redesenhadas usam só estes valores.
 * Regras: texto mínimo 13 (rótulos das abas 11) e alvos de toque de 44 pt ou mais.
 */

export const cor = {
  fundo: '#F1F3EE',
  superficie: '#FFFFFF',
  musgo: '#13261A',
  destaque: '#2A5530',

  entrouFundo: '#D5E6CB',
  entrouTexto: '#13261A',

  saiuFundo: '#F8D6CF',
  saiuTexto: '#5A1E14',
  negativo: '#B3261E',
  /** Fundo do que falta preencher (com borda e texto em `negativo`). */
  erroFundo: '#FCEDEA',

  receberFundo: '#FFF6C4',
  receberTexto: '#4A3B05',

  textoSecundario: '#5E645B',
  iconeInativo: '#9AA095',
  divisoria: '#E3E6DF',
  tecla: '#F1F3EE',
  esqueleto: '#E6E9E2',

  barraDoMes: '#A8D69A',
  sobreEscuro: '#FFFFFF',
  veu: 'rgba(19,38,26,0.42)',
} as const;

export const fonte = {
  titulo: 'BricolageGrotesque_700Bold',
  tituloForte: 'BricolageGrotesque_800ExtraBold',
  texto: 'Inter_400Regular',
  textoMedio: 'Inter_500Medium',
  textoSemi: 'Inter_600SemiBold',
  textoForte: 'Inter_700Bold',
} as const;

/** Letter-spacing negativo dos títulos: -2,5% nos menores, -3,5% nos grandes. */
export const espacamentoTitulo = (tamanho: number) => -tamanho * (tamanho >= 40 ? 0.035 : 0.025);

export const texto = {
  titulo: 40,
  tituloLogin: 46,
  valor: 64,
  corpo: 17,
  secundario: 15,
  pequeno: 13,
  aba: 11,
} as const;

export const canto = {
  bloco: 24,
  cartao: 22,
  campo: 20,
  botao: 30,
  pilula: 999,
  tecla: 18,
  folha: 30,
  barraAbas: 28,
  valorDestaque: 12,
} as const;

export const tamanho = {
  textoMinimo: 13,
  rotuloAba: 11,
  toqueMinimo: 44,
  chip: 36,
  busca: 48,
  campo: 60,
  tecla: 58,
  botaoPrincipal: 58,
  botaoMais: 64,
  elevacaoBotaoMais: 34,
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
  escalaBotao: 0.97,
  leque: 240,
  rolagemValor: 700,
  fadeCurto: 160,
  mola: { damping: 15, stiffness: 180, mass: 1 },
} as const;
