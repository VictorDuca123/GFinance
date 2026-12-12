import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Periodo } from '../types';
import { Button } from './Button';
import { CampoData } from './MiniCalendario';

interface Props {
  obrigatorio?: boolean;
  textoBotao?: string;
  onApply: (periodo: Periodo) => void;
}

/**
 * Datas inicial e final, cada uma com o mini calendário suspenso (canvas, tela 16), escolhidas uma de cada vez.
 * O erro aparece junto do campo que precisa ser corrigido.
 */
export function PeriodFilter({ obrigatorio = false, textoBotao = 'Filtrar', onApply }: Props) {
  const estreita = useWindowDimensions().width < 600; // os botões descem para uma linha só deles
  const [inicio, setInicio] = useState(''); // aaaa-mm-dd ou ''
  const [fim, setFim] = useState('');
  const [erroInicio, setErroInicio] = useState<string | null>(null);
  const [erroFim, setErroFim] = useState<string | null>(null);

  function aplicar() {
    const eI = obrigatorio && !inicio ? 'Escolha a data inicial.' : null;
    let eF = obrigatorio && !fim ? 'Escolha a data final.' : null;
    if (!eF && inicio && fim && fim < inicio) eF = 'A data final não pode ser antes da inicial.';
    setErroInicio(eI);
    setErroFim(eF);
    if (eI || eF) return;
    onApply({ dataInicio: inicio || null, dataFim: fim || null });
  }

  function limpar() {
    setInicio('');
    setFim('');
    setErroInicio(null);
    setErroFim(null);
    onApply({ dataInicio: null, dataFim: null });
  }

  return (
    <View style={styles.linha}>
      <View style={styles.campo}>
        <CampoData rotulo="Data inicial" valor={inicio} onChange={(d) => { setInicio(d); setErroInicio(null); }} erro={erroInicio} />
      </View>
      <View style={styles.campo}>
        <CampoData rotulo="Data final" valor={fim} onChange={(d) => { setFim(d); setErroFim(null); }} erro={erroFim} />
      </View>
      {/* Alinhado com os campos: rótulo de ~21 dp + 8 dp de espaço acima deles. */}
      <View style={[styles.botoes, estreita && styles.botoesEmbaixo]}>
        <Button label={textoBotao} onPress={aplicar} compact />
        {!obrigatorio && <Button label="Limpar" variant="ghost" onPress={limpar} compact />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 16 },
  campo: { flexGrow: 1, flexBasis: 200 },
  botoes: { flexDirection: 'row', gap: 12, paddingTop: 31 },
  botoesEmbaixo: { paddingTop: 0, width: '100%' },
});
