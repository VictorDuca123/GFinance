import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, BackHandler, StyleSheet, View } from 'react-native';
import { cor } from '../theme/opcaoC';
import { authApi } from '../services/api';
import { aparelhoTemTrava, pedirDesbloqueio } from '../services/biometria';
import { gravarPreferenciaFaceId, lerPreferenciaFaceId, PreferenciaFaceId } from '../services/preferenciaFaceId';
import { ouvirSessaoExpirada } from '../services/sessao';
import { carregarToken, tokenAtual, USA_TOKEN_DE_APARELHO } from '../services/tokenAparelho';
import { TelaDesbloqueio } from './TelaDesbloqueio';
import { TelaLogin } from './TelaLogin';

/** No celular: fora do app por mais que isto, pede Face ID (ou o código) de novo ao voltar. */
const TRAVAR_APOS_MS = 5 * 60 * 1000;

/*
 * Login. Site: sessão por cookie. Celular: sessão por aparelho (chave no Keychain) + Face ID.
 * Ao abrir o app, GET /api/auth/me decide: sem sessão → login; com sessão → app.
 * No celular, com uma chave guardada, o Face ID (ou o código do aparelho) vem ANTES de tudo, e volta a ser
 * pedido quando o app fica mais de 5 minutos em segundo plano. Se não der certo, "Entrar com usuário e senha".
 * Se a sessão expira com o app aberto (qualquer 401 fora do login), a tela de login aparece POR CIMA,
 * sem desmontar a tela que estava aberta: o que a pessoa digitou continua lá depois de entrar de novo.
 * A escolha do responsável a cada alteração ("Quem vai fazer essa alteração?") continua igual.
 * O Face ID na abertura pode ser desligado no menu ☰ (a chave do aparelho continua; a senha nunca é guardada).
 */

type Estado =
  | { fase: 'verificando' }
  | { fase: 'fora'; usuario?: string; falha?: string }
  | { fase: 'dentro'; usuario: string; expirou: boolean };

interface SessaoContexto {
  /** Usuário que entrou (só na memória). */
  usuario: string | null;
  /** Quantas vezes alguém entrou desde que o app abriu: as telas buscam os dados de novo quando muda. */
  acessos: number;
  /** POST /api/auth/logout e volta ao login. */
  sair: () => Promise<void>;
  /** Face ID ao abrir o app (só no celular com trava). `alternar` liga (pedindo o Face ID) ou desliga. */
  faceId: { disponivel: boolean; ativo: boolean; alternar: () => Promise<void> };
}

const Contexto = createContext<SessaoContexto | null>(null);

export function useSessao(): SessaoContexto {
  const ctx = useContext(Contexto);
  if (!ctx) throw new Error('useSessao deve ser usado dentro de SessaoProvider.');
  return ctx;
}

