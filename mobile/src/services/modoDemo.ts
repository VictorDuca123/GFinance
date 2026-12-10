/*
 * Modo demonstração (para o revisor da Apple e para apresentações).
 * Entrar com o usuário e a senha de demonstração faz o app usar SÓ os dados fictícios do mockApi, guardados
 * na memória deste aparelho: nada vai para o servidor e nenhum dado real da família aparece.
 * Ao sair (ou fechar o app), tudo o que foi feito na demonstração some.
 *
 * O usuário e a senha vêm do .env (EXPO_PUBLIC_DEMO_USUARIO e EXPO_PUBLIC_DEMO_SENHA). Eles NÃO são segredos:
 * só abrem dados inventados. Sem os dois no .env, o modo demonstração fica desligado.
 */

const USUARIO_DEMO = (process.env.EXPO_PUBLIC_DEMO_USUARIO ?? '').trim().toLowerCase();
const SENHA_DEMO = process.env.EXPO_PUBLIC_DEMO_SENHA ?? '';
const LIGADO = USUARIO_DEMO.length > 0 && SENHA_DEMO.length >= 8;

let ativo = false;

/** true se o usuário e a senha são os da demonstração. */
export function ehAcessoDeDemonstracao(usuario: string, senha: string): boolean {
  return LIGADO && usuario.trim().toLowerCase() === USUARIO_DEMO && senha === SENHA_DEMO;
}

export function modoDemoAtivo(): boolean {
  return ativo;
}

export function ativarModoDemo(): void {
  ativo = true;
}

export function desativarModoDemo(): void {
  ativo = false;
}
