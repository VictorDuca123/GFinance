import { Stack, useRouter } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useBarraDeStatusEscura } from '../hooks/useBarraDeStatusEscura';
import { useState } from 'react';
import {
  AccessibilityInfo, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, gutter, radius, shadow, touch } from '../constants/theme';
import { useResponsavelDaOperacao } from '../hooks/useResponsavelDaOperacao';
import { CAMPOS_EXCLUSAO, errosDoFormulario } from '../services/contrato';
import { errosDeCampo } from '../services/http';
import { OpcoesExclusao, Responsavel } from '../types';
import { formatCurrency } from '../utils/format';
import { BotaoVoltar } from '../components/PecasOpcaoC';
import { useVoltar } from './BackButton';
import { Button } from './Button';
import { EstadoErro } from './EstadosLista';
import { FormField } from './FormField';
import { IconCheck, IconWarning } from './icons';
import { FaseEnvio, SaveConfirmation } from './SaveConfirmation';

type Tipo = 'cliente' | 'fornecedor';

interface Props {
  tipo: Tipo;
  /** Nome do cadastro (undefined enquanto carrega). */
  nome?: string;
  /** Soma das entradas (cliente) ou das saídas (fornecedor) que entram nos relatórios. */
  totalMovimentado?: number;
  carregando: boolean;
  erro?: string | null;
  onTentarDeNovo?: () => void;
  excluir: (opcoes: OpcoesExclusao, responsavelId: number) => Promise<void>;
}

interface Envio {
  fase: FaseEnvio;
  nome: string;
  responsavel: Responsavel;
  erro?: string;
}

const TEXTOS = {
  cliente: {
    titulo: 'Excluir cliente',
    movimentos: 'entradas',
    semDono: 'Cliente excluído',
    lista: '/clientes',
  },
  fornecedor: {
    titulo: 'Excluir fornecedor',
    movimentos: 'saídas',
    semDono: 'Fornecedor excluído',
    lista: '/fornecedores',
  },
} as const;

/**
 * Exclusão de cliente ou fornecedor, sempre com a senha de exclusão.
 * Sem marcar nada, só o cadastro sai; cada caixa marcada apaga também o que diz.
 */
