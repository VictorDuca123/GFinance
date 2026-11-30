import { LinearGradient } from 'expo-linear-gradient';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, View } from 'react-native';
import { colors, heroGradient } from '../constants/theme';
import { authApi } from '../services/api';
import { ouvirSessaoExpirada } from '../services/sessao';
import { TelaLogin } from './TelaLogin';

/*
 * Login com sessão por cookie. Ao abrir o app, GET /api/auth/me decide: sem sessão → login; com sessão → app.
 * Se a sessão expira com o app aberto (qualquer 401 fora do login), a tela de login aparece POR CIMA,
 * sem desmontar a tela que estava aberta: o que a pessoa digitou continua lá depois de entrar de novo.
 * A escolha do responsável a cada alteração ("Quem vai fazer essa alteração?") continua igual.
 */

type Estado =
  | { fase: 'verificando' }
  | { fase: 'fora'; usuario?: string; falha?: string }
  | { fase: 'dentro'; usuario: string; expirou: boolean };

interface SessaoContexto {
  /** Usuário que entrou (só na memória). */
  usuario: string | null;
  /** POST /api/auth/logout e volta ao login. */
  sair: () => Promise<void>;
}

const Contexto = createContext<SessaoContexto | null>(null);

export function useSessao(): SessaoContexto {
  const ctx = useContext(Contexto);
  if (!ctx) throw new Error('useSessao deve ser usado dentro de SessaoProvider.');
  return ctx;
}

export function SessaoProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>({ fase: 'verificando' });

  // Ao abrir: existe sessão?
  useEffect(() => {
    let ativo = true;
    authApi.quemSouEu()
      .then((u) => ativo && setEstado(u ? { fase: 'dentro', usuario: u.usuario, expirou: false } : { fase: 'fora' }))
      .catch((e) => ativo && setEstado({
        fase: 'fora',
        falha: e instanceof Error ? e.message : 'Não foi possível verificar o acesso. Tente entrar de novo.',
      }));
    return () => { ativo = false; };
  }, []);

  // Sessão expirou com o app aberto: mostra o login por cima (só se a pessoa estava dentro).
  useEffect(() => ouvirSessaoExpirada(() => {
    setEstado((e) => (e.fase === 'dentro' && !e.expirou ? { ...e, expirou: true } : e));
  }), []);

  const loginVisivel = estado.fase !== 'dentro' || estado.expirou;
  const expirou = estado.fase === 'dentro' && estado.expirou;

  // Com o login por cima de uma tela aberta, o "voltar" do Android não pode fechar essa tela por trás.
  useEffect(() => {
    if (!expirou) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [expirou]);

  const sair = useCallback(async () => {
    const usuario = estado.fase === 'dentro' ? estado.usuario : undefined;
    // Mesmo se o servidor não responder, o app volta ao login (o cookie vence sozinho no servidor).
    await authApi.sair().catch(() => undefined);
    setEstado({ fase: 'fora', usuario });
  }, [estado]);

  const valor = useMemo<SessaoContexto>(
    () => ({ usuario: estado.fase === 'dentro' ? estado.usuario : null, sair }),
    [estado, sair],
  );

  return (
    <Contexto.Provider value={valor}>
      {/* O app fica montado por baixo; com o login visível, o leitor de tela não o enxerga. */}
      <View style={styles.app} importantForAccessibility={loginVisivel ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      {estado.fase === 'verificando' && (
        <View style={StyleSheet.absoluteFill} accessible accessibilityLabel="Verificando o acesso" accessibilityLiveRegion="polite">
          <LinearGradient {...heroGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <View style={styles.centro}><ActivityIndicator size="large" color={colors.onDark} /></View>
        </View>
      )}
      {estado.fase !== 'verificando' && loginVisivel && (
        <View style={StyleSheet.absoluteFill}>
          <TelaLogin
            usuarioInicial={estado.usuario}
            avisoInicial={expirou ? { tipo: 'expirada' } : estado.fase === 'fora' && estado.falha ? { tipo: 'outro', texto: estado.falha } : null}
            onEntrou={(usuario) => setEstado({ fase: 'dentro', usuario, expirou: false })}
          />
        </View>
      )}
    </Contexto.Provider>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1 },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
