import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSessao } from '../components/SessaoProvider';
import { ApiError } from '../services/http';

/**
 * Dados de uma tela: busca ao abrir, ao voltar para ela, quando `deps` muda e quando a pessoa entra de novo.
 * `deps` precisa ser feito de valores simples (texto, número, datas em texto), porque é comparado como texto.
 *
 * `loading` é qualquer busca em andamento; `atualizando` é só a que a pessoa pediu (puxar a tela ou "Tentar de novo").
 * O indicador de puxar usa `atualizando`: ligado em `loading`, a lista descia e subia sozinha a cada busca.
 */
export function useScreenData<T>(carregar: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const carregarAtual = useRef(carregar);
  useEffect(() => { carregarAtual.current = carregar; });
  // Cada busca ganha um número: a resposta de uma busca antiga (ou de tela já fechada) é ignorada.
  const geracao = useRef(0);

  const buscar = useCallback(() => {
    const g = ++geracao.current;
    const vale = () => g === geracao.current;
    setLoading(true);
    setError(null);
    carregarAtual.current()
      .then((r) => { if (vale()) setData(r); })
      .catch((e) => { if (vale()) setError(e instanceof ApiError ? e.message : 'Não foi possível carregar os dados.'); })
      .finally(() => {
        if (!vale()) return;
        setLoading(false);
        setAtualizando(false);
      });
  }, []);

  const { acessos } = useSessao();
  const chave = JSON.stringify([acessos, deps]);
  useFocusEffect(
    useCallback(() => {
      if (chave) buscar(); // a chave entra aqui só para buscar de novo quando ela muda
      return () => { geracao.current++; };
    }, [buscar, chave]),
  );

  const reload = useCallback(() => {
    setAtualizando(true);
    buscar();
  }, [buscar]);

  return { data, loading, atualizando, error, reload };
}
