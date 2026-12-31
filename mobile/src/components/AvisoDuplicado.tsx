import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { canto, cor, espacamentoTitulo, fonte } from '../theme/opcaoC';
import { formatCurrency, formatDate, todayISO } from '../utils/format';
import { vibrar } from '../utils/vibrar';
import { FolhaInferior } from './FolhaInferior';
import { IconWarning, IconWifiOff } from './icons';
import { BotaoPrincipal } from './PecasOpcaoC';

/*
 * Aviso de registro repetido, como nos apps de banco: antes de salvar, confere se já existe um registro com a
 * mesma pessoa, o mesmo valor e a mesma data. Quem decide é a pessoa; o servidor continua aceitando os dois.
 */

export interface RegistroIgual { id: number; nome: string; valor: number; data: string; detalhe?: string }

const TEXTOS = {
  entrada: {
    pergunta: 'Esta entrada é repetida?',
    um: 'Já existe uma entrada com o mesmo cliente, valor e data:',
    varios: (n: number) => `Já existem ${n} entradas com o mesmo cliente, valor e data:`,
    semConferir: 'Não deu para ver se esta entrada já foi registrada.',
    fundo: cor.entrouFundo, texto: cor.entrouTexto,
  },
  saida: {
    pergunta: 'Esta saída é repetida?',
    um: 'Já existe uma saída com o mesmo fornecedor, valor e data:',
    varios: (n: number) => `Já existem ${n} saídas com o mesmo fornecedor, valor e data:`,
    semConferir: 'Não deu para ver se esta saída já foi registrada.',
    fundo: cor.saiuFundo, texto: cor.saiuTexto,
  },
} as const;

const MAXIMO_NA_FOLHA = 3;
/** Espera a folha sair antes de abrir a janela dos nomes: o iPhone não abre uma janela enquanto outra fecha. */
const ESPERA_FECHAR_MS = 350;

/**
 * `conferir` devolve true para seguir com a gravação e false se a pessoa preferiu voltar.
 * `buscar` traz os registros iguais; se a consulta falhar, a pessoa também é avisada e decide.
 */
export function useAvisoDuplicado(tipo: keyof typeof TEXTOS) {
  const [conferindo, setConferindo] = useState(false);
  const [visivel, setVisivel] = useState(false);
  /** null = não foi possível conferir. Continua preenchido enquanto a folha sai da tela. */
  const [iguais, setIguais] = useState<RegistroIgual[] | null>([]);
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

  async function conferir(buscar: () => Promise<RegistroIgual[]>): Promise<boolean> {
    setConferindo(true);
    const achados = await buscar().catch(() => null);
    if (!montado.current) return false;
    setConferindo(false);
    if (achados?.length === 0) return true;
    setIguais(achados);
    setVisivel(true);
    vibrar.erro();
    return new Promise<boolean>((resolve) => { resolver.current = resolve; });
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
  tipo: keyof typeof TEXTOS; visivel: boolean; iguais: RegistroIgual[] | null; onResponder: (seguir: boolean) => void;
}) {
  const t = TEXTOS[tipo];
  const titulo = iguais ? t.pergunta : 'Não foi possível conferir';
  const Icone = iguais ? IconWarning : IconWifiOff;
  const restantes = (iguais?.length ?? 0) - MAXIMO_NA_FOLHA;
  return (
    <FolhaInferior visivel={visivel} onFechar={() => onResponder(false)} rotulo={titulo}>
      <View style={styles.topo} accessibilityRole="alert">
        <View style={styles.icone}><Icone size={30} color={cor.receberTexto} strokeWidth={2.1} /></View>
        <Text style={styles.titulo} accessibilityRole="header">{titulo}</Text>
        <Text style={styles.texto}>
          {!iguais ? `${t.semConferir} Você pode voltar e tentar de novo.` : iguais.length === 1 ? t.um : t.varios(iguais.length)}
        </Text>
      </View>
      {!!iguais?.length && (
        <View style={styles.lista}>
          {iguais.slice(0, MAXIMO_NA_FOLHA).map((r) => (
            <View
              key={r.id}
              accessible
              accessibilityLabel={`${r.nome}, ${formatCurrency(r.valor)}, ${formatDate(r.data)}${r.detalhe ? `, ${r.detalhe}` : ''}`}
              style={[styles.registro, { backgroundColor: t.fundo }]}
            >
              <View style={styles.textos}>
                <Text style={[styles.nome, { color: t.texto }]} numberOfLines={2}>{r.nome}</Text>
                <Text style={[styles.detalhe, { color: t.texto }]} numberOfLines={2}>
                  {r.data === todayISO() ? 'Hoje' : formatDate(r.data)}{r.detalhe ? ` · ${r.detalhe}` : ''}
                </Text>
              </View>
              <Text style={[styles.valor, { color: t.texto }]}>{formatCurrency(r.valor)}</Text>
            </View>
          ))}
          {restantes > 0 && <Text style={styles.texto}>e mais {restantes}</Text>}
        </View>
      )}
      <View style={styles.botoes}>
        <BotaoPrincipal rotulo="Voltar sem salvar" onPress={() => onResponder(false)} dica="Nada é gravado e o que você digitou continua na tela" />
        <BotaoPrincipal rotulo="Salvar mesmo assim" onPress={() => onResponder(true)} secundario fundo={cor.tecla} dica="Pergunta quem está fazendo e grava" />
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
