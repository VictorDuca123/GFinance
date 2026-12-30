# GFinance na App Store: o que preencher

## Página do produto (App Store Connect → Distribuição)
Idioma principal: **Português (Brasil)**. Distribuição: **não listada** (só quem tem o link).

| Campo | Valor |
|---|---|
| Nome | GFinance: Gestão Financeira |
| Subtítulo | Entradas, saídas e clientes |
| Categoria principal | Negócios |
| Categoria secundária | Finanças |
| Preço | Grátis |
| Disponibilidade | Só Brasil |
| Copyright | 2026 GFinance |
| Palavras-chave | controle,caixa,recebimentos,pagamentos,fornecedores,relatórios,pendências,lucro,vendas |

"Negócios" vem primeiro porque o app é um caderno de registros: não movimenta dinheiro, não acessa bancos e não
oferece crédito nem investimento. A diretriz 5.1.1(ix) exige empresa para serviços financeiros regulados.

**Descrição**
> O GFinance organiza o dinheiro de um pequeno negócio familiar em um só lugar.
>
> • Registre entradas e saídas em poucos toques
> • Veja quanto o mês rendeu e compare com o anterior
> • Saiba quem ainda precisa pagar e quanto falta
> • Acompanhe clientes, fornecedores e pedidos
> • Consulte relatórios e gráficos dos últimos 6 meses e gere PDF
> • Confira no histórico quem fez cada alteração
> • Proteja o app com Face ID ou o código do aparelho
>
> O GFinance é de uso privado: não há cadastro aberto, e o acesso é criado por quem administra o sistema.
> O app só registra informações. Ele não movimenta dinheiro, não faz pagamentos e não se conecta a bancos.

## Links obrigatórios
- **Suporte:** `https://gfinance-0y13.onrender.com/suporte`
- **Política de Privacidade:** `https://gfinance-0y13.onrender.com/privacidade`
- **Termos de Uso (EULA):** `https://gfinance-0y13.onrender.com/termos` (ou o EULA padrão da Apple)
- No Render, defina `PRIVACIDADE_RESPONSAVEL` (nome) e `PRIVACIDADE_EMAIL` (contato). Sem elas, as páginas mostram "a definir".

## Conta para o revisor (App Review → Sign-In Information)
O GFinance não tem cadastro: o acesso é dado pela família. Para o revisor, existe um **modo demonstração**:
- usuário e senha = os valores de `EXPO_PUBLIC_DEMO_USUARIO` e `EXPO_PUBLIC_DEMO_SENHA` usados no build
  (nunca o acesso real da família, nem uma senha igual à dele);
- abre só dados inventados (`src/services/dadosDemo.ts`), que acompanham a data de hoje; nada vai para o servidor;
- os dados recomeçam do zero a cada entrada na demonstração;
- senha pedida ao excluir um cliente ou fornecedor na demonstração: `excluir123`.

**Texto para "Notes"**
> This app is intended for UNLISTED distribution. We will submit the unlisted app request after this submission.
>
> GFinance is a private bookkeeping app for a small family business. It only records income, expenses, customers and
> suppliers. It does not move money, process payments, connect to banks, or offer loans or investments.
>
> There is no sign-up in the app: accounts are created by the family administrator.
>
> HOW TO REVIEW: sign in with the demo credentials provided above. They open a built-in demo mode with all the
> features of the app and fictitious data stored only on the device. Nothing is sent to our server. We use a demo mode
> because the real account contains private financial and customer data that we are not able to share. If you need
> prior approval for this demo mode, please consider this note as our request.
>
> When saving a record, the app asks who is making the change: choose any name. To delete a customer or supplier in the
> demo, use the password "excluir123". Demo data is reset at every sign-in.
>
> Face ID is optional and only unlocks the app. The app never receives biometric data.

## Pedido de distribuição não listada
Enviar **depois** de mandar o app para revisão: <https://developer.apple.com/contact/request/unlisted-app/>
> GFinance is a private bookkeeping app used only by the members of one family business. It has no public sign-up, and
> accounts are created by the administrator, so it is not useful to the general public. We need a direct App Store link
> so that these few people can install and update it. Access is protected by individual sign-in and optional Face ID.

## Capturas de tela
iPhone 6,9" (1320 × 2868), iPhone 6,3" (1206 × 2622) e iPad 13" (2064 × 2752), sempre no modo demonstração.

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
