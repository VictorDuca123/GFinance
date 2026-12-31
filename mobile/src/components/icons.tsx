import Svg, { Circle, Path, Rect } from 'react-native-svg';

/*
 * Ícones do app, desenhados em SVG com traço arredondado (mesmo estilo em todos).
 * São decorativos por padrão: quem usa o ícone coloca o texto ou o accessibilityLabel ao lado.
 */

export interface IconProps { size?: number; color: string; strokeWidth?: number }

function Base({ size = 24, color, strokeWidth = 2.1, children }: IconProps & { children: React.ReactNode }) {
  return (
    <Svg
      width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color}
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    >
      {children}
    </Svg>
  );
}

export const IconChevronRight = (p: IconProps) => <Base {...p}><Path d="M9 5l7 7-7 7" /></Base>;
export const IconChevronLeft = (p: IconProps) => <Base {...p}><Path d="M15 5l-7 7 7 7" /></Base>;
export const IconPlus = (p: IconProps) => <Base {...p}><Path d="M12 5v14M5 12h14" /></Base>;
export const IconChevronDown = (p: IconProps) => <Base {...p}><Path d="M6 9l6 6 6-6" /></Base>;
/** Aviso (triângulo), usado em erros de campo e alertas. */
export const IconWarning = (p: IconProps) => (
  <Base {...p}><Path d="M12 3l10 18H2L12 3z" /><Path d="M12 10v5M12 18h.01" /></Base>
);
export const IconBackspace = (p: IconProps) => (
  <Base {...p}><Path d="M21 5H9l-6 7 6 7h12a1 1 0 001-1V6a1 1 0 00-1-1z" /><Path d="M16 9.5l-5 5M11 9.5l5 5" /></Base>
);
/** Lixeira: apagar um registro. */
export const IconTrash = (p: IconProps) => (
  <Base {...p}><Path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7" /><Path d="M10.2 11v5M13.8 11v5" /></Base>
);
export const IconClose =(p: IconProps) => <Base {...p}><Path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></Base>;
export const IconCheck =(p: IconProps) => <Base {...p}><Path d="M5 12.5l4.5 4.5L19 7.5" /></Base>;
export const IconSearch = (p: IconProps) => (
  <Base {...p}><Circle cx={11} cy={11} r={6.5} /><Path d="M16 16l4 4" /></Base>
);
export const IconClock = (p: IconProps) => (
  <Base {...p}><Circle cx={12} cy={12} r={8.5} /><Path d="M12 7.5V12l3 2" /></Base>
);
export const IconAlert = (p: IconProps) => (
  <Base {...p}><Circle cx={12} cy={12} r={8.5} /><Path d="M12 7.5v5.5M12 16.4v.1" /></Base>
);
export const IconUsers = (p: IconProps) => (
  <Base {...p}>
    <Circle cx={9} cy={8.5} r={3.5} />
    <Path d="M2.5 19.5c.7-3.2 3.3-5 6.5-5s5.8 1.8 6.5 5" />
    <Path d="M15.5 5.3a3.4 3.4 0 010 6.4M17.5 14.8c2 .7 3.4 2.3 4 4.7" />
  </Base>
);
/** Entrada: seta para dentro de uma bandeja. */
export const IconArrowIn = (p: IconProps) => (
  <Base {...p}><Path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5" /><Path d="M4 15.5v3a2 2 0 002 2h12a2 2 0 002-2v-3" /></Base>
);
/** Saída: seta para fora de uma bandeja. */
export const IconArrowOut = (p: IconProps) => (
  <Base {...p}><Path d="M12 14.5v-11M7.5 8L12 3.5 16.5 8" /><Path d="M4 15.5v3a2 2 0 002 2h12a2 2 0 002-2v-3" /></Base>
);
export const IconChart = (p: IconProps) => (
  <Base {...p}><Path d="M4 20h16" /><Path d="M7 16.5v-5M12 16.5V6.5M17 16.5v-8" /></Base>
);
export const IconHistory = (p: IconProps) => (
  <Base {...p}><Path d="M4 12a8 8 0 102.4-5.7L4 8.5" /><Path d="M4 4.5v4h4" /><Path d="M12 8v4.2l2.8 1.8" /></Base>
);
/** Pacote (cubo): módulo Pagamentos. */
export const IconPackage = (p: IconProps) => (
  <Base {...p}><Path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" /><Path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" /></Base>
);
export const IconWifiOff = (p: IconProps) => (
  // Desenho do canvas (tela 5): três arcos de sinal cortados por uma diagonal.
  <Base {...p}>
    <Path d="M2 8c5-5 15-5 20 0M5 12c3.5-3.5 10.5-3.5 14 0M9 16c1.5-1.5 4.5-1.5 6 0M12 20h.01" />
    <Path d="M3 3l18 18" />
  </Base>
);
export const IconCalendar = (p: IconProps) => (
  <Base {...p}><Rect x={3.5} y={5} width={17} height={15} rx={2.5} /><Path d="M3.5 10h17M8 3.2v3.4M16 3.2v3.4" /></Base>
);
export const IconReceipt = (p: IconProps) => (
  <Base {...p}><Path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2z" /><Path d="M9 8.5h6M9 12h6" /></Base>
);
/** Olho aberto / cortado: mostrar ou ocultar a senha. */
export const IconEye = (p: IconProps) => (
  <Base {...p}><Path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><Circle cx={12} cy={12} r={3} /></Base>
);
export const IconEyeOff = (p: IconProps) => (
  <Base {...p}>
    <Path d="M9.9 5.8A9.8 9.8 0 0112 5.5c6 0 9.5 6.5 9.5 6.5a16.6 16.6 0 01-2.6 3.4M6.6 6.9C3.9 8.6 2.5 12 2.5 12S6 18.5 12 18.5a9.5 9.5 0 004.9-1.4" />
    <Path d="M9.9 9.9a3 3 0 004.2 4.2M3.5 3.5l17 17" />
  </Base>
);
/** Sair (porta com seta para fora). */
export const IconLogout = (p: IconProps) => (
  <Base {...p}><Path d="M14 4.5H7A2.5 2.5 0 004.5 7v10A2.5 2.5 0 007 19.5h7" /><Path d="M15.5 8l4 4-4 4M19.5 12H10" /></Base>
);
/** Pessoa (campo Usuário), cadeado (campo Senha) e escudo (rodapé do login). */
export const IconUser = (p: IconProps) => (
  <Base {...p}><Circle cx={12} cy={8.5} r={3.8} /><Path d="M4.5 20a7.5 7.5 0 0115 0" /></Base>
);
export const IconLock = (p: IconProps) => (
  <Base {...p}><Rect x={5} y={10.5} width={14} height={10} rx={2.5} /><Path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5" /></Base>
);
export const IconShield = (p: IconProps) => (
  <Base {...p}><Path d="M12 3.5l7 2.6v5.4c0 4.4-3 7.8-7 9-4-1.2-7-4.6-7-9V6.1l7-2.6z" /><Path d="M9 12l2.2 2.2L15.2 10" /></Base>
);
/** Pix: losango (no estilo de traço dos outros ícones, sem copiar a marca oficial). */
export const IconPix = (p: IconProps) => (
  <Base {...p}><Path d="M12 2.8l9.2 9.2-9.2 9.2L2.8 12z" /><Path d="M8.2 12l3.8-3.8 3.8 3.8-3.8 3.8z" /></Base>
);
/** Dinheiro: cédula. */
export const IconCash = (p: IconProps) => (
  <Base {...p}><Rect x={2.5} y={6} width={19} height={12} rx={2} /><Circle cx={12} cy={12} r={2.6} /><Path d="M6 9.5v5M18 9.5v5" /></Base>
);
/** Início: casa. */
export const IconHome = (p: IconProps) => (
  <Base {...p}><Path d="M3.5 10.5L12 3.5l8.5 7" /><Path d="M5.5 9v10.5h13V9" /><Path d="M10 19.5v-5h4v5" /></Base>
);
/** Três tracinhos: abre o menu do topo (Histórico e Sair). */
export const IconMenu = (p: IconProps) => <Base {...p}><Path d="M4.5 7h15M4.5 12h15M4.5 17h15" /></Base>;
export const IconFaceId = (p: IconProps) => (
  <Base {...p}>
    <Path d="M4 8V6a2 2 0 012-2h2M16 4h2a2 2 0 012 2v2M20 16v2a2 2 0 01-2 2h-2M8 20H6a2 2 0 01-2-2v-2" />
    <Path d="M9 9v1.5M15 9v1.5M12 9v4h-1M9 16a4.5 4.5 0 006 0" />
  </Base>
);
export const IconCard = (p: IconProps) => (
  <Base {...p}><Rect x={3.5} y={6} width={17} height={12.5} rx={2.5} /><Path d="M3.5 10.5h17M7 15h3" /></Base>
);
