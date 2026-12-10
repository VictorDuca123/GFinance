import { Platform } from 'react-native';

/*
 * Sessão por cookie (login). O cookie de sessão é HttpOnly: quem guarda e envia é o próprio sistema
 * (navegador na web, o gerenciador de cookies do sistema no iPhone/iPad e no Android). O app NÃO guarda senha nem sessão.
 *
 * Este módulo cuida de duas coisas só, e tudo fica na memória:
 *  1. avisar a tela de login quando a sessão expira (qualquer 401 fora do login);
 *  2. o token anti-CSRF (cookie XSRF-TOKEN), que volta no cabeçalho X-XSRF-TOKEN em POST/PUT/DELETE.
 */

type Ouvinte = () => void;
const ouvintes = new Set<Ouvinte>();

/** A tela de login se inscreve aqui. Devolve a função para cancelar a inscrição. */
export function ouvirSessaoExpirada(fn: Ouvinte): () => void {
  ouvintes.add(fn);
  return () => {
    ouvintes.delete(fn);
  };
}

/** Chamado pelo http.ts (e pelo mock) quando uma requisição volta 401 fora do login. */
export function avisarSessaoExpirada(): void {
  ouvintes.forEach((fn) => fn());
}

const NOME_COOKIE_CSRF = 'XSRF-TOKEN';
// No celular (iOS e Android) não existe document.cookie: o token é lido do Set-Cookie das respostas e fica só na memória.
let tokenCsrfNativo: string | null = null;

function lerCookieWeb(nome: string): string | null {
  if (typeof document === 'undefined') return null;
  const par = document.cookie.split('; ').find((c) => c.startsWith(`${nome}=`));
  return par ? decodeURIComponent(par.slice(nome.length + 1)) : null;
}

/** Token anti-CSRF atual (null se o servidor ainda não mandou). */
export function tokenCsrf(): string | null {
  return Platform.OS === 'web' ? lerCookieWeb(NOME_COOKIE_CSRF) : tokenCsrfNativo;
}

/** No celular: guarda na memória o XSRF-TOKEN que vier no Set-Cookie de uma resposta. */
export function lerCsrfDaResposta(resposta: Response): void {
  if (Platform.OS === 'web') return; // o navegador já guarda e o app lê de document.cookie
  const setCookie = resposta.headers.get('set-cookie');
  if (!setCookie) return;
  const achado = new RegExp(`(?:^|[;,]\\s*)${NOME_COOKIE_CSRF}=([^;,]*)`).exec(setCookie);
  if (achado) tokenCsrfNativo = achado[1] ? decodeURIComponent(achado[1]) : null;
}

/** Ao sair: esquece o token da memória (o cookie de sessão é apagado pelo servidor no logout). */
export function limparCsrf(): void {
  tokenCsrfNativo = null;
}
