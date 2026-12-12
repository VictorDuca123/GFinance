import { Easing } from 'react-native-reanimated';

export const curva = Easing.bezier(0.2, 0.8, 0.2, 1);

/** Começa e termina devagar: para o que já está na tela e muda de lugar (ex.: a lista ao buscar). */
export const curvaSuave = Easing.bezier(0.4, 0, 0.2, 1);

export const duracao = {
  curta: 160,
  media: 240,
  longa: 400,
  rolagemNumero: 700,
} as const;

export const mola = { damping: 15, stiffness: 180, mass: 1 } as const;

export const cascata = 60;

export const escala = {
  toque: 0.96,
  botao: 0.97,
} as const;
