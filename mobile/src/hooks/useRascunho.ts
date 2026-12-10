import * as SecureStore from 'expo-secure-store';
import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { modoDemoAtivo } from '../services/modoDemo';

/*
 * Rascunho do formulário em segundo plano (só no celular).
 * Quando o app vai para segundo plano, o que estava digitado é guardado no Keychain deste aparelho.
 * Se o iOS fechar o app para liberar memória, ao abrir a mesma tela de novo o formulário volta como estava.
 * - Sair da tela de propósito, salvar com sucesso ou sair da conta apaga o rascunho.
 * - Rascunho com mais de 24 horas é descartado.
 * - No modo demonstração nada é guardado (os dados fictícios não podem aparecer na conta real).
 * - No site não há rascunho: o navegador já mantém a aba aberta.
 */

const USA_RASCUNHO = Platform.OS !== 'web';
const VALIDADE_MS = 24 * 60 * 60 * 1000;
const OPCOES: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export type ChaveRascunho = 'rascunho.recebimento' | 'rascunho.saida';
const TODAS: ChaveRascunho[] = ['rascunho.recebimento', 'rascunho.saida'];

interface Guardado<T> { salvoEm: number; dados: T }

export async function apagarRascunho(chave: ChaveRascunho): Promise<void> {
  if (!USA_RASCUNHO) return;
  await SecureStore.deleteItemAsync(chave, OPCOES).catch(() => undefined);
}

/** Ao sair da conta: nenhum rascunho fica no aparelho. */
export async function apagarTodosOsRascunhos(): Promise<void> {
  await Promise.all(TODAS.map(apagarRascunho));
}

interface Opcoes<T> {
  /** O que está no formulário agora; null quando não há nada a guardar (vazio, enviando ou já salvo). */
  dados: T | null;
  /** Chamado uma vez, ao abrir a tela, se houver um rascunho válido. */
  restaurar: (dados: T) => void;
  /** false quando a tela foi aberta já com dados (ex.: pelo detalhe de um cliente): não restaura. */
  podeRestaurar?: boolean;
}

export function useRascunho<T>(chave: ChaveRascunho, { dados, restaurar, podeRestaurar = true }: Opcoes<T>): void {
  const dadosRef = useRef(dados);
  const restaurarRef = useRef(restaurar);
  useEffect(() => {
    dadosRef.current = dados;
    restaurarRef.current = restaurar;
  });

  // Ao abrir: devolve o rascunho (se houver) e o apaga, para não voltar duas vezes.
  useEffect(() => {
    if (!USA_RASCUNHO) return;
    let ativo = true;
    (async () => {
      const texto = await SecureStore.getItemAsync(chave, OPCOES).catch(() => null);
      if (!texto) return;
      await apagarRascunho(chave);
      if (!ativo || !podeRestaurar || modoDemoAtivo()) return;
      try {
        const guardado = JSON.parse(texto) as Guardado<T>;
        if (Date.now() - guardado.salvoEm <= VALIDADE_MS) restaurarRef.current(guardado.dados);
      } catch {
        // Rascunho ilegível: ignora.
      }
    })();
    return () => { ativo = false; };
    // Só ao abrir a tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  // Indo para segundo plano: guarda. Voltando: apaga (a tela continua aberta com tudo na memória).
  useEffect(() => {
    if (!USA_RASCUNHO) return;
    const sub = AppState.addEventListener('change', (situacao) => {
      if (situacao === 'background') {
        const atual = dadosRef.current;
        if (atual === null || modoDemoAtivo()) return;
        const guardado: Guardado<T> = { salvoEm: Date.now(), dados: atual };
        SecureStore.setItemAsync(chave, JSON.stringify(guardado), OPCOES).catch(() => undefined);
      } else if (situacao === 'active') {
        apagarRascunho(chave);
      }
    });
    return () => {
      sub.remove();
      // Saiu da tela de propósito: o rascunho não serve mais.
      apagarRascunho(chave);
    };
  }, [chave]);
}
