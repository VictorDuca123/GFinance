import { API_SEM_ENDERECO, API_URL } from '../constants/config';
import { ErrosCampo } from '../types';
import { avisarSessaoExpirada, lerCsrfDaResposta, tokenCsrf } from './sessao';
import { apagarToken, tokenAtual, USA_TOKEN_DE_APARELHO } from './tokenAparelho';

export type TipoErro =
  | 'conexao' | 'validacao' | 'credenciais' | 'sessao_expirada' | 'bloqueado'
  | 'nao_encontrado' | 'limite' | 'servidor' | 'desconhecido';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly tipo: TipoErro,
    readonly status?: number,
    /** Erros de validação por campo, com o nome do campo na API: { amount: "O valor deve ser maior que zero." }. */
    readonly campos: ErrosCampo = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE';
type Params = Record<string, string | number | boolean | null | undefined>;

const TEMPO_LIMITE_MS = 15000;
const ROTAS_DE_LOGIN = new Set(['/api/auth/login', '/api/auth/device-login']);
export const MSG_CREDENCIAIS = 'Usuário ou senha incorretos. Confira e tente de novo.';
export const MSG_BLOQUEADO = 'Muitas tentativas. Tente de novo em 1 minuto.';
export const MSG_LIMITE = 'Muitas tentativas em pouco tempo. Aguarde um minuto e tente de novo.';
export const MSG_SESSAO_EXPIRADA = 'Sua sessão expirou. Entre de novo para continuar.';

function montarUrl(caminho: string, params?: Params): string {
  const qs = Object.entries(params ?? {})
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return `${API_URL}${caminho}${qs ? `?${qs}` : ''}`;
}

/**
 * Único ponto que conhece o formato de erro da API:
 * { status, message, errors: [{ field, message }] }.
 */
function lerErro(corpo: unknown): { mensagem: string | null; campos: ErrosCampo } {
  const campos: ErrosCampo = {};
  if (!corpo || typeof corpo !== 'object') return { mensagem: null, campos };
  const c = corpo as Record<string, unknown>;
  const textos: string[] = [];
  if (Array.isArray(c.errors)) {
    c.errors.forEach((e) => {
      if (typeof e === 'string') { textos.push(e); return; }
      const item = e as { field?: unknown; message?: unknown } | null;
      if (!item || typeof item.message !== 'string' || !item.message.trim()) return;
      if (typeof item.field === 'string' && item.field && !campos[item.field]) campos[item.field] = item.message;
      else textos.push(item.message);
    });
  }
  const mensagem = typeof c.message === 'string' && c.message.trim()
    ? c.message
    : textos.length ? textos.join(' ')
    : Object.values(campos).join(' ') || null;
  return { mensagem, campos };
}

interface Opcoes {
  params?: Params;
  body?: unknown;
  cabecalhos?: Record<string, string>;
  /**
   * Rotas de login e de "quem sou eu": um 401 nelas NÃO é sessão expirada
   * (é senha errada, ou simplesmente ainda não entrou), então não chama a tela de "sessão expirada".
   */
  rotaDeAcesso?: boolean;
}

