import { API_KEY, API_URL } from '../constants/config';
import { ErrosCampo } from '../types';

export type TipoErro = 'conexao' | 'validacao' | 'nao_autorizado' | 'nao_encontrado' | 'servidor' | 'desconhecido';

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

type Metodo = 'GET' | 'POST' | 'PUT';
type Params = Record<string, string | number | boolean | null | undefined>;

const TEMPO_LIMITE_MS = 15000;
const MSG_NAO_AUTORIZADO = 'Acesso não autorizado. Fale com o responsável pelo sistema.';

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

interface Opcoes { params?: Params; body?: unknown; cabecalhos?: Record<string, string> }

async function requisitar<T>(metodo: Metodo, caminho: string, { params, body, cabecalhos }: Opcoes = {}): Promise<T> {
  if (!API_URL) throw new ApiError('O endereço da API não está configurado.', 'desconhecido');

  const controlador = new AbortController();
  const timer = setTimeout(() => controlador.abort(), TEMPO_LIMITE_MS);
  let resposta: Response;
  let texto: string;
  try {
    resposta = await fetch(montarUrl(caminho, params), {
      method: metodo,
      headers: {
        Accept: 'application/json',
        // A chave vai em todas as requisições, e só para a API_URL.
        ...(API_KEY ? { 'X-API-Key': API_KEY } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...cabecalhos,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controlador.signal,
    });
    texto = await resposta.text();
  } catch {
    // Sem nova tentativa automática: quem decide tentar de novo é a pessoa (RF14).
    throw new ApiError(
      metodo === 'GET'
        ? 'Sem conexão com o servidor. Verifique a internet e tente novamente.'
        : 'Não foi possível confirmar o envio. Confira na lista se o registro foi salvo antes de tentar de novo.',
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
  // Chave ausente ou errada: mensagem fixa e nenhuma nova tentativa.
  if (status === 401) throw new ApiError(MSG_NAO_AUTORIZADO, 'nao_autorizado', status);
  const { mensagem, campos } = lerErro(corpo);
  if (status === 404) throw new ApiError(mensagem ?? 'Registro não encontrado.', 'nao_encontrado', status);
  if (status === 400 || status === 409 || status === 422) {
    throw new ApiError(mensagem ?? 'Os dados informados são inválidos.', 'validacao', status, campos);
  }
  // 5xx e demais: mensagem fixa, sem expor detalhe técnico ao usuário.
  throw new ApiError('O servidor não conseguiu concluir a operação. Tente novamente em instantes.', 'servidor', status);
}

export const http = {
  get: <T>(caminho: string, params?: Params) => requisitar<T>('GET', caminho, { params }),
  post: <T>(caminho: string, body: unknown, cabecalhos?: Record<string, string>) =>
    requisitar<T>('POST', caminho, { body, cabecalhos }),
  put: <T>(caminho: string, body: unknown) => requisitar<T>('PUT', caminho, { body }),
};

/** Erros de campo de um erro qualquer (vazio se não for erro de validação da API). */
export function errosDeCampo(e: unknown): ErrosCampo {
  return e instanceof ApiError ? e.campos : {};
}

/** true quando a falha foi de rede: o servidor pode ou não ter gravado. */
export function foiFalhaDeRede(e: unknown): boolean {
  return e instanceof ApiError && e.tipo === 'conexao';
}
