import { Stack, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { ReactNode, useCallback } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { canto, cor, espacamentoTitulo, fonte } from '../theme/opcaoC';
import { mostrarDigitado, Tecla } from './NumericKeypad';
import { BotaoPrincipal, BotaoVoltar, Teclado } from './PecasOpcaoC';

/*
 * Layout das telas Nova entrada e Nova saída (Opção C):
 *  - metade de cima colorida: voltar + título, "João vai pagar", o valor em 72/800, chips e a linha de resumo;
 *  - folha branca por baixo, no alcance do polegar: teclado 3x4 e o botão de salvar (58).
 * Só aparência: o que cada tecla faz e o que o botão salva continuam na tela que usa este layout.
 */

const LARGURA_MAXIMA = 560;

interface Props {
  titulo: string;
  fundo: string;
  /** Ex.: "João vai pagar". */
  rotuloValor: string;
  /** Texto digitado ("1234,5"); vazio mostra R$ 0. */
  valorTxt: string;
  erroValor?: string | null;
  /** Chips (cliente, data, forma de pagamento...). */
  chips: ReactNode;
  /** Linha de resumo abaixo dos chips ("Fica faltando R$ 50"). */
  resumo?: ReactNode;
  /** Conteúdo extra abaixo do resumo (ex.: campo de observação). */
  extra?: ReactNode;
  onTecla: (t: Tecla) => void;
  onLimpar: () => void;
  botao: { rotulo: string; onPress: () => void; desabilitado: boolean; carregando: boolean; dica: string };
  /** Por que o botão está desabilitado (escrito logo abaixo dele). */
  motivo?: string | null;
  /** Esconde o formulário do leitor de tela (janela de confirmação aberta por cima). */
  escondido?: boolean;
  /** Janela por cima (confirmação de envio). */
  sobreposicao?: ReactNode;
}

export function TelaDeValor(p: Props) {
  const insets = useSafeAreaInsets();

  // Fundo claro: ícones da barra de status escuros enquanto esta tela estiver na frente.
  useFocusEffect(useCallback(() => {
    setStatusBarStyle('dark');
    return () => setStatusBarStyle('light');
  }, []));

  const valor = `R$ ${p.valorTxt ? mostrarDigitado(p.valorTxt) : '0'}`;

  return (
    // KeyboardAvoidingView: o teclado do sistema (observação) não cobre o campo.
    <KeyboardAvoidingView style={[styles.tela, { backgroundColor: p.fundo }]} behavior="padding">
      <Stack.Screen options={{ title: p.titulo }} />
      <ScrollView
        contentContainerStyle={styles.rolagem}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        importantForAccessibility={p.escondido ? 'no-hide-descendants' : 'auto'}
      >
        <View style={[styles.topo, { paddingTop: insets.top + 8 }]}>
          <View style={styles.cabecalho}>
            <BotaoVoltar />
            <Text style={styles.titulo} accessibilityRole="header">{p.titulo}</Text>
            <View style={styles.vagaDireita} />
          </View>

          <View style={styles.blocoValor} accessible accessibilityLabel={`${p.rotuloValor}: ${valor}`} accessibilityLiveRegion="polite">
            <Text style={styles.rotuloValor} numberOfLines={1}>{p.rotuloValor}</Text>
            <Text
              style={[styles.valor, !p.valorTxt && styles.valorVazio]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.5}
            >
              {valor}
            </Text>
          </View>
          {!!p.erroValor && (
            <Text style={styles.erro} accessibilityRole="alert" accessibilityLiveRegion="polite">{p.erroValor}</Text>
          )}

          <View style={styles.chips}>{p.chips}</View>
          {p.resumo}
          {p.extra}
        </View>

        <View style={[styles.folha, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.alca} />
          <View style={styles.conteudoFolha}>
            <Teclado onTecla={p.onTecla} onLimpar={p.onLimpar} />
            <BotaoPrincipal
              rotulo={p.botao.rotulo}
              onPress={p.botao.onPress}
              desabilitado={p.botao.desabilitado}
              carregando={p.botao.carregando}
              dica={p.botao.dica}
            />
            {/* Botão cinza sem explicação confunde: o motivo fica escrito logo abaixo. */}
            {!!p.motivo && <Text style={styles.motivo}>{p.motivo}</Text>}
          </View>
        </View>
      </ScrollView>
      {p.sobreposicao}
    </KeyboardAvoidingView>
  );
}

/** "Fica faltando R$ 50": texto centralizado com o valor em negrito. */
export function LinhaResumo({ children, rotuloAcessivel }: { children: ReactNode; rotuloAcessivel: string }) {
  return (
    <Text style={styles.resumo} accessibilityLabel={rotuloAcessivel} accessibilityLiveRegion="polite">{children}</Text>
  );
}

export const estiloResumoForte = { fontFamily: fonte.tituloForte } as const;

const styles = StyleSheet.create({
  tela: { flex: 1 },
  rolagem: { flexGrow: 1 },

  topo: {
    width: '100%', maxWidth: LARGURA_MAXIMA, alignSelf: 'center',
    paddingHorizontal: 20, paddingBottom: 24, gap: 14, alignItems: 'center',
  },
  cabecalho: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center' },
  titulo: { flex: 1, textAlign: 'center', fontFamily: fonte.textoForte, fontSize: 17, color: cor.musgo },
  vagaDireita: { width: 44 },

  blocoValor: { alignSelf: 'stretch', alignItems: 'center', paddingTop: 12 },
  rotuloValor: { fontFamily: fonte.textoMedio, fontSize: 16, color: cor.textoSecundario },
  valor: {
    fontFamily: fonte.tituloForte, fontSize: 72, lineHeight: 84, letterSpacing: espacamentoTitulo(72),
    color: cor.musgo, fontVariant: ['tabular-nums'],
  },
  valorVazio: { opacity: 0.35 },
  erro: { fontFamily: fonte.textoSemi, fontSize: 15, color: cor.negativo, textAlign: 'center' },

  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  resumo: { fontFamily: fonte.textoSemi, fontSize: 16, color: cor.musgo, textAlign: 'center' },

  folha: {
    marginTop: 'auto', backgroundColor: cor.superficie,
    borderTopLeftRadius: canto.folha, borderTopRightRadius: canto.folha, paddingTop: 10,
  },
  alca: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: '#D9DDD4', marginBottom: 14 },
  conteudoFolha: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: 16, gap: 14 },
  motivo: { fontFamily: fonte.textoMedio, fontSize: 15, color: cor.textoSecundario, textAlign: 'center' },
});
