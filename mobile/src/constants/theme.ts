/*
 * Tema do GFinance: identidade verde musgo, sóbria e confiável.
 * Novo visual (Opção C): as cores claras e as fontes de título daqui seguem src/theme/opcaoC.ts, para que
 * as telas antigas e as novas fiquem iguais. Telas novas usam direto src/theme/opcaoC.ts.
 * Valores tirados do canvas "GFinance: telas do tablet" (tablet na horizontal, 1280 x 800 dp).
 * Paleta, fontes e degradê só mudam com decisão da equipe.
 *
 * Regras de uso:
 * - Texto nunca abaixo de 16 sp. Corpo em fonts.semibold, títulos em fonts.heavy.
 * - Valores em R$ com fontVariant tabular-nums e peso forte (bold ou heavy).
 * - Texto branco sobre o degradê ou sobre action/deep; nos fundos claros, ink ou muted.
 * - Amarelo de pendente (pendingBg) só para valor pendente; vermelhos só para saídas e erros.
 * - Estado nunca é indicado só por cor: selos e avisos sempre têm ícone ou texto.
 */

export const colors = {
  // Musgo (do mais escuro ao mais claro)
  forest: '#0E2215', // início do degradê; foco e textos sobre claro quando precisa de mais peso
  deep: '#24402B',
  action: '#13261A', // botões, chips ativos, setas, círculos de número
  moss: '#2A5530', // fim do degradê; borda de campo em foco
  mossLight: '#3F6F3C',
  black: '#0B0B0B',

  // Tons claros de musgo (fundos de selo, ícone e estados de toque)
  tint: '#D5E6CB', // selo "recebido", fundo de ícone
  tintSoft: '#EAF2E4', // fundo de faixas informativas
  neutralChip: '#EEF0EB', // selo neutro ("Nenhuma entrada ainda")
  pressedRow: '#E4E8DF', // linha de lista pressionada
  pressedKey: '#DCE0D7', // tecla do teclado numérico pressionada
  pressedBorder: '#C9CEC4',
  ripple: 'rgba(19,38,26,0.12)', // onda nos filtros e na escolha de pessoa
  focusRing: 'rgba(19,38,26,0.10)',

  // Base
  bg: '#F1F3EE',
  surface: '#FFFFFF',
  border: '#E4E7E0',
  borderSoft: '#EEF0EB',
  ink: '#13261A',
  muted: '#5E645B', // texto secundário (cinza quase preto, contraste alto)
  placeholder: '#5E645B', // texto de exemplo (o canvas usa o mesmo cinza do texto secundário)
  disabledBg: '#E2E5DE',
  disabledText: '#5E645B',
  skeleton: '#E8EBE4',

  // Pendente (amarelo)
  yellow: '#FFF6C4', // selo de valor pendente (texto ink)
  pendingBg: '#FFF6C4',
  pendingSoft: '#FFFBE3',
  pendingBorder: '#F0E3A0',
  warnBg: '#FFFBE3',

  // Vermelhos (saídas e erros)
  red: '#8A2E1E', // saídas e seta de saídas
  redSoft: '#C4705F', // ícone de saídas
  redTint: '#F8D6CF',
  errorFieldBg: '#FCEDEA', // fundo do campo com erro no login (canvas, tela 15)
  // Login e mini calendário (canvas, telas 14 a 16)
  textSoft: '#5E645B', // subtítulos sobre branco
  textFaint: '#5E645B', // rodapés, dias da semana
  fieldBg: '#F1F3EE', // campo do login sem foco
  fieldBorder: '#E4E7E0',
  lucroClaro: '#D6EBC8', // "+30%" no cartão de vidro do login
  outroMes: '#B5BAB2', // dias de outro mês no calendário
  linhaSuave: '#EEF0EB',
  redTintSoft: '#FCEDEA',
  redBorder: '#F0BDB2',
  error: '#B3261E',

  // Sobre o degradê
  onDark: '#FFFFFF',
  onDarkMuted: 'rgba(255,255,255,0.85)',
  onDarkSoft: 'rgba(255,255,255,0.82)', // "Sair" da tela inicial, textos do painel do login
  onDarkPressed: 'rgba(255,255,255,0.12)', // botão claro pressionado sobre o degradê; cartão de vidro do login
  glassEdge: 'rgba(255,255,255,0.24)', // borda do cartão de vidro do login
  veuClaro: 'rgba(14,34,21,0.10)', // véu atrás do mini calendário
  glass: 'rgba(14,34,21,0.55)', // cápsulas escuras sobre o degradê
  glassBorder: 'rgba(255,255,255,0.35)',
  glassLight: 'rgba(255,255,255,0.2)',
  glassButton: 'rgba(255,255,255,0.16)',
  textScrim: 'rgba(0,0,0,0.45)',
  scrim: 'rgba(0,0,0,0.35)', // escurece a tela atrás de uma janela
  // Véu musgo atrás de "Quem vai fazer essa alteração?". O canvas usa 0,34 + desfoque;
  // sem desfoque (exigiria nova dependência), 0,5 mantém o formulário de trás em segundo plano.
  scrimMoss: 'rgba(4,40,16,0.5)',
  // Caixa "Depois de salvar" do formulário de entrada (canvas).
  summaryBg: '#EAF2E4',
  summaryBorder: '#D5E6CB',
};

