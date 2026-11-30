import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { usePressColor } from '../hooks/usePressMotion';
import { colors, fonts, radius } from '../constants/theme';
import { IconBackspace } from './icons';

export type Tecla = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | ',' | 'apagar';

const TECLAS: Tecla[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'apagar'];
const MAX_INTEIROS = 10; // o banco guarda até 10 dígitos antes da vírgula (DECIMAL 12,2)

/**
 * Aplica uma tecla ao texto do valor ("1234,5"). Regras: uma vírgula só, até 2 casas,
 * até 10 dígitos inteiros, sem zeros à esquerda e "," vira "0,".
 */
export function aplicarTecla(atual: string, tecla: Tecla): string {
  if (tecla === 'apagar') return atual.slice(0, -1);
  const [inteiro, decimal] = atual.split(',');
  if (tecla === ',') {
    if (atual.includes(',')) return atual;
    return (atual || '0') + ',';
  }
  if (decimal !== undefined) return decimal.length >= 2 ? atual : atual + tecla;
  if (inteiro.length >= MAX_INTEIROS) return atual;
  if (inteiro === '0') return tecla; // troca o zero inicial
  return atual + tecla;
}

/** "1234,5" → "1.234,5" (separador de milhar só para mostrar). */
export function mostrarDigitado(texto: string): string {
  const [inteiro, decimal] = texto.split(',');
  const comPontos = (inteiro || '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return decimal !== undefined ? `${comPontos},${decimal}` : comPontos;
}

/**
 * Máscara de moeda para um campo de texto, com as MESMAS regras do teclado (aplicarTecla).
 * Recebe o que está no campo (ex.: "1.234,5") e devolve o texto "cru" ("1234,5").
 * Mostre no campo com mostrarDigitado(cru) e converta com parseMoney(cru).
 * Um "." recém-digitado no fim (teclado com ponto decimal) vale como vírgula; os outros pontos são
 * os separadores de milhar que a própria máscara pôs (ao apagar "1.234" → "1.23", vira "123").
 */
export function mascararMoeda(digitado: string): string {
  let texto = digitado;
  if (!texto.includes(',')) texto = texto.replace(/\.$/, ',');
  let cru = '';
  for (const ch of texto.replace(/\./g, '')) {
    if (/\d/.test(ch)) cru = aplicarTecla(cru, ch as Tecla);
    else if (ch === ',') cru = aplicarTecla(cru, ',');
  }
  return cru;
}

interface TecladoProps {
  onTecla: (t: Tecla) => void;
  /** Segurar "apagar" limpa tudo. */
  onLimpar?: () => void;
  desabilitado?: boolean;
}

/** Teclado numérico do canvas: 3 colunas, teclas de 70 dp, fundo musgo claro que escurece ao tocar. */
export function NumericKeypad({ onTecla, onLimpar, desabilitado }: TecladoProps) {
  return (
    <View style={styles.grade}>
      {TECLAS.map((t) => (
        <TeclaBotao key={t} tecla={t} onTecla={onTecla} onLimpar={onLimpar} desabilitado={desabilitado} />
      ))}
    </View>
  );
}

/** Uma tecla: escurece para #C9D8C2 na hora do toque e volta em 150 ms, sem quique e sem encolher. */
function TeclaBotao({ tecla: t, onTecla, onLimpar, desabilitado }: TecladoProps & { tecla: Tecla }) {
  const fundo = usePressColor(150);
  return (
    <View style={styles.celula}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t === 'apagar' ? 'Apagar' : t === ',' ? 'Vírgula' : t}
        accessibilityHint={t === 'apagar' && onLimpar ? 'Segure para apagar tudo' : undefined}
        disabled={desabilitado}
        onPress={() => onTecla(t)}
        onLongPress={t === 'apagar' ? onLimpar : undefined}
        onPressIn={fundo.onPressIn}
        onPressOut={fundo.onPressOut}
        style={styles.tecla}
      >
        <Animated.View style={[styles.teclaPressionada, fundo.estilo]} pointerEvents="none" />
        {t === 'apagar'
          ? <IconBackspace size={30} color={colors.ink} strokeWidth={2.2} />
          : <Text style={styles.texto}>{t}</Text>}
      </Pressable>
    </View>
  );
}

interface MostradorProps {
  rotulo: string;
  /** Texto digitado ("1234,5") ou valor já formatado. */
  valor: string;
  /** Campo que o teclado está editando agora. */
  ativo?: boolean;
  erro?: boolean;
  onPress?: () => void;
}

/** Mostrador de valor ao lado do teclado: rótulo à esquerda, "R$ 1.234,56" grande à direita. */
export function ValueDisplay({ rotulo, valor, ativo, erro, onPress }: MostradorProps) {
  const vazio = !valor;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${rotulo}: ${vazio ? 'vazio' : `R$ ${mostrarDigitado(valor)}`}`}
      accessibilityState={onPress ? { selected: !!ativo } : undefined}
      onPress={onPress}
      disabled={!onPress}
      style={[styles.mostrador, ativo && styles.mostradorAtivo, erro && styles.mostradorErro]}
    >
      <Text style={styles.rotulo}>{rotulo}</Text>
      <View style={styles.valorLinha}>
        <Text style={styles.moeda}>R$</Text>
        <Text style={[styles.valor, vazio && styles.valorVazio]} numberOfLines={1} adjustsFontSizeToFit>
          {vazio ? '0,00' : mostrarDigitado(valor)}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grade: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },
  celula: { width: '33.333%', padding: 5 },
  tecla: {
    height: 70,
    borderRadius: radius.key,
    backgroundColor: colors.tintSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teclaPressionada: { ...StyleSheet.absoluteFill, borderRadius: radius.key, backgroundColor: colors.pressedKey },
  texto: { fontFamily: fonts.bold, fontSize: 26, color: colors.ink },

  mostrador: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 22,
    borderRadius: radius.button,
    borderWidth: 3,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  mostradorAtivo: { borderColor: colors.moss },
  mostradorErro: { borderColor: colors.error },
  rotulo: { fontFamily: fonts.bold, fontSize: 17, color: colors.muted },
  valorLinha: { flexShrink: 1, flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  moeda: { fontFamily: fonts.semibold, fontSize: 20, color: colors.muted },
  valor: { flexShrink: 1, fontFamily: fonts.heavy, fontSize: 30, color: colors.ink, fontVariant: ['tabular-nums'] },
  valorVazio: { color: colors.muted },
});
