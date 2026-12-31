import { ReactNode, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useEstiloEscala, usePressColor, usePressMotion } from '../hooks/usePressMotion';
import { canto, cor, espacamentoTitulo, fonte, movimento, tamanho } from '../theme/opcaoC';
import { useVoltar } from './BackButton';
import { IconBackspace, IconChevronLeft, IconClose, IconPlus, IconSearch } from './icons';
import { Tecla } from './NumericKeypad';

/*
 * Peças do novo visual (Opção C) usadas pelos formulários: chip, botão principal, voltar e teclado.
 * Só aparência: a lógica (o que cada tecla faz, o que salva) continua nas telas e no NumericKeypad.
 */

/** Chip em pílula de 36 de altura (toque de 44 com a folga). Encolhe para 0,96 ao tocar. */
export function Chip({ rotulo, icone, selecionado, destaque, erro, onPress, dica, rotuloAcessivel, fundo, largo }: {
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
  /** Divide a linha em partes iguais com os outros chips largos dela, com 44 de altura. */
  largo?: boolean;
}) {
  const { onPressIn, onPressOut, progresso } = usePressMotion();
  const escala = useEstiloEscala(progresso, movimento.escalaToque);
  const escuro = selecionado || destaque;
  const corTexto = escuro ? cor.sobreEscuro : erro ? cor.negativo : cor.musgo;
  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      hitSlop={largo ? undefined : (tamanho.toqueMinimo - tamanho.chip) / 2}
      style={largo && styles.celulaLarga}
      accessibilityRole="button"
      accessibilityLabel={rotuloAcessivel ?? rotulo}
      accessibilityHint={dica}
      accessibilityState={selecionado !== undefined ? { selected: selecionado } : undefined}
    >
      <Animated.View
        style={[
          styles.chip,
          largo && styles.chipLargo,
          { backgroundColor: escuro ? cor.musgo : erro ? cor.erroFundo : fundo ?? cor.superficie },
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

/** Botão principal de 58 (musgo, texto branco). Carregando: círculo girando e, se houver, o texto de espera. */
export function BotaoPrincipal({ rotulo, onPress, desabilitado, carregando, rotuloCarregando, dica, fundo, icone, secundario }: {
  rotulo: string; onPress: () => void; desabilitado?: boolean; carregando?: boolean; rotuloCarregando?: string; dica?: string;
  /** Fundo no lugar do musgo (ex.: saída usa o vinho) ou do branco, no secundário. */
  fundo?: string;
  icone?: (cor: string) => ReactNode;
  /** Botão branco com texto musgo (ação secundária). */
  secundario?: boolean;
}) {
  const { onPressIn, onPressOut, progresso } = usePressMotion();
  const escala = useEstiloEscala(progresso, movimento.escalaBotao);
  const inativo = desabilitado || carregando;
  const corTexto = secundario ? cor.musgo : cor.sobreEscuro;
  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={inativo}
      accessibilityRole="button"
      accessibilityLabel={carregando && rotuloCarregando ? rotuloCarregando : rotulo}
      accessibilityHint={dica}
      accessibilityState={{ disabled: !!desabilitado, busy: !!carregando }}
    >
      <Animated.View
        style={[
          styles.principal,
          secundario ? [styles.principalSecundario, !!fundo && { backgroundColor: fundo }] : fundo ? { backgroundColor: fundo } : styles.principalSombra,
          desabilitado && styles.principalInativo,
          escala,
        ]}
      >
        {carregando ? (
          <View style={styles.linhaCarregando}>
            <ActivityIndicator color={corTexto} />
            {!!rotuloCarregando && <Text style={[styles.textoPrincipal, { color: corTexto }]}>{rotuloCarregando}</Text>}
          </View>
        ) : (
          <View style={styles.linhaCarregando}>
            {icone?.(desabilitado ? cor.textoSecundario : corTexto)}
            <Text style={[styles.textoPrincipal, { color: corTexto }, desabilitado && styles.textoPrincipalInativo]}>{rotulo}</Text>
          </View>
        )}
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

/** "+ Novo" em pílula musgo, no canto de cima das listas. */
export function BotaoNovo({ onPress, rotuloAcessivel }: { onPress: () => void; rotuloAcessivel: string }) {
  const { onPressIn, onPressOut, progresso } = usePressMotion();
  const escala = useEstiloEscala(progresso, movimento.escalaToque);
  return (
    <Pressable onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} accessibilityRole="button" accessibilityLabel={rotuloAcessivel}>
      <Animated.View style={[styles.novo, escala]}>
        <IconPlus size={18} color={cor.sobreEscuro} strokeWidth={3} />
        <Text style={styles.textoNovo}>Novo</Text>
      </Animated.View>
    </Pressable>
  );
}

/** Campo de busca branco em pílula, com lupa e botão de limpar. */
export function CampoBusca({ valor, onMudar, placeholder, rotuloAcessivel }: {
  valor: string; onMudar: (t: string) => void; placeholder: string; rotuloAcessivel?: string;
}) {
  const [foco, setFoco] = useState(false);
  return (
    <View style={[styles.busca, foco && styles.buscaFoco]}>
      <IconSearch size={20} color={cor.textoSecundario} strokeWidth={2.2} />
      <TextInput
        value={valor}
        onChangeText={onMudar}
        placeholder={placeholder}
        placeholderTextColor={cor.textoSecundario}
        accessibilityLabel={rotuloAcessivel ?? placeholder}
        returnKeyType="search"
        autoCorrect={false}
        maxLength={150}
        onFocus={() => setFoco(true)}
        onBlur={() => setFoco(false)}
        style={styles.campoBusca}
      />
      {!!valor && (
        <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)}>
          <Pressable accessibilityRole="button" accessibilityLabel="Limpar busca" onPress={() => onMudar('')} hitSlop={6} style={styles.limpar}>
            <IconClose size={18} color={cor.textoSecundario} strokeWidth={2.4} />
          </Pressable>
        </Animated.View>
      )}
    </View>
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
  celulaLarga: { flex: 1 },
  chipLargo: { minHeight: tamanho.toqueMinimo, justifyContent: 'center' },
  chipErro: { borderWidth: 2, borderColor: cor.negativo },
  textoChip: { fontFamily: fonte.textoSemi, fontSize: 15, maxWidth: 200 },

  principal: {
    minHeight: tamanho.botaoPrincipal, borderRadius: canto.botao, backgroundColor: cor.musgo, paddingVertical: 12,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24,
  },
  principalSombra: { shadowColor: '#13261A', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
  principalSecundario: { backgroundColor: cor.superficie },
  principalInativo: { backgroundColor: '#E2E5DE', shadowOpacity: 0, elevation: 0 },
  linhaCarregando: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  textoPrincipal: { fontFamily: fonte.textoForte, fontSize: 17, color: cor.sobreEscuro },
  textoPrincipalInativo: { color: cor.textoSecundario },

  voltar: {
    width: tamanho.toqueMinimo, height: tamanho.toqueMinimo, borderRadius: tamanho.toqueMinimo / 2,
    backgroundColor: 'rgba(255,255,255,0.7)', alignItems: 'center', justifyContent: 'center',
  },

  novo: {
    minHeight: tamanho.toqueMinimo, borderRadius: canto.pilula, backgroundColor: cor.musgo,
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16,
  },
  textoNovo: { fontFamily: fonte.textoForte, fontSize: 15, color: cor.sobreEscuro },
  busca: {
    minHeight: tamanho.busca, borderRadius: canto.pilula, backgroundColor: cor.superficie,
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 16, paddingRight: 6,
    borderWidth: 2, borderColor: 'transparent',
  },
  buscaFoco: { borderColor: cor.musgo },
  campoBusca: { flex: 1, minWidth: 0, minHeight: tamanho.busca - 4, outlineStyle: 'solid', outlineWidth: 0, fontFamily: fonte.textoMedio, fontSize: 16, color: cor.musgo },
  limpar: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: cor.tecla },

  grade: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },
  celula: { width: '33.333%', padding: 5 },
  tecla: {
    height: tamanho.tecla, borderRadius: canto.tecla, backgroundColor: cor.tecla,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  teclaPressionada: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#DCE0D7' },
  textoTecla: { fontFamily: fonte.titulo, fontSize: 28, letterSpacing: espacamentoTitulo(28), color: cor.musgo },
});