/** Degradê musgo do fundo das telas (115°, do escuro para o claro). Use pelo <FundoMusgo />. */
export const heroGradient = {
  colors: ['#0E2215', '#1A3A20', '#2A5530', '#3F6F3C'] as const,
  locations: [0, 0.35, 0.68, 1] as const,
  start: { x: 0, y: 0.18 },
  end: { x: 1, y: 0.82 },
};

/** Brilho suave por cima do degradê: claro no topo, sombra na base (dá profundidade sem chamar atenção). */
export const heroSheen = {
  top: { colors: ['rgba(255,255,255,0.12)', 'rgba(255,255,255,0)'] as const, locations: [0, 0.38] as const },
  bottom: { colors: ['rgba(0,0,0,0)', 'rgba(0,0,0,0.12)'] as const, locations: [0.6, 1] as const },
};

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold', // texto corrente
  bold: 'Inter_700Bold', // botões, rótulos fortes, valores
  heavy: 'BricolageGrotesque_800ExtraBold', // títulos e valores em destaque (novo visual: Bricolage)
  logo: 'Philosopher_700Bold', // só o nome "GFinance"
};

/** Escala tipográfica (sp). Nada abaixo de 16. */
export const type = {
  label: 16, // rótulos, textos de apoio, selos
  body: 18,
  bodyLarge: 20, // valores em lista
  item: 22, // nome em linha de lista
  subtitle: 26,
  title: 32, // título de tela sobre o degradê
  display: 40, // número de destaque
} as const;

/** Cantos (valores do canvas). */
export const radius = {
  chip: 14, // selos de valor
  row: 22, // linhas de lista
  module: 20, // cards de módulo da tela inicial
  card: 22,
  key: 18, // teclas do teclado numérico
  sheet: 26, // cartões grandes e janelas
  filter: 26, // chips de filtro
  field: 28, // campos e busca (pílula de 56)
  button: 30, // botões de 60
  pill: 999,
};

/** Área de toque: o visual pode ter 40 dp, mas a área tocável tem pelo menos 48 dp (padrão do Android). */
export const touch = 56; // botões principais, setas, campos
export const touchMin = 48;
export const visualMin = 40; // chips e pílulas pequenas (completar com hitSlop até touchMin)

export const shadow = {
  /** Linhas e cards sobre fundo claro. */
  card: {
    shadowColor: '#0B0B0B', shadowOpacity: 0.06, shadowRadius: 22,
    shadowOffset: { width: 0, height: 8 }, elevation: 2,
  },
  /** Elementos claros sobre o degradê (busca, botão principal). */
  floating: {
    shadowColor: '#000000', shadowOpacity: 0.18, shadowRadius: 26,
    shadowOffset: { width: 0, height: 10 }, elevation: 5,
  },
  /** Módulos da tela inicial (abaixa ao tocar). */
  module: {
    shadowColor: '#0E2215', shadowOpacity: 0.22, shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 }, elevation: 4,
  },
  modulePressed: {
    shadowColor: '#0E2215', shadowOpacity: 0.16, shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 }, elevation: 1,
  },
  /** Botão principal verde. */
  button: {
    shadowColor: '#2A5530', shadowOpacity: 0.35, shadowRadius: 28,
    shadowOffset: { width: 0, height: 12 }, elevation: 5,
  },
  /** Janelas sobre véu ("Quem vai fazer…", confirmação de salvo). */
  dialog: {
    shadowColor: '#000000', shadowOpacity: 0.35, shadowRadius: 60,
    shadowOffset: { width: 0, height: 24 }, elevation: 16,
  },
  /** Mini calendário suspenso. */
  popover: {
    shadowColor: '#0E2215', shadowOpacity: 0.28, shadowRadius: 44,
    shadowOffset: { width: 0, height: 18 }, elevation: 14,
  },
  /** Cartões grandes e janelas. */
  sheet: {
    shadowColor: '#0B0B0B', shadowOpacity: 0.14, shadowRadius: 60,
    shadowOffset: { width: 0, height: 24 }, elevation: 8,
  },
};

/** Movimento: curvas e durações do canvas. Tudo some quando o sistema pede menos movimento. */
export const motion = {
  spring: { damping: 14, stiffness: 260, mass: 0.6 }, // "mola" ao soltar o botão
  pressIn: 100, // ms ao apertar
  release: 300, // ms ao soltar
  ripple: 400,
};

/** Margem lateral das telas no tablet deitado (o canvas usa 90 dp em 1280). */
export const gutter = { wide: 90, medium: 48, narrow: 24 };
