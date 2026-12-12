import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { historicoApi } from '../services/api';
import { Atividade } from '../types';

const TAMANHO_PAGINA = 30;

/**
 * Histórico em páginas (GET /api/activities?page=&size=). Ao abrir a tela (ou puxar para atualizar)
 * busca a primeira página; ao rolar até o fim, `carregarMais` busca a próxima.
 */
export function useHistoricoPaginado() {
  const [itens, setItens] = useState<Atividade[] | null>(null);
  const [totalItens, setTotalItens] = useState(0);
  const [carregando, setCarregando] = useState(true);
  /** Só a recarga que a pessoa pediu (puxar a tela): é ela que liga o indicador. */
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erroMais, setErroMais] = useState<string | null>(null);
  const proximaPagina = useRef(0);
  // Cada recarga ganha um número: respostas de uma recarga antiga são ignoradas.
  const geracao = useRef(0);
  const ocupado = useRef(false);

  const buscarDoInicio = useCallback(() => {
    const g = ++geracao.current;
    ocupado.current = true;
    setCarregando(true);
    setErro(null);
    setErroMais(null);
    historicoApi.listar({ pagina: 0, tamanho: TAMANHO_PAGINA })
      .then((p) => {
        if (g !== geracao.current) return;
        setItens(p.itens);
        setTotalItens(p.totalItens);
        proximaPagina.current = 1;
      })
      .catch((e) => g === geracao.current && setErro(e instanceof Error ? e.message : 'Não foi possível carregar o histórico.'))
      .finally(() => {
        if (g !== geracao.current) return;
        ocupado.current = false;
        setCarregando(false);
        setAtualizando(false);
        setCarregandoMais(false); // uma página que estava chegando foi descartada por esta recarga
      });
  }, []);

  useFocusEffect(buscarDoInicio);

  const recarregar = useCallback(() => {
    setAtualizando(true);
    buscarDoInicio();
  }, [buscarDoInicio]);

  const temMais = !!itens && itens.length < totalItens;

  const carregarMais = useCallback(() => {
    if (ocupado.current || !temMais) return;
    const g = geracao.current;
    ocupado.current = true;
    setCarregandoMais(true);
    setErroMais(null);
    historicoApi.listar({ pagina: proximaPagina.current, tamanho: TAMANHO_PAGINA })
      .then((p) => {
        if (g !== geracao.current) return;
        // Evita repetir uma linha se algo novo entrou no topo enquanto a pessoa rolava.
        setItens((atuais) => {
          const vistos = new Set((atuais ?? []).map((a) => a.id));
          return [...(atuais ?? []), ...p.itens.filter((a) => !vistos.has(a.id))];
        });
        setTotalItens(p.totalItens);
        proximaPagina.current += 1;
      })
      .catch((e) => g === geracao.current && setErroMais(e instanceof Error ? e.message : 'Não foi possível carregar mais.'))
      .finally(() => {
        if (g !== geracao.current) return;
        ocupado.current = false;
        setCarregandoMais(false);
      });
  }, [temMais]);

  return { itens, carregando, atualizando, erro, recarregar, carregarMais, carregandoMais, erroMais, temMais };
}
