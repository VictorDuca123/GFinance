import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Periodo } from '../types';
import { dateBRToISO, maskDate } from '../utils/format';
import { Button } from './Button';
import { FormField } from './FormField';

interface Props {
  obrigatorio?: boolean;
  textoBotao?: string;
  onApply: (periodo: Periodo) => void;
}

/** Datas inicial e final (dd/mm/aaaa) com o erro junto do campo que precisa ser corrigido. */
export function PeriodFilter({ obrigatorio = false, textoBotao = 'Filtrar', onApply }: Props) {
  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');
  const [erroInicio, setErroInicio] = useState<string | null>(null);
  const [erroFim, setErroFim] = useState<string | null>(null);

  function aplicar() {
    const di = inicio ? dateBRToISO(inicio) : null;
    const df = fim ? dateBRToISO(fim) : null;
    const eI = inicio && !di ? 'Data inválida. Use dd/mm/aaaa.' : obrigatorio && !inicio ? 'Informe a data inicial.' : null;
    let eF = fim && !df ? 'Data inválida. Use dd/mm/aaaa.' : obrigatorio && !fim ? 'Informe a data final.' : null;
    if (!eF && di && df && df < di) eF = 'A data final não pode ser antes da inicial.';
    setErroInicio(eI);
    setErroFim(eF);
    if (eI || eF) return;
    onApply({ dataInicio: di, dataFim: df });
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
        <FormField
          label="Data inicial"
          value={inicio}
          onChangeText={(t) => { setInicio(maskDate(t)); setErroInicio(null); }}
          placeholder="dd/mm/aaaa"
          keyboardType="numeric"
          maxLength={10}
          error={erroInicio}
        />
      </View>
      <View style={styles.campo}>
        <FormField
          label="Data final"
          value={fim}
          onChangeText={(t) => { setFim(maskDate(t)); setErroFim(null); }}
          placeholder="dd/mm/aaaa"
          keyboardType="numeric"
          maxLength={10}
          error={erroFim}
        />
      </View>
      {/* Alinhado com os campos: rótulo de ~21 dp + 8 dp de espaço acima deles. */}
      <View style={styles.botoes}>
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
});
