import { Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { duplicadosApi } from '../services/api';
import { canto, cor, espacamentoTitulo, fonte } from '../theme/opcaoC';
import { Duplicado, RegistroParecido } from '../types';
import { comHora, formatCurrency, formatDate, todayISO } from '../utils/format';
import { vibrar } from '../utils/vibrar';
import { IconWarning } from './icons';
import { BotaoPrincipal } from './PecasOpcaoC';

/*
 * Aviso no topo do Início: um registro que pode ser repetido, com os dois lado a lado para comparar.
 * Mostra um por vez. "Excluir" abre a confirmação de sempre e apaga só o segundo; "Manter" fica com os dois
 * e não avisa mais, em nenhum aparelho.
 */

const chaveDe = (d: Duplicado) => `${d.tipo}:${d.repetido.id}`;

export function DuplicadosNoInicio({ duplicados }: { duplicados: Duplicado[] }) {
  const router = useRouter();
  const [mantidos, setMantidos] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const lista = duplicados.filter((d) => !mantidos.includes(chaveDe(d)));
  const atual = lista[0];
  if (!atual) return null;
  const entrada = atual.tipo === 'RECEBIMENTO';

  async function manter() {
    if (salvando) return;
    setSalvando(true);
    setErro(null);
    try {
      await duplicadosApi.manter(atual.tipo, atual.repetido.id);
      setMantidos((m) => [...m, chaveDe(atual)]);
      vibrar.sucesso();
      AccessibilityInfo.announceForAccessibility('Os dois registros foram mantidos');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar. Tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  function excluir() {
    setErro(null);
    router.push((entrada
      ? `/clientes/${atual.pessoaId}/apagar-entrada?entradaId=${atual.repetido.id}`
      : `/fornecedores/${atual.pessoaId}/apagar-saida?saidaId=${atual.repetido.id}`) as Href);
  }

  return (
    <View style={styles.cartao}>
      <View style={styles.topo} accessibilityRole="alert">
        <IconWarning size={22} color={cor.receberTexto} strokeWidth={2.2} />
        <Text style={styles.titulo} accessibilityRole="header">{entrada ? 'Entrada repetida?' : 'Saída repetida?'}</Text>
        {lista.length > 1 && <Text style={styles.contagem}>1 de {lista.length}</Text>}
      </View>
      <View style={styles.pessoa}>
        <Text style={styles.nome} numberOfLines={2}>{atual.pessoaNome}</Text>
        <Text style={styles.valor}>{formatCurrency(atual.valor)}</Text>
      </View>
      <View style={styles.registros}>
        <Linha rotulo="1º registro" registro={atual.original} />
        <View style={styles.divisoria} />
        <Linha rotulo="2º registro" registro={atual.repetido} />
      </View>
      {!!erro && <Text style={styles.erro} accessibilityRole="alert">{erro}</Text>}
      <View style={styles.botoes}>
        <View style={styles.botao}>
          <BotaoPrincipal rotulo="Manter" onPress={manter} carregando={salvando} secundario dica="Fica com os dois registros e não avisa mais" />
        </View>
        <View style={styles.botao}>
          <BotaoPrincipal rotulo="Excluir" onPress={excluir} desabilitado={salvando} fundo={cor.negativo} dica="Pede a confirmação e apaga só o segundo registro" />
        </View>
      </View>
      <Text style={styles.nota}>Excluir apaga só o 2º registro.</Text>
    </View>
  );
}

function Linha({ rotulo, registro: r }: { rotulo: string; registro: RegistroParecido }) {
  const dia = r.data === todayISO() ? `Hoje, ${formatDate(r.data)}` : formatDate(r.data);
  const extra = [r.nomeResponsavel && `por ${r.nomeResponsavel}`, r.detalhe].filter(Boolean).join(' · ');
  return (
    <View style={styles.linha} accessible>
      <Text style={styles.rotulo}>{rotulo}</Text>
      <Text style={styles.quando}>{comHora(dia, r.data, r.dataHora)}</Text>
      {!!extra && <Text style={styles.extra}>{extra}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  cartao: { backgroundColor: cor.receberFundo, borderRadius: canto.bloco, padding: 16, gap: 12 },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titulo: { flex: 1, fontFamily: fonte.tituloForte, fontSize: 22, letterSpacing: espacamentoTitulo(22), color: cor.receberTexto },
  contagem: { fontFamily: fonte.textoSemi, fontSize: 14, color: cor.receberTexto },
  pessoa: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nome: { flex: 1, fontFamily: fonte.textoForte, fontSize: 17, color: cor.musgo },
  valor: { fontFamily: fonte.textoForte, fontSize: 17, color: cor.musgo, fontVariant: ['tabular-nums'] },
  registros: { backgroundColor: cor.superficie, borderRadius: canto.tecla, paddingHorizontal: 14 },
  divisoria: { height: 1, backgroundColor: cor.divisoria },
  linha: { paddingVertical: 12, gap: 2 },
  rotulo: { fontFamily: fonte.textoMedio, fontSize: 13, color: cor.textoSecundario },
  quando: { fontFamily: fonte.textoSemi, fontSize: 16, color: cor.musgo },
  extra: { fontFamily: fonte.texto, fontSize: 14, color: cor.textoSecundario },
  erro: { fontFamily: fonte.textoSemi, fontSize: 15, color: cor.negativo },
  botoes: { flexDirection: 'row', gap: 10 },
  botao: { flex: 1 },
  nota: { fontFamily: fonte.textoMedio, fontSize: 14, color: cor.receberTexto, textAlign: 'center' },
});
