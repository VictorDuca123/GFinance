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
