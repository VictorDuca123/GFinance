# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Users

Uma família que administra o próprio negócio e divide **um único tablet Android** entre três pessoas (os "responsáveis"). As idades e a familiaridade com tecnologia variam entre elas, e o uso é informal, no ritmo do dia a dia do negócio. O trabalho delas é:

- registrar o que entra (recebimentos de clientes) e o que sai (despesas);
- manter clientes e fornecedores cadastrados;
- saber quanto cada cliente ainda deve;
- conferir, por período, se o negócio teve lucro ou prejuízo;
- ver quem fez cada alteração.

## Product Purpose

O GFinance (antes chamado ProFin) centraliza o controle financeiro do negócio num lugar só, para os três responsáveis, com rastreabilidade: toda inclusão ou edição fica registrada com quem fez, o que fez e quando. O sucesso é a família lançar e consultar tudo pelo tablet com poucos toques, confiar que o que aparece como salvo foi mesmo gravado, e responder "quanto entrou, quanto saiu e quem mexeu" sem planilha nem caderno.

## Positioning

É um app financeiro **interno**, usado por pessoas não técnicas, que precisa parecer profissional, sóbrio e confiável. É uma ferramenta feita para **um dispositivo compartilhado por uma família**, não um app pessoal nem um ERP. A identidade é por operação: ao tocar em Salvar (depois de preencher), o app pergunta "Quem vai fazer essa alteração?" e mostra três botões grandes com os nomes. A escolha nunca fica guardada (RF07–RF09). Consultas e relatórios não pedem identificação. O app só declara sucesso depois que o servidor confirma a gravação (RF14).

## Operating Context

- O tablet é compartilhado e tem bloqueio de tela. Escolher um nome é rastreabilidade operacional, não prova de identidade. Um PIN individual é opcional e ainda não foi adotado (RNF09).
- Orientação: o design de referência é o tablet **na horizontal** (1280 x 800 dp). O app continua funcionando em retrato (`orientation: default`).
- Os dados ficam num servidor: app → HTTPS → API REST (Java/Spring Boot) → MySQL. O app nunca acessa o banco diretamente (RF13, RNF03).
- A hospedagem pode ser gratuita e suspender por inatividade. A falta de conexão é uma situação comum e esperada (RNF08).
- A entrega é por instalação direta de APK, sem Play Store (RNF01).
- Equipe: a Pessoa A cuida do backend e a Pessoa B do app. É um projeto acadêmico do curso de ADS para um negócio real.

## Capabilities and Constraints

- **Módulos:**
  - Clientes: cadastro, consulta e edição. O cadastro tem "Valor que deve" (opcional; vazio = 0 = sem dívida), enviado como `totalToReceive`. Pendente ("Falta pagar") = max(valor que deve − já pagou, 0): pagar a mais deixa 0, não existe crédito. O detalhe mostra "Valor que deve", "Já pagou" e "Falta pagar".
  - Recebimentos: vinculados a um cliente. O valor é livre, independente do quanto o cliente deve (pode passar do pendente, e cliente em dia também recebe). O formulário só mostra o pendente como informação; a dívida se consulta em Clientes.
  - Fornecedores: sem controle de pendências. Nas telas se chama **"Pagamentos"** ("Novo pagamento"); rotas, código e API continuam "fornecedores".
  - Saídas: registrar uma saída é registrar um **valor pago a um fornecedor cadastrado** (em Pagamentos). A saída guarda fornecedor, valor, data e observação opcional; cada fornecedor mostra o total já pago a ele. Não existe "a pagar" (não há valor devido a fornecedor). Depende dos campos `supplierId` na saída e `totalPaid` no fornecedor (pedido à equipe do backend).
  - Relatórios por período: total de recebimentos, total de saídas e resultado, que pode ser negativo. O gráfico dos últimos 6 meses usa os totais mensais do servidor.
  - Histórico: somente leitura, do mais recente para o mais antigo, carregado em páginas ao rolar. Mostra quem, o que fez, o nome do registro, o valor (+ R$ verde na entrada, − R$ vermelho na saída) e quando. O "antes → depois" do canvas não existe na API.
