import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { canto, cor, espacamentoTitulo, fonte } from '../theme/opcaoC';
import { comHora, formatCurrency, formatDate, todayISO } from '../utils/format';
import { vibrar } from '../utils/vibrar';
import { FolhaInferior } from './FolhaInferior';
import { IconWarning } from './icons';
import { BotaoPrincipal } from './PecasOpcaoC';

/*
 * Aviso de registro repetido, como nos apps de banco: antes de salvar, confere se já existe um registro com a
 * mesma pessoa e o mesmo valor, num período de 24 horas. Só aparece quando existe um registro assim.
 * Quem decide é a pessoa; o servidor continua aceitando os dois.
 */

const UM_DIA_MS = 24 * 60 * 60 * 1000;

/**
 * Mesmo período (a mesma regra do servidor): registrado há menos de 24 horas, qualquer que seja a data escolhida,
 * ou com a mesma data do registro novo, mesmo que tenha sido anotado antes disso.
 */
export function noMesmoPeriodo(r: { data: string; dataHora?: string }, data: string): boolean {
  if (r.data === data) return true;
  return !!r.dataHora && Date.now() - new Date(r.dataHora).getTime() < UM_DIA_MS;
}

export interface RegistroIgual { id: number; nome: string; valor: number; data: string; dataHora?: string; detalhe?: string }

const TEXTOS = {
  entrada: {
    um: 'Já existe uma entrada deste cliente com o mesmo valor. Tem certeza que quer salvar outra?',
    varios: (n: number) => `Já existem ${n} entradas deste cliente com o mesmo valor. Tem certeza que quer salvar outra?`,
    fundo: cor.entrouFundo, texto: cor.entrouTexto,
  },
  saida: {
    um: 'Já existe uma saída deste fornecedor com o mesmo valor. Tem certeza que quer salvar outra?',
    varios: (n: number) => `Já existem ${n} saídas deste fornecedor com o mesmo valor. Tem certeza que quer salvar outra?`,
    fundo: cor.saiuFundo, texto: cor.saiuTexto,
  },
} as const;

const TITULO = 'Isso já foi feito';
const MAXIMO_NA_FOLHA = 3;
/** Espera a folha sair antes de abrir a janela dos nomes: o iPhone não abre uma janela enquanto outra fecha. */
const ESPERA_FECHAR_MS = 350;

/**
 * `conferir` devolve null se a pessoa preferiu voltar. Senão, `confirmado` diz se ela viu o aviso e quis salvar outra.
 * `buscar` traz os registros iguais; se a consulta falhar duas vezes, grava sem avisar e a
 * tela inicial mostra o repetido depois.
 */
export function useAvisoDuplicado(tipo: keyof typeof TEXTOS) {
  const [conferindo, setConferindo] = useState(false);
  const [visivel, setVisivel] = useState(false);
  /** Continua preenchido enquanto a folha sai da tela. */
  const [iguais, setIguais] = useState<RegistroIgual[]>([]);
  const resolver = useRef<((seguir: boolean) => void) | null>(null);
  const montado = useRef(true);
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
      resolver.current?.(false); // saiu da tela com o aviso aberto: nada é gravado
      resolver.current = null;
    };
  }, []);

  async function conferir(buscar: () => Promise<RegistroIgual[]>): Promise<{ confirmado: boolean } | null> {
    setConferindo(true);
    const achados = await buscar().catch(buscar).catch((): RegistroIgual[] => []);
    if (!montado.current) return null;
    setConferindo(false);
    if (achados.length === 0) return { confirmado: false };
    setIguais(achados);
    setVisivel(true);
    vibrar.erro();
    const salvarOutra = await new Promise<boolean>((resolve) => { resolver.current = resolve; });
    return salvarOutra ? { confirmado: true } : null;
  }

  function responder(seguir: boolean) {
    const r = resolver.current;
    if (!r) return; // toque duplo: vale o primeiro
    resolver.current = null;
    setVisivel(false);
    if (seguir) setTimeout(() => r(montado.current), ESPERA_FECHAR_MS);
    else r(false);
  }

  const aviso = <FolhaDuplicado tipo={tipo} visivel={visivel} iguais={iguais} onResponder={responder} />;
  return { conferir, conferindo, aviso };
}