async function requisitar<T>(metodo: Metodo, caminho: string, { params, body, cabecalhos, rotaDeAcesso }: Opcoes = {}): Promise<T> {
  if (API_SEM_ENDERECO) throw new ApiError('O endereço da API não está configurado.', 'desconhecido');

  // Celular: a chave do aparelho vai no cabeçalho Authorization, sem cookie e sem CSRF.
  // As rotas de login não levam a chave (uma chave velha não pode atrapalhar um login novo).
  const tokenEnviado = USA_TOKEN_DE_APARELHO && !ROTAS_DE_LOGIN.has(caminho) ? tokenAtual() : null;
  // Site: o token anti-CSRF do cookie XSRF-TOKEN volta num cabeçalho em toda gravação.
  const csrf = metodo !== 'GET' && !USA_TOKEN_DE_APARELHO ? tokenCsrf() : null;

  const controlador = new AbortController();
  const timer = setTimeout(() => controlador.abort(), TEMPO_LIMITE_MS);
  let resposta: Response;
  let texto: string;
  try {
    resposta = await fetch(montarUrl(caminho, params), {
      method: metodo,
      // Site: envia e recebe o cookie de sessão (HttpOnly), que o app nunca lê nem guarda.
      // Celular: nenhum cookie; quem identifica é a chave do aparelho.
      credentials: USA_TOKEN_DE_APARELHO ? 'omit' : 'include',
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(csrf ? { 'X-XSRF-TOKEN': csrf } : {}),
        ...(tokenEnviado ? { Authorization: `Bearer ${tokenEnviado}` } : {}),
        ...cabecalhos,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controlador.signal,
    });
    if (!USA_TOKEN_DE_APARELHO) lerCsrfDaResposta(resposta);
    texto = await resposta.text();
  } catch {
    // Sem nova tentativa automática: quem decide tentar de novo é a pessoa (RF14).
    // Entrada e saída (com Idempotency-Key) e edições (PUT) podem ser repetidas sem duplicar;
    // um cadastro novo (POST sem chave) precisa ser conferido na lista antes.
    const repetirEhSeguro = metodo === 'PUT' || !!cabecalhos?.['Idempotency-Key'];
    throw new ApiError(
      metodo === 'GET' || rotaDeAcesso
        ? 'Sem conexão com o servidor. Verifique a internet e tente novamente.'
        : repetirEhSeguro
          ? 'Não foi possível confirmar o envio. Verifique a internet e tente de novo: se já tinha sido salvo, não será registrado duas vezes.'
          : 'Não foi possível confirmar o envio. Confira na lista se o cadastro foi salvo antes de tentar de novo.',
      'conexao',
    );
  } finally {
    clearTimeout(timer);
  }

  let corpo: unknown = null;
  if (texto) {
    try {
      corpo = JSON.parse(texto);
    } catch {
      corpo = null;
    }
  }

  if (resposta.ok) return corpo as T;

  const { status } = resposta;
  if (status === 401) {
    // A chave deste aparelho venceu ou foi cancelada: some do Keychain.
    if (tokenEnviado) await apagarToken(tokenEnviado);
    if (rotaDeAcesso) throw new ApiError(MSG_CREDENCIAIS, 'credenciais', status);
    // Fora do login: a sessão acabou. A tela de login aparece por cima, sem desmontar o que estava aberto.
    avisarSessaoExpirada();
    throw new ApiError(MSG_SESSAO_EXPIRADA, 'sessao_expirada', status);
  }
  // 403 sem papéis no sistema = token anti-CSRF ausente ou vencido: entrar de novo resolve.
  if (status === 403 && !rotaDeAcesso) {
    avisarSessaoExpirada();
    throw new ApiError(MSG_SESSAO_EXPIRADA, 'sessao_expirada', status);
  }
  if (status === 423) throw new ApiError(MSG_BLOQUEADO, 'bloqueado', status);
  const { mensagem, campos } = lerErro(corpo);
  // 429: muitas tentativas no mesmo minuto (limite do servidor por endereço).
  if (status === 429) throw new ApiError(mensagem ?? MSG_LIMITE, 'limite', status);
  if (status === 413) throw new ApiError(mensagem ?? 'Os dados enviados são grandes demais.', 'validacao', status);
  if (status === 404) throw new ApiError(mensagem ?? 'Registro não encontrado.', 'nao_encontrado', status);
  if (status === 400 || status === 409 || status === 422) {
    throw new ApiError(mensagem ?? 'Os dados informados são inválidos.', 'validacao', status, campos);
  }
  // 5xx e demais: mensagem fixa, sem expor detalhe técnico ao usuário.
  throw new ApiError('O servidor não conseguiu concluir a operação. Tente novamente em instantes.', 'servidor', status);
}

interface OpcoesEnvio { cabecalhos?: Record<string, string>; rotaDeAcesso?: boolean }

export const http = {
  get: <T>(caminho: string, params?: Params, opcoes: { rotaDeAcesso?: boolean } = {}) =>
    requisitar<T>('GET', caminho, { params, ...opcoes }),
  post: <T>(caminho: string, body?: unknown, opcoes: OpcoesEnvio = {}) =>
    requisitar<T>('POST', caminho, { body, ...opcoes }),
  put: <T>(caminho: string, body: unknown) => requisitar<T>('PUT', caminho, { body }),
  delete: <T>(caminho: string) => requisitar<T>('DELETE', caminho),
};

/** Erros de campo de um erro qualquer (vazio se não for erro de validação da API). */
export function errosDeCampo(e: unknown): ErrosCampo {
  return e instanceof ApiError ? e.campos : {};
}

/** true quando a falha foi de rede: o servidor pode ou não ter gravado. */
export function foiFalhaDeRede(e: unknown): boolean {
  return e instanceof ApiError && e.tipo === 'conexao';
}