export function TelaExclusao(p: Props) {
  const router = useRouter();
  const voltar = useVoltar();
  const insets = useSafeAreaInsets();
  useBarraDeStatusEscura();
  const { width, height } = useWindowDimensions();
  const largo = width >= 900;
  const margem = largo ? 140 : width >= 600 ? gutter.medium : gutter.narrow;
  const t = TEXTOS[p.tipo];
  const { consumirResponsavel } = useResponsavelDaOperacao(t.titulo);

  const [apagarHistorico, setApagarHistorico] = useState(false);
  const [apagarDosRelatorios, setApagarDosRelatorios] = useState(false);
  const [senha, setSenha] = useState('');
  const [erroSenha, setErroSenha] = useState<string | null>(null);
  const [identificando, setIdentificando] = useState(false);
  const [envio, setEnvio] = useState<Envio | null>(null);

  const nome = p.nome ?? '';
  const temSenha = senha.length > 0;
  const valor = p.totalMovimentado ?? 0;

  async function confirmar() {
    if (!temSenha || !nome) return;
    setIdentificando(true);
    const responsavel = await consumirResponsavel();
    setIdentificando(false);
    if (!responsavel) return; // cancelou: nada foi enviado

    const pedido: Envio = { fase: 'enviando', nome, responsavel };
    setEnvio(pedido);
    try {
      await p.excluir({ senha, apagarHistorico, apagarDosRelatorios }, responsavel.id);
      setSenha('');
      setEnvio({ ...pedido, fase: 'ok' });
      AccessibilityInfo.announceForAccessibility(`${nome} foi excluído`);
    } catch (e) {
      // Senha errada: a janela fica aberta com o motivo (não some sem dar tempo de ler)
      // e, ao voltar, o campo da senha aparece marcado.
      const porCampo = errosDoFormulario(errosDeCampo(e), CAMPOS_EXCLUSAO);
      if (porCampo.senha) {
        setErroSenha(porCampo.senha);
        setSenha('');
        setEnvio({ ...pedido, fase: 'erro', erro: `${porCampo.senha} Nada foi excluído.` });
        return;
      }
      setEnvio({
        ...pedido,
        fase: 'erro',
        erro: e instanceof Error ? e.message : 'Não foi possível excluir. Confira a lista antes de tentar de novo.',

      });
    }
  }

  // Enquanto envia, ninguém sai da tela sem saber se foi excluído.
  usePreventRemove(envio?.fase === 'enviando', () => undefined);

  // O que acontece com as escolhas de agora, escrito por extenso.
  const consequencias = [
    p.tipo === 'cliente'
      ? `O cadastro de ${nome || 'este registro'} e os pedidos dele saem do sistema.`
      : `O cadastro de ${nome || 'este registro'} sai do sistema.`,
    apagarDosRelatorios
      ? `As ${t.movimentos} dele${valor > 0 ? ` (${formatCurrency(valor)})` : ''} são apagadas e saem dos relatórios.`
      : `As ${t.movimentos} dele continuam nos relatórios, com o nome "${t.semDono}".`,
    apagarHistorico
      ? 'As linhas dele no Histórico são apagadas.'
      : 'As linhas dele no Histórico continuam lá.',
  ];

  return (
    <KeyboardAvoidingView style={styles.tela} behavior="padding">
      <Stack.Screen options={{ headerShown: false, title: t.titulo }} />
      <ScrollView
        contentContainerStyle={[
          styles.conteudo,
          {
            paddingHorizontal: margem,
            paddingTop: insets.top + (largo && height >= 700 ? 72 : 24),
            paddingBottom: insets.bottom + 32,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        importantForAccessibility={envio ? 'no-hide-descendants' : 'auto'}
      >
        <View style={styles.linhaTitulo}>
          <BotaoVoltar />
          <Text style={styles.titulo} accessibilityRole="header">{t.titulo}</Text>
        </View>

        {p.erro ? (
          <EstadoErro mensagem={p.erro} onRetry={p.onTentarDeNovo ?? voltar} />
        ) : p.carregando || !p.nome ? (
          <View style={[styles.folha, styles.folhaVazia]} accessible accessibilityLabel="Carregando os dados" />
        ) : (
          <View style={[styles.folha, width < 600 && styles.folhaEstreita]}>
            <View style={styles.aviso} accessible accessibilityRole="alert">
              <IconWarning size={26} color={colors.error} strokeWidth={2.2} />
              <View style={styles.textosAviso}>
                <Text style={styles.tituloAviso}>
                  Você vai excluir <Text style={styles.forte}>{nome}</Text>
                </Text>
                <Text style={styles.textoAviso}>A exclusão não pode ser desfeita.</Text>
              </View>
            </View>

            <View style={styles.grupo}>
              <Text style={styles.rotuloGrupo}>Apagar também (opcional)</Text>
              <CaixaMarcar
                rotulo="Excluir registros"
                detalhe={`Apaga as linhas de ${nome} e das ${t.movimentos} dele no Histórico.`}
                marcada={apagarHistorico}
                onTrocar={() => setApagarHistorico((v) => !v)}
              />
              <CaixaMarcar
                rotulo="Excluir relatórios"
                detalhe={valor > 0
                  ? `Apaga as ${t.movimentos} de ${nome} (${formatCurrency(valor)}). Os valores saem dos Relatórios.`
                  : `Apaga as ${t.movimentos} de ${nome}. Os valores saem dos Relatórios.`}
                marcada={apagarDosRelatorios}
                onTrocar={() => setApagarDosRelatorios((v) => !v)}
              />
            </View>

            <View style={styles.resumo} accessible accessibilityLiveRegion="polite">
              <Text style={styles.rotuloResumo}>Ao excluir</Text>
              {consequencias.map((c) => (
                <Text key={c} style={styles.itemResumo}>{'•  '}{c}</Text>
              ))}
            </View>

            <FormField
              label="Senha de exclusão"
              value={senha}
              onChangeText={(v) => { setSenha(v); setErroSenha(null); }}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              textContentType="none"
              maxLength={200}
              minHeight={64}
              placeholder="Digite a senha para confirmar"
              error={erroSenha}
              onSubmitEditing={confirmar}
            />

            <View style={[styles.botoes, !largo && styles.botoesEmPe]}>
              <View style={largo && styles.cancelar}>
                <Button label="Cancelar" variant="ghost" onPress={voltar} />
              </View>
              <View style={largo && styles.excluir}>
                <Button
                  label={t.titulo}
                  tom="vermelho"
                  onPress={confirmar}
                  loading={identificando}
                  disabled={!temSenha}
                  hint={temSenha ? 'Pergunta quem está fazendo e depois exclui' : 'Para excluir, digite a senha de exclusão.'}
                  elevated
                />
              </View>
            </View>
            {!temSenha && <Text style={styles.motivo}>Para excluir, digite a senha de exclusão.</Text>}
          </View>
        )}
      </ScrollView>

      {envio && (
        <SaveConfirmation
          fase={envio.fase}
          tituloOk={`${p.tipo === 'cliente' ? 'Cliente' : 'Fornecedor'} excluído`}
          tituloEnviando="Excluindo…"
          tituloErro="Não foi possível excluir"
          textoVoltar="Voltar"
          // Só diz "foi excluído" depois que o servidor confirmou.
          resumo={envio.fase === 'ok' ? `${envio.nome} foi excluído` : envio.nome}
          detalhe={envio.fase === 'ok' ? `Feito por ${envio.responsavel.nome}` : undefined}
          erro={envio.erro}
          // O cadastro não existe mais: volta para a lista, não para a tela dele.
          onConcluir={() => router.dismissTo(t.lista)}
          onVoltar={() => setEnvio(null)}
        />
      )}
    </KeyboardAvoidingView>
  );
}

/** Caixa de marcar: rótulo forte + explicação; o estado vem escrito para o leitor de tela. */
function CaixaMarcar({ rotulo, detalhe, marcada, onTrocar }: {
  rotulo: string; detalhe: string; marcada: boolean; onTrocar: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: marcada }}
      accessibilityLabel={rotulo}
      accessibilityHint={detalhe}
      onPress={onTrocar}
      style={({ pressed }) => [styles.caixa, marcada && styles.caixaMarcada, pressed && styles.caixaPressionada]}
    >
      <View style={[styles.quadrado, marcada && styles.quadradoMarcado]}>
        {marcada && <IconCheck size={20} color={colors.onDark} strokeWidth={3} />}
      </View>
      <View style={styles.textosCaixa}>
        <Text style={styles.rotuloCaixa}>{rotulo}</Text>
        <Text style={styles.detalheCaixa}>{detalhe}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.bg },
  conteudo: { flexGrow: 1, width: '100%', maxWidth: 1280, alignSelf: 'center', gap: 22 },
  linhaTitulo: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  titulo: { flex: 1, fontFamily: fonts.heavy, fontSize: 36, lineHeight: 42, letterSpacing: -0.7, color: colors.ink },
  folha: {
    backgroundColor: colors.surface,
    borderRadius: radius.sheet,
    paddingVertical: 36,
    paddingHorizontal: 44,
    gap: 22,
    ...shadow.sheet,
  },
  folhaEstreita: { paddingVertical: 20, paddingHorizontal: 18, gap: 18 },
  folhaVazia: { height: 420, backgroundColor: colors.skeleton },

  aviso: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    paddingVertical: 16, paddingHorizontal: 20,
    backgroundColor: colors.redTintSoft, borderWidth: 1, borderColor: colors.redBorder, borderRadius: radius.filter,
  },
  textosAviso: { flex: 1, gap: 2 },
  tituloAviso: { fontFamily: fonts.semibold, fontSize: 19, color: colors.ink },
  textoAviso: { fontFamily: fonts.bold, fontSize: 16, color: colors.error },
  forte: { fontFamily: fonts.heavy },

  grupo: { gap: 10 },
  rotuloGrupo: { fontFamily: fonts.bold, fontSize: 16, color: colors.muted },
  caixa: {
    flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: touch,
    paddingVertical: 14, paddingHorizontal: 18,
    borderRadius: radius.row, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  caixaMarcada: { backgroundColor: colors.tintSoft, borderColor: colors.pressedBorder },
  caixaPressionada: { backgroundColor: colors.pressedRow },
  quadrado: {
    width: 30, height: 30, borderRadius: 9, borderWidth: 2, borderColor: colors.action,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface,
  },
  quadradoMarcado: { backgroundColor: colors.action },
  textosCaixa: { flex: 1, gap: 2 },
  rotuloCaixa: { fontFamily: fonts.bold, fontSize: 18, color: colors.ink },
  detalheCaixa: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted },

  resumo: {
    gap: 6, paddingVertical: 16, paddingHorizontal: 20,
    backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.borderSoft, borderRadius: radius.filter,
  },
  rotuloResumo: { fontFamily: fonts.bold, fontSize: 16, color: colors.muted },
  itemResumo: { fontFamily: fonts.semibold, fontSize: 17, color: colors.ink },

  botoes: { flexDirection: 'row', gap: 14, marginTop: 4 },
  botoesEmPe: { flexDirection: 'column-reverse' },
  cancelar: { flex: 1 },
  excluir: { flex: 2 },
  motivo: { fontFamily: fonts.semibold, fontSize: 16, color: colors.muted, textAlign: 'center', marginTop: -8 },
});