- **Termos do produto** (usar sempre estes): responsável, entrada (nas telas; o código e a API ainda usam "recebimento"), pagamentos (nas telas; o código usa "fornecedores"), saída, valor pendente, resultado, histórico, "Quem vai fazer essa alteração?".
- **Dinheiro:** valores em BRL ("R$ 1.234,56"), calculados pelo backend com DECIMAL. O app não recalcula totais oficiais. Datas aparecem como dd/mm/aaaa.
- **Estados obrigatórios em toda tela:** carregando, lista vazia, erro com "Tentar novamente" e confirmação (RNF05).
- **Salvar:** a pessoa toca em Salvar, escolhe o nome e o app envia na hora. Não existe Desfazer nem espera. "Registrado com sucesso" só aparece depois da resposta do servidor (RF14). Não existe estorno depois de gravado (a API não tem essa rota).
- **Gravações:** nunca são repetidas automaticamente. Entradas e saídas levam uma `Idempotency-Key` por operação: se a conexão cair e a pessoa tentar de novo com os mesmos dados, a chave é a mesma e o servidor não duplica. Erros de validação aparecem junto do campo certo.
- **Acesso (login):** o app (Android e web) entra com usuário e senha (`/api/auth/login`) e usa sessão por cookie HttpOnly; nada de senha guardada no aparelho. Ao abrir, `/api/auth/me` decide entre login e tela inicial. Qualquer 401 fora do login mostra o login por cima, com "Sua sessão expirou…", sem perder a tela aberta. 5 erros seguidos bloqueiam por 15 minutos (423). Gravações levam o cabeçalho anti-CSRF `X-XSRF-TOKEN`. "Sair" fica discreto na tela inicial. A escolha do responsável a cada alteração continua igual.
- **Stack fixa (RNF02):** React Native + Expo + TypeScript + Expo Router. Sem novas dependências sem decisão explícita.
- **Ainda não decidido pela equipe:** campos extras de cliente e fornecedor e adoção de PIN.

## Brand Commitments

- O nome **GFinance** é fixo.
- A identidade visual é **verde musgo** e já está definida: muda só com decisão explícita da equipe. O amarelo marca valor pendente e os vermelhos marcam saídas e erros.
- Fonte Inter no app; Philosopher só no nome "GFinance".
- Tom: profissional, sóbrio e confiável. Nada chamativo; animações discretas e nenhuma animação de abertura.
- Referência visual: o canvas "GFinance: telas do tablet" (telas 1 a 13).
- Nunca usar nomes reais de pessoas, clientes ou responsáveis, valores reais, URLs ou IPs em código, telas de exemplo ou documentação. Exemplos usam "Responsável 1, 2 e 3" e "Cliente Teste".

## Evidence on Hand

- Requisitos completos (RF01–RF14, RU01–RU05, RNF01–RNF09) num documento mantido fora do repositório.
- Contrato da API: `mobile/src/services/contrato.ts`.
- Dados fictícios: `mobile/src/services/mockApi.ts`.
- Não existem logotipo final, depoimentos, métricas de uso nem capturas reais, e nada disso deve ser inventado.

## Product Principles

1. **Poucos toques, botões grandes.** Toda operação frequente (lançar, cadastrar, editar) termina rápido e cabe no toque de qualquer um dos três (RU04, RNF05).
2. **Nunca mentir sobre o estado.** Sucesso só depois da confirmação do servidor. Falha nunca aparece como concluída, e números nunca são inventados quando a API não responde.
3. **Quem fez fica claro.** A identificação é por operação, rápida e nunca reaproveitada. O histórico responde "quem mexeu" sem ambiguidade.
4. **Português claro, sem jargão.** As mensagens dizem o que aconteceu e o que fazer em seguida.
5. **Consultar é livre.** Ver listas, relatórios e histórico nunca exige identificação nem passos extras.

## Accessibility & Inclusion

- Pessoas não técnicas, de idades e familiaridade com tecnologia diferentes, usam o mesmo aparelho. Nenhum texto abaixo de 16 sp; alvos de toque de 40 dp ou mais visíveis, com área de toque de pelo menos 48 dp (padrão do Android); boa legibilidade em retrato e em paisagem.
- Valores em R$ sempre legíveis: algarismos de largura fixa e peso forte.
- Lucro e prejuízo, erro e sucesso nunca são indicados só por cor: sempre há texto junto.
- Leitor de tela (TalkBack): controles e gráficos com rótulos descritivos.