function FolhaDuplicado({ tipo, visivel, iguais, onResponder }: {
  tipo: keyof typeof TEXTOS; visivel: boolean; iguais: RegistroIgual[]; onResponder: (seguir: boolean) => void;
}) {
  const t = TEXTOS[tipo];
  const restantes = iguais.length - MAXIMO_NA_FOLHA;
  return (
    <FolhaInferior visivel={visivel} onFechar={() => onResponder(false)} rotulo={TITULO}>
      <View style={styles.topo} accessibilityRole="alert">
        <View style={styles.icone}><IconWarning size={30} color={cor.receberTexto} strokeWidth={2.1} /></View>
        <Text style={styles.titulo} accessibilityRole="header">{TITULO}</Text>
        <Text style={styles.texto}>
          {iguais.length === 1 ? t.um : t.varios(iguais.length)}
        </Text>
      </View>
      {iguais.length > 0 && (
        <View style={styles.lista}>
          {iguais.slice(0, MAXIMO_NA_FOLHA).map((r) => (
            <View
              key={r.id}
              accessible
              accessibilityLabel={`${r.nome}, ${formatCurrency(r.valor)}, ${comHora(formatDate(r.data), r.data, r.dataHora)}${r.detalhe ? `, ${r.detalhe}` : ''}`}
              style={[styles.registro, { backgroundColor: t.fundo }]}
            >
              <View style={styles.textos}>
                <Text style={[styles.nome, { color: t.texto }]} numberOfLines={2}>{r.nome}</Text>
                <Text style={[styles.detalhe, { color: t.texto }]} numberOfLines={2}>
                  {comHora(r.data === todayISO() ? 'Hoje' : formatDate(r.data), r.data, r.dataHora)}{r.detalhe ? ` · ${r.detalhe}` : ''}
                </Text>
              </View>
              <Text style={[styles.valor, { color: t.texto }]}>{formatCurrency(r.valor)}</Text>
            </View>
          ))}
          {restantes > 0 && <Text style={styles.texto}>e mais {restantes}</Text>}
        </View>
      )}
      <View style={styles.botoes}>
        <BotaoPrincipal rotulo="Não, voltar" onPress={() => onResponder(false)} dica="Nada é gravado e o que você digitou continua na tela" />
        <BotaoPrincipal rotulo="Sim, salvar outra" onPress={() => onResponder(true)} secundario fundo={cor.tecla} dica="Pergunta quem está fazendo e grava" />
      </View>
    </FolhaInferior>
  );
}

const styles = StyleSheet.create({
  topo: { alignItems: 'center', gap: 8 },
  icone: {
    width: 60, height: 60, borderRadius: canto.campo, alignItems: 'center', justifyContent: 'center',
    backgroundColor: cor.receberFundo, marginBottom: 4,
  },
  titulo: { fontFamily: fonte.tituloForte, fontSize: 26, lineHeight: 31, letterSpacing: espacamentoTitulo(26), color: cor.musgo, textAlign: 'center' },
  texto: { fontFamily: fonte.texto, fontSize: 16, lineHeight: 23, color: cor.textoSecundario, textAlign: 'center', maxWidth: 360, alignSelf: 'center' },
  lista: { gap: 8 },
  registro: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 12, paddingHorizontal: 16, borderRadius: canto.cartao },
  textos: { flex: 1, gap: 2 },
  nome: { fontFamily: fonte.textoForte, fontSize: 17 },
  detalhe: { fontFamily: fonte.textoMedio, fontSize: 14 },
  valor: { fontFamily: fonte.textoForte, fontSize: 17, fontVariant: ['tabular-nums'] },
  botoes: { gap: 10, paddingTop: 4 },
});