export function SessaoProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>({ fase: 'verificando' });
  // Celular: app travado esperando o Face ID (por cima de tudo, inclusive do login).
  const [travado, setTravado] = useState(false);
  const [pedindo, setPedindo] = useState(false);
  const [acessos, setAcessos] = useState(0);
  const estadoRef = useRef(estado);
  useEffect(() => { estadoRef.current = estado; }, [estado]);
  const pedindoRef = useRef(false);
  const [preferencia, setPreferencia] = useState<PreferenciaFaceId>(null);
  const preferenciaRef = useRef<PreferenciaFaceId>(null);
  const [temTrava, setTemTrava] = useState(false);
  const definirPreferencia = useCallback((v: 'sim' | 'nao') => {
    preferenciaRef.current = v;
    setPreferencia(v);
    gravarPreferenciaFaceId(v);
  }, []);

  const verificar = useCallback(async () => {
    try {
      const u = await authApi.quemSouEu();
      setEstado(u ? { fase: 'dentro', usuario: u.usuario, expirou: false } : { fase: 'fora' });
    } catch (e) {
      setEstado({
        fase: 'fora',
        falha: e instanceof Error ? e.message : 'Não foi possível verificar o acesso. Tente entrar de novo.',
      });
    }
  }, []);

  /** Mostra o Face ID. Deu certo: destrava (e, se for a abertura do app, confere a sessão). */
  const desbloquear = useCallback(async () => {
    if (pedindoRef.current) return;
    pedindoRef.current = true;
    setPedindo(true);
    const ok = await pedirDesbloqueio();
    pedindoRef.current = false;
    setPedindo(false);
    if (!ok) return;
    setTravado(false);
    if (estadoRef.current.fase === 'verificando') await verificar();
  }, [verificar]);

  // Ao abrir: no celular com chave guardada, Face ID primeiro; depois, existe sessão?
  useEffect(() => {
    let ativo = true;
    (async () => {
      const token = USA_TOKEN_DE_APARELHO ? await carregarToken() : null;
      const [trava, pref] = await Promise.all([aparelhoTemTrava(), lerPreferenciaFaceId()]);
      if (!ativo) return;
      preferenciaRef.current = pref;
      setPreferencia(pref);
      setTemTrava(trava);
      if (token && trava && pref !== 'nao') {
        if (!ativo) return;
        setTravado(true);
        await desbloquear();
        return;
      }
      if (ativo) await verificar();
    })();
    return () => { ativo = false; };
  }, [desbloquear, verificar]);

  // Celular: voltou depois de mais de 5 minutos fora → trava e pede o Face ID de novo.
  // (O próprio Face ID deixa o app "inativo", não "em segundo plano": não entra em repetição.)
  useEffect(() => {
    if (!USA_TOKEN_DE_APARELHO) return;
    let saiuEm: number | null = null;
    const sub = AppState.addEventListener('change', (situacao) => {
      if (situacao === 'background') {
        saiuEm = Date.now();
        return;
      }
      if (situacao !== 'active' || saiuEm === null) return;
      const tempoFora = Date.now() - saiuEm;
      saiuEm = null;
      if (tempoFora < TRAVAR_APOS_MS || estadoRef.current.fase !== 'dentro' || !tokenAtual()) return;
      if (preferenciaRef.current === 'nao') return;
      aparelhoTemTrava().then((temTrava) => {
        if (!temTrava) return;
        setTravado(true);
        desbloquear();
      });
    });
    return () => sub.remove();
  }, [desbloquear]);

  /** Saída de emergência da tela travada: cancela a chave deste aparelho e mostra o login. */
  const usarSenha = useCallback(async () => {
    if (pedindoRef.current) return;
    const atual = estadoRef.current;
    const usuario = atual.fase === 'dentro' ? atual.usuario : undefined;
    pedindoRef.current = true;
    setPedindo(true);
    await authApi.sair().catch(() => undefined);
    pedindoRef.current = false;
    setPedindo(false);
    setTravado(false);
    setEstado({ fase: 'fora', usuario });
  }, []);

  // Sessão expirou com o app aberto: mostra o login por cima (só se a pessoa estava dentro).
  useEffect(() => ouvirSessaoExpirada(() => {
    setEstado((e) => (e.fase === 'dentro' && !e.expirou ? { ...e, expirou: true } : e));
  }), []);

  const loginVisivel = estado.fase !== 'dentro' || estado.expirou;
  const expirou = estado.fase === 'dentro' && estado.expirou;

  // Com o login por cima de uma tela aberta, o "voltar" do Android não pode fechar essa tela por trás.
  useEffect(() => {
    if (!expirou && !travado) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [expirou, travado]);

  const sair = useCallback(async () => {
    const usuario = estado.fase === 'dentro' ? estado.usuario : undefined;
    // Mesmo se o servidor não responder, o app volta ao login (o cookie vence sozinho no servidor).
    await authApi.sair().catch(() => undefined);
    setEstado({ fase: 'fora', usuario });
  }, [estado]);

  const alternarFaceId = useCallback(async () => {
    if (preferenciaRef.current === 'nao') {
      if (await pedirDesbloqueio()) definirPreferencia('sim');
    } else {
      definirPreferencia('nao');
    }
  }, [definirPreferencia]);

  /** Depois do login no celular: pergunta uma vez se a pessoa quer usar o Face ID nos próximos acessos. */
  const entrou = useCallback((usuario: string) => {
    setEstado({ fase: 'dentro', usuario, expirou: false });
    setAcessos((n) => n + 1);
    if (!USA_TOKEN_DE_APARELHO || !temTrava || preferenciaRef.current !== null) return;
    Alert.alert(
      'Usar Face ID nos próximos acessos?',
      'O GFinance abre com o seu rosto (ou o código do iPhone), sem digitar a senha. Dá para mudar depois no menu ☰.',
      [
        { text: 'Agora não', style: 'cancel', onPress: () => definirPreferencia('nao') },
        { text: 'Usar Face ID', onPress: () => definirPreferencia('sim') },
      ],
    );
  }, [temTrava, definirPreferencia]);

  const valor = useMemo<SessaoContexto>(
    () => ({
      usuario: estado.fase === 'dentro' ? estado.usuario : null,
      acessos,
      sair,
      faceId: { disponivel: USA_TOKEN_DE_APARELHO && temTrava, ativo: preferencia !== 'nao', alternar: alternarFaceId },
    }),
    [estado, acessos, sair, temTrava, preferencia, alternarFaceId],
  );

  return (
    <Contexto.Provider value={valor}>
      {/*
        As telas só existem com alguém dentro: antes do login elas buscariam dados sem sessão e ficariam com erro.
        Se a sessão expira, continuam montadas por baixo do login; aí o leitor de tela não as enxerga.
      */}
      <View
        style={styles.app}
        importantForAccessibility={loginVisivel || travado ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={loginVisivel || travado}
      >
        {estado.fase === 'dentro' && children}
      </View>
      {estado.fase === 'verificando' && !travado && (
        <View style={StyleSheet.absoluteFill} accessible accessibilityLabel="Verificando o acesso" accessibilityLiveRegion="polite">
          <View style={styles.centro}><ActivityIndicator size="large" color={cor.musgo} /></View>
        </View>
      )}
      {estado.fase !== 'verificando' && loginVisivel && (
        <View style={StyleSheet.absoluteFill}>
          <TelaLogin
            usuarioInicial={estado.usuario}
            avisoInicial={expirou ? { tipo: 'expirada' } : estado.fase === 'fora' && estado.falha ? { tipo: 'outro', texto: estado.falha } : null}
            onEntrou={entrou}
          />
        </View>
      )}
      {travado && <TelaDesbloqueio pedindo={pedindo} onDesbloquear={desbloquear} onUsarSenha={usarSenha} />}
    </Contexto.Provider>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1 },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: cor.fundo },
});
