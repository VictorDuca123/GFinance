# GFinance na App Store: o que preencher

## Links obrigatórios
- **Política de Privacidade:** `https://<endereço do servidor>/privacidade`
- **Termos de Uso (EULA):** `https://<endereço do servidor>/termos` (ou o EULA padrão da Apple)
- No Render, defina `PRIVACIDADE_RESPONSAVEL` (nome) e `PRIVACIDADE_EMAIL` (contato). Sem elas, as páginas mostram "a definir".

## Conta para o revisor (App Review → Sign-In Information)
O GFinance não tem cadastro: o acesso é dado pela família. Para o revisor, existe um **modo demonstração**:
- usuário e senha = os valores de `EXPO_PUBLIC_DEMO_USUARIO` e `EXPO_PUBLIC_DEMO_SENHA` usados no build;
- abre só dados fictícios guardados no aparelho; nada vai para o servidor;
- senha pedida ao excluir um cliente ou fornecedor na demonstração: `excluir123`.

Texto sugerido para "Notes":
> GFinance is a private family finance app (no public sign-up; accounts are created by the family administrator).
> Please use the demo credentials above: they open a full-featured demo mode with fictitious data stored only on
> the device. The app uses Face ID only to unlock the app; it never collects biometric data.
> To delete a client or supplier in the demo, use the password "excluir123".

## Exclusão de conta (diretriz 5.1.1(v))
Não se aplica: o app não permite criar contas. Pedidos de exclusão de dados (LGPD) são feitos pelo contato da
Política de Privacidade.

## Privacidade do app (App Privacy)
- **Tracking:** não.
- **Dados coletados, todos ligados à conta e usados só para o funcionamento do app (App Functionality):**
  - Financial Info → Other Financial Info (lançamentos de entradas e saídas);
  - Contact Info → Name (nomes de responsáveis, clientes e fornecedores);
  - Identifiers → User ID (nome de usuário);
  - Other Data (observações livres, modelo do aparelho).
- **Não coletados:** localização, contatos, fotos, saúde, histórico de navegação, diagnósticos, dados de uso.

## Criptografia
`usesNonExemptEncryption = false` (só HTTPS padrão do sistema), já configurado no `app.json`.

## Passo a passo do primeiro envio
1. Criar a conta no Apple Developer Program e uma conta gratuita em expo.dev.
2. Em `mobile/`: `npx eas-cli@latest login` e `npx eas-cli@latest init` (grava o id do projeto no `app.json`).
3. No painel do expo.dev, em *Environment variables* → *production*, criar `EXPO_PUBLIC_API_URL`,
   `EXPO_PUBLIC_DEMO_USUARIO` e `EXPO_PUBLIC_DEMO_SENHA`. O `.env` não vai para o GitHub nem para o build na nuvem:
   sem essas variáveis, o app instalado não acha o servidor e o modo demonstração fica desligado.
4. `npx eas-cli@latest build -p ios --profile production` (os perfis estão em `eas.json`).
5. `npx eas-cli@latest submit -p ios` envia ao TestFlight; testar lá no iPhone antes de mandar para revisão.
6. Capturas de tela: iPhone e iPad (o app aceita os dois). Usar o modo demonstração, nunca dados reais.
