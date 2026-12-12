import { useEffect, useRef, useState } from 'react';
import { duracao } from '../theme/motion';

/**
 * Número que "rola" até o valor novo. Na primeira vez sai do zero; com `aCadaTroca`, rola também a cada valor novo
 * (do que está na tela até o novo). Com "Reduzir movimento", troca direto.
 */
export function useNumeroRolando(alvo: number | null, reduzir: boolean, aCadaTroca = false): number | null {
  const [mostrado, setMostrado] = useState<number | null>(null);
  const atual = useRef<number | null>(null);
  const jaRolou = useRef(false);

  useEffect(() => {
    if (alvo === null) return;
    const definir = (v: number) => { atual.current = v; setMostrado(v); };
    if (reduzir || (jaRolou.current && !aCadaTroca)) {
      definir(alvo);
      return;
    }
    jaRolou.current = true;
    const de = atual.current ?? 0;
    definir(de);
    const inicio = Date.now();
    let quadro = 0;
    const passo = () => {
      const t = Math.min((Date.now() - inicio) / duracao.rolagemNumero, 1);
      const suave = 1 - (1 - t) ** 3;
      definir(t === 1 ? alvo : Math.round(de + (alvo - de) * suave));
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [alvo, reduzir, aCadaTroca]);

  return mostrado;
}
