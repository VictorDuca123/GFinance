import { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useEstiloEscala, usePressColor, usePressMotion } from '../hooks/usePressMotion';
import { canto, cor, espacamentoTitulo, fonte, movimento, tamanho } from '../theme/opcaoC';
import { useVoltar } from './BackButton';
import { IconBackspace, IconChevronLeft } from './icons';
import { Tecla } from './NumericKeypad';

/*
 * Peças do novo visual (Opção C) usadas pelos formulários: chip, botão principal, voltar e teclado.
 * Só aparência: a lógica (o que cada tecla faz, o que salva) continua nas telas e no NumericKeypad.
 */

/** Chip em pílula de 36 de altura (toque de 44 com a folga). Encolhe para 0,96 ao tocar. */
export function Chip({ rotulo, icone, selecionado, destaque, erro, onPress, dica, rotuloAcessivel, fundo }: {
  rotulo: string;
  icone?: (cor: string) => ReactNode;
  selecionado?: boolean;
  /** Chamada para ação (ex.: cliente ainda não escolhido): musgo, como o selecionado, sem marcar como escolhido. */
  destaque?: boolean;
  erro?: boolean;
  onPress: () => void;
  dica?: string;
  rotuloAcessivel?: string;
  /** Fundo quando não está selecionado (padrão: branco). */
  fundo?: string;
}) {
  const { onPressIn, onPressOut, progresso } = usePressMotion();
  const escala = useEstiloEscala(progresso, movimento.escalaToque);
  const escuro = selecionado || destaque;
  const corTexto = escuro ? cor.sobreEscuro : cor.musgo;
  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      hitSlop={(tamanho.toqueMinimo - tamanho.chip) / 2}
      accessibilityRole="button"
      accessibilityLabel={rotuloAcessivel ?? rotulo}
      accessibilityHint={dica}
      accessibilityState={selecionado !== undefined ? { selected: selecionado } : undefined}
    >
      <Animated.View
        style={[
          styles.chip,
          { backgroundColor: escuro ? cor.musgo : fundo ?? cor.superficie },
          erro && styles.chipErro,
          escala,
        ]}
      >
        {icone?.(corTexto)}
        <Text style={[styles.textoChip, { color: corTexto }]} numberOfLines={1}>{rotulo}</Text>
      </Animated.View>
    </Pressable>
  );
}

/** Botão principal de 58 (musgo, texto branco). Desabilitado: cinza claro com texto secundário. */
export function BotaoPrincipal({ rotulo, onPress, desabilitado, carregando, dica }: {
  rotulo: string; onPress: () => void; desabilitado?: boolean; carregando?: boolean; dica?: string;
}) {
  const { onPressIn, onPressOut, progresso } = usePressMotion();
  const escala = useEstiloEscala(progresso, movimento.escalaToque);
  const inativo = desabilitado || carregando;
  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={inativo}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityHint={dica}
      accessibilityState={{ disabled: !!desabilitado, busy: !!carregando }}
    >
      <Animated.View style={[styles.principal, desabilitado && styles.principalInativo, escala]}>
        {carregando
          ? <ActivityIndicator color={cor.sobreEscuro} />
          : <Text style={[styles.textoPrincipal, desabilitado && styles.textoPrincipalInativo]}>{rotulo}</Text>}
      </Animated.View>
    </Pressable>
  );
}

/** Voltar: círculo branco translúcido de 44 com a seta. */
export function BotaoVoltar() {
  const voltar = useVoltar();
  const { onPressIn, onPressOut, progresso } = usePressMotion();
  const escala = useEstiloEscala(progresso, movimento.escalaToque);
  return (
    <Pressable onPress={voltar} onPressIn={onPressIn} onPressOut={onPressOut} accessibilityRole="button" accessibilityLabel="Voltar">
      <Animated.View style={[styles.voltar, escala]}>
        <IconChevronLeft size={22} color={cor.musgo} strokeWidth={2.4} />
      </Animated.View>
    </Pressable>
  );
}

const TECLAS: Tecla[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'apagar'];

/** Teclado 3x4: teclas de 60, cantos de 18, números em Bricolage 28/700. Segurar "apagar" limpa tudo. */
export function Teclado({ onTecla, onLimpar }: { onTecla: (t: Tecla) => void; onLimpar?: () => void }) {
  return (
    <View style={styles.grade}>
      {TECLAS.map((t) => <TeclaC key={t} tecla={t} onTecla={onTecla} onLimpar={onLimpar} />)}
    </View>
  );
}

function TeclaC({ tecla: t, onTecla, onLimpar }: { tecla: Tecla; onTecla: (t: Tecla) => void; onLimpar?: () => void }) {
  const fundo = usePressColor(150);
  return (
    <View style={styles.celula}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t === 'apagar' ? 'Apagar' : t === ',' ? 'Vírgula' : t}
        accessibilityHint={t === 'apagar' && onLimpar ? 'Segure para apagar tudo' : undefined}
        onPress={() => onTecla(t)}
        onLongPress={t === 'apagar' ? onLimpar : undefined}
        onPressIn={fundo.onPressIn}
        onPressOut={fundo.onPressOut}
        style={styles.tecla}
      >
        <Animated.View style={[styles.teclaPressionada, fundo.estilo]} pointerEvents="none" />
        {t === 'apagar'
          ? <IconBackspace size={26} color={cor.musgo} strokeWidth={2.2} />
          : <Text style={styles.textoTecla}>{t}</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: tamanho.chip, borderRadius: canto.pilula, paddingHorizontal: 14, paddingVertical: 6,
    flexDirection: 'row', alignItems: 'center', gap: 6,
  },
  chipErro: { borderWidth: 2, borderColor: cor.negativo },
  textoChip: { fontFamily: fonte.textoSemi, fontSize: 15, maxWidth: 200 },

  principal: {
    minHeight: tamanho.botaoPrincipal, borderRadius: canto.pilula, backgroundColor: cor.musgo, paddingVertical: 12,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24,
  },
  principalInativo: { backgroundColor: '#E2E5DE' },
  textoPrincipal: { fontFamily: fonte.textoForte, fontSize: 17, color: cor.sobreEscuro },
  textoPrincipalInativo: { color: cor.textoSecundario },

  voltar: {
    width: tamanho.toqueMinimo, height: tamanho.toqueMinimo, borderRadius: tamanho.toqueMinimo / 2,
    backgroundColor: 'rgba(255,255,255,0.7)', alignItems: 'center', justifyContent: 'center',
  },

  grade: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },
  celula: { width: '33.333%', padding: 5 },
  tecla: {
    height: tamanho.tecla, borderRadius: canto.tecla, backgroundColor: cor.tecla,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  teclaPressionada: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#DCE0D7' },
  textoTecla: { fontFamily: fonte.titulo, fontSize: 28, letterSpacing: espacamentoTitulo(28), color: cor.musgo },
});
