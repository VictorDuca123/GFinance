/*
 * Tema do GFinance: identidade verde musgo, sóbria e confiável.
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
  deep: '#1A3A20',
  action: '#2A5530', // botões, chips ativos, setas, círculos de número
  moss: '#3F6F3C', // fim do degradê; borda de campo em foco
  mossLight: '#4E7F47',
  primary: '#2A5530',
  black: '#0B0B0B',

  // Tons claros de musgo (fundos de selo, ícone e estados de toque)
  tint: '#E5EEE0', // selo "recebido", fundo de ícone
  tintSoft: '#F1F5EF', // fundo de faixas informativas
  neutralChip: '#EEF1EC', // selo neutro ("Nenhuma entrada ainda")
  pressedRow: '#DCE7D6', // linha de lista pressionada
  pressedKey: '#C9D8C2', // tecla do teclado numérico pressionada
  pressedBorder: '#C3D6BA',
  ripple: 'rgba(42,85,48,0.2)', // onda nos filtros e na escolha de pessoa
  focusRing: 'rgba(42,85,48,0.12)',

  // Base
  bg: '#F7F8F6',
  surface: '#FFFFFF',
  border: '#E1E6DE',
  borderSoft: '#E8ECE6',
  ink: '#111111',
  muted: '#2A2D31', // texto secundário (cinza quase preto, contraste alto)
  placeholder: '#2A2D31', // texto de exemplo (o canvas usa o mesmo cinza do texto secundário)
  disabledBg: '#DDE2DA',
  disabledText: '#4A4F55',
  skeleton: '#E6EAE3',

  // Pendente (amarelo)
  yellow: '#F5E6A6', // selo de valor pendente (texto ink)
  pendingBg: '#F5E6A6',
  pendingSoft: '#FBF5DE',
  pendingBorder: '#E9DEB4',
  warnBg: '#FBF5DE',

  // Vermelhos (saídas e erros)
  red: '#C0392B', // saídas e seta de saídas
  redSoft: '#E0735F', // ícone de saídas
  redTint: '#FDE8E6',
  redTintSoft: '#FDF1EF',
  redBorder: '#F4CBC6',
  error: '#B3261E',

  // Sobre o degradê
  onDark: '#FFFFFF',
  onDarkMuted: 'rgba(255,255,255,0.85)',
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
  summaryBg: '#F1F5EE',
  summaryBorder: '#D6E3CF',

  // Nomes antigos, ainda usados por telas que não foram redesenhadas.
  secondary: '#F5E6A6',
  background: '#F7F8F6',
  text: '#111111',
  textMuted: '#2A2D31',
  success: '#2A5530',
  danger: '#B3261E',
  lime: '#3F6F3C', // descontinuado: o degradê novo não tem lima
};

/** Degradê musgo das faixas e do fundo das telas (115°, do escuro para o claro). */
export const heroGradient = {
  colors: ['#0E2215', '#1A3A20', '#2A5530', '#3F6F3C'] as const,
  locations: [0, 0.35, 0.68, 1] as const,
  start: { x: 0, y: 0.3 },
  end: { x: 1, y: 0.7 },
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
  heavy: 'Inter_800ExtraBold', // títulos e valores em destaque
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
  row: 18, // linhas de lista
  module: 20, // cards de módulo da tela inicial
  card: 22,
  key: 22, // teclas do teclado numérico
  sheet: 24, // cartões grandes e janelas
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

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

/** Margem lateral das telas no tablet deitado (o canvas usa 90 dp em 1280). */
export const gutter = { wide: 90, medium: 48, narrow: 24 };

export const fontSize = {
  small: 16,
  body: 18,
  subtitle: 22,
  title: 28,
} as const;

export const typography = {
  title: fontSize.title,
  subtitle: fontSize.subtitle,
};

export const layout = {
  touchTarget: touch,
  maxContentWidth: 1100,
  radius: 12,
};

export const Colors = {
  light: {
    text: colors.text,
    textSecondary: colors.textMuted,
    background: colors.background,
    backgroundElement: colors.surface,
    backgroundSelected: colors.tint,
    tint: colors.primary,
    icon: colors.textMuted,
    tabIconDefault: colors.textMuted,
    tabIconSelected: colors.primary,
  },
  dark: {
    text: '#ffffff',
    textSecondary: '#bdbdbd',
    background: '#121212',
    backgroundElement: '#242424',
    backgroundSelected: '#1A3A20',
    tint: '#4E7F47',
    icon: '#bdbdbd',
    tabIconDefault: '#bdbdbd',
    tabIconSelected: '#4E7F47',
  },
};

export type ThemeColor = keyof typeof Colors.light;

export const Spacing = {
  one: 4,
  two: 8,
  three: 12,
  four: 16,
  five: 24,
};

export const MaxContentWidth = layout.maxContentWidth;

export const Fonts = {
  mono: 'monospace',
};
