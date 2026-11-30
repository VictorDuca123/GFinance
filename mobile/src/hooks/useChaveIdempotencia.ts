import { randomUUID } from 'expo-crypto';
import { useRef } from 'react';

/**
 * Idempotency-Key de uma operação de gravação (entrada ou saída).
 *
 * - Cada operação nova recebe um UUID novo.
 * - Se o envio falhou por REDE (o servidor pode ter gravado sem o app saber) e a pessoa tenta de novo
 *   a MESMA operação (mesmos dados), a chave é reaproveitada: o servidor reconhece e não duplica.
 * - Se os dados mudaram, ou a falha anterior foi outra (validação, servidor), é uma operação nova.
 *
 * "Mesmos dados" = a assinatura que a tela monta (cliente/fornecedor, valor, data, observação).
 * O responsável fica de fora: escolher outro nome na nova tentativa não cria outra operação.
 */
export function useChaveIdempotencia() {
  const atual = useRef<{ chave: string; assinatura: string; reaproveitar: boolean } | null>(null);

  return {
    /** Chave para enviar agora. */
    chavePara(assinatura: string): string {
      const a = atual.current;
      if (a && a.reaproveitar && a.assinatura === assinatura) {
        a.reaproveitar = false;
        return a.chave;
      }
      const chave = randomUUID();
      atual.current = { chave, assinatura, reaproveitar: false };
      return chave;
    },
    /** O envio falhou por rede: a próxima tentativa com os mesmos dados usa a mesma chave. */
    falhouPorRede() {
      if (atual.current) atual.current.reaproveitar = true;
    },
  };
}
