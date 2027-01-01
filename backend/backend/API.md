# GFinance API

Contrato entre o aplicativo (tablet e web, Pessoa B) e o backend (Pessoa A).
Nomes de rotas e campos JSON são exatamente os desta página.

- **Produção:** o site e a API ficam no **mesmo endereço** (`https://SEU_DOMINIO`). Na web, chame `/api/...` com caminho relativo.
- **Local:** `http://localhost:8080`
- **Swagger (só no perfil `dev`):** `http://localhost:8080/swagger-ui.html`
- **Formato:** JSON UTF-8, com `Content-Type: application/json`

## Regras gerais

| Assunto | Regra |
|---|---|
| Datas | `AAAA-MM-DD`, ex.: `"2026-11-30"` |
| Data e hora | ISO 8601 com fuso de Brasília, ex.: `"2026-11-30T18:56:33-03:00"`. Gerada pelo backend |
| Valores | número com ponto e até 2 casas, ex.: `150.50`. Respostas sempre com 2 casas |
| Valores enviados | `amount` **maior que zero** (na entrada pode ser zero se vier `pendingAmount`); `totalToReceive` **zero ou maior** |
| Responsável | toda inclusão e edição envia `responsibleId`, escolhido em `GET /api/responsibles` |
| Histórico | gravado automaticamente pelo backend em toda inclusão e edição |

---

## Login, sessão e CSRF

Toda rota `/api` exige login, **exceto** `POST /api/auth/login` (site) e `POST /api/auth/device-login` (app do iPhone/iPad).

| Item | Como funciona |
|---|---|
| Sessão | cookie `JSESSIONID` (HttpOnly, SameSite=Lax, Secure em produção). Cai após **30 min parado** e, no máximo, **8 h** depois do login |
| CSRF | o backend envia o cookie `XSRF-TOKEN` (legível pelo app). Em todo `POST`, `PUT` e no logout, envie o mesmo valor no cabeçalho `X-XSRF-TOKEN` |
| Credenciais | no `fetch`, use `credentials: 'include'` |
| Novo token | o login troca o id da sessão **e** o `XSRF-TOKEN`: leia o cookie de novo depois de entrar |
| Bloqueio | 5 senhas erradas seguidas bloqueiam o usuário por **1 min** (`423`), mesmo com a senha certa |
| Limite por IP | no máximo **10 logins** e **60 gravações** (`POST`/`PUT`/`DELETE`) por minuto por IP. Passou: `429` com o cabeçalho `Retry-After` (segundos). Consultas (`GET`) não têm limite |
| Tamanho | o corpo das requisições `/api` tem no máximo **64 KB** (`413`) |

### `POST /api/auth/login`
```json
{ "username": "usuario", "password": "senha" }
```
- `204` sem corpo: entrou.
- `401`: usuário ou senha incorretos (mesma mensagem nos dois casos).
- `422`: campo vazio. `423`: bloqueado.

### `POST /api/auth/logout`
`204` sem corpo. Exige `X-XSRF-TOKEN`.

### `GET /api/auth/me`
`200` com `{ "username": "usuario" }`, ou `401` se não houver sessão. O app pode chamar ao abrir para saber se já está logado.

### App do iPhone/iPad: sessão por aparelho

O app usa **o mesmo usuário e senha** do site, com o mesmo bloqueio por tentativas. Em vez de cookie, cada aparelho recebe um **token próprio**:

| Item | Como funciona |
|---|---|
| Envio | cabeçalho `Authorization: Bearer <token>` em toda requisição. Sem cookie e **sem CSRF** (o cabeçalho não pode ser posto por outro site) |
| Validade | **30 dias** a partir do login. Depois disso, `401` e o app pede o login de novo |
| Guarda | o app guarda o token só no Keychain (`expo-secure-store`). No banco fica só o hash SHA-256 |
| Revogar | "Sair" no app revoga só aquele aparelho. Redefinir a senha do admin (`ADMIN_RESET`) revoga todos |

#### `POST /api/auth/device-login`
```json
{ "username": "usuario", "password": "senha", "deviceName": "iPhone 15" }
```
`deviceName` é opcional (até 80 caracteres): o app manda o **modelo** do aparelho, não o nome pessoal.
- `200`: `{ "token": "...", "expiresAt": "2027-01-08T15:00:00-03:00", "username": "usuario" }`. O token só aparece aqui.
- `401`, `422`, `423`, `429`: como no login do site.

#### `POST /api/auth/device-logout`
Com `Authorization: Bearer <token>`. `204`: o token deixou de valer.

---

## Formato de erro

```json
{
  "status": 422,
  "message": "O valor deve ser maior que zero.",
  "errors": [ { "field": "amount", "message": "O valor deve ser maior que zero." } ]
}
```

`errors` vem vazio (`[]`) quando o erro não é de um campo. Nunca há detalhes técnicos na resposta.

| Status | Quando acontece |
|---|---|
| 400 | JSON malformado, número ou data em formato errado, parâmetro obrigatório da URL faltando |
| 401 | sem login, sessão expirada, token do aparelho inválido/vencido/revogado, ou usuário/senha incorretos |
| 403 | `X-XSRF-TOKEN` ausente ou diferente do cookie |
| 404 | registro ou rota `/api` inexistente |
| 405 | método não permitido no endereço |
| 409 | conflito com dados já existentes |
| 422 | validação de campos, responsável inexistente ou inativo (`field: "responsibleId"`), regra de negócio, `Idempotency-Key` inválida ou reutilizada |
| 413 | corpo da requisição acima de 64 KB |
| 423 | usuário bloqueado por tentativas |
| 429 | muitas tentativas de login ou gravações em pouco tempo (veja `Retry-After`) |
| 500 | erro interno inesperado |

---

## Evitar lançamento duplicado (`Idempotency-Key`)

Só em **`POST /api/receipts`** e **`POST /api/outflows`**. O cabeçalho é opcional.

1. Ao **abrir a tela** de nova entrada/saída, gere um UUID.
2. Envie `Idempotency-Key: <uuid>` em **toda tentativa** de salvar essa tela (ex.: repetir após falha de rede).
3. Mesma chave + mesmo corpo em até **24 h**: o backend devolve **a mesma resposta** (status e corpo) e **não grava de novo**.
4. Mesma chave com **corpo diferente**: `422` no campo `Idempotency-Key`. Gere uma chave nova.
5. Se o pedido deu erro (ex.: `404`, `422`), nada é guardado: pode tentar de novo com a mesma chave.
6. Formato: 1 a 64 caracteres entre `A-Z a-z 0-9 - _` (um UUID serve).

---

## Responsáveis

### `GET /api/responsibles`
Responsáveis **ativos**, em ordem de nome.
```json
[ { "id": 1, "name": "Responsável 1" }, { "id": 2, "name": "Responsável 2" } ]
```

---

## Clientes

| Método | Endereço | O que faz |
|---|---|---|
| POST | `/api/clients` | cadastra (`201`) |
| GET | `/api/clients?search=maria&onlyPending=true` | lista em ordem de nome. Os dois parâmetros são opcionais |
| GET | `/api/clients/{id}` | consulta um |
| PUT | `/api/clients/{id}` | edita |
| POST | `/api/clients/{id}/delete` | exclui (`204`). Ver [Excluir cliente ou fornecedor](#excluir-cliente-ou-fornecedor) |

**Envio (POST e PUT):**

| Campo | Obrigatório | Regra |
|---|---|---|
| `name` | sim | até 150 caracteres |
| `otherInfo` | não | até 255 caracteres |
| `totalToReceive` | não | zero ou maior, até 2 casas. Se não vier: `0` no POST; no PUT mantém o valor atual |
| `responsibleId` | sim | responsável ativo |

```json
{ "name": "Maria Souza", "otherInfo": "Paga às sextas", "totalToReceive": 100.00, "responsibleId": 1 }
```

**Resposta (um cliente):**
```json
{ "id": 1, "name": "Maria Souza", "otherInfo": "Paga às sextas",
  "totalToReceive": 100.00, "totalReceived": 130.00, "pendingAmount": 0.00 }
```

- `totalReceived`: soma das entradas do cliente.
- `pendingAmount` = `max(totalToReceive - totalReceived, 0)`. **Nunca negativo**: quem pagou a mais fica com pendente `0` (não existe crédito).
- `onlyPending=true`: só clientes com `pendingAmount > 0`.

**Resposta da lista:**
```json
{ "items": [ { "id": 2, "name": "João", "otherInfo": null, "totalToReceive": 20.00, "totalReceived": 0.00, "pendingAmount": 20.00 } ],
  "totalPending": 20.00 }
```
`totalPending` é a soma dos `pendingAmount` dos itens devolvidos.

---

### Pedidos do cliente

O que o cliente pediu, em texto livre. Ao excluir o cliente, os pedidos dele saem junto.

#### `GET /api/clients/{id}/orders`

Lista do mais novo para o mais antigo. Responde 404 se o cliente não existe.

```json
[{ "id": 3, "clientId": 1, "description": "2 bolos de chocolate", "responsibleName": "Léo", "dateTime": "2026-12-10T14:30:00-03:00" }]
```

#### `POST /api/clients/{id}/orders` → 201

| Campo | Obrigatório | Regra |
|---|---|---|
| `description` | sim | 1 a 1000 caracteres (espaços nas pontas são tirados) |
| `responsibleId` | sim | responsável ativo |

## Fornecedores

| Método | Endereço | O que faz |
|---|---|---|
| POST | `/api/suppliers` | cadastra (`201`) |
| GET | `/api/suppliers?search=dist` | lista em ordem de nome. `search` é opcional |
| GET | `/api/suppliers/{id}` | consulta um |
| PUT | `/api/suppliers/{id}` | edita |
| POST | `/api/suppliers/{id}/delete` | exclui (`204`). Ver [Excluir cliente ou fornecedor](#excluir-cliente-ou-fornecedor) |

**Envio:** `name` (obrigatório, até 150), `otherInfo` (opcional, até 255), `responsibleId` (obrigatório).

**Resposta:**
```json
{ "id": 1, "name": "Distribuidora X", "otherInfo": null, "totalPaid": 50.00 }
```
`totalPaid`: soma das saídas do fornecedor.

---

## Excluir cliente ou fornecedor

`POST /api/clients/{id}/delete` e `POST /api/suppliers/{id}/delete`. É POST (e não DELETE) porque leva a senha no corpo.

| Campo | Obrigatório | Regra |
|---|---|---|
| `password` | sim | a **senha de exclusão** do servidor (variável `DELETE_PASSWORD`), separada do login |
| `deleteRecords` | não (`false`) | apaga as linhas dele **e das entradas/saídas dele** no histórico |
| `deleteReports` | não (`false`) | apaga as entradas (cliente) ou saídas (fornecedor) dele: os valores **saem dos relatórios** |
| `responsibleId` | sim | responsável ativo |

```json
{ "password": "••••••", "deleteRecords": false, "deleteReports": true, "responsibleId": 1 }
```

- Sem marcar nada: **só o cadastro sai**. As entradas/saídas continuam nos relatórios, com `clientId`/`supplierId` `null` e nome `"Cliente excluído"` / `"Fornecedor excluído"`.
- A exclusão sempre fica no histórico, com `action: "EXCLUSAO"` (e `recordName` nulo, porque o nome saiu junto).
- Senha errada: `422` no campo `password`. Depois de 5 erros seguidos, a exclusão fica bloqueada por 5 minutos (`422`, mensagem "Muitas senhas erradas…").
- Servidor sem `DELETE_PASSWORD`: `422` "A exclusão ainda não foi configurada no servidor".

### Apagar uma entrada ou saída

`POST /api/receipts/{id}/delete` e `POST /api/outflows/{id}/delete`, com `{ "responsibleId": 1 }`.

- Não pede senha: o app pergunta se a pessoa tem certeza. A senha de exclusão vale só para cadastros.
- O valor sai dos relatórios. Apagar uma entrada faz o valor dela voltar para o que o cliente deve, até o total combinado.
- Fica no histórico com `action: "EXCLUSAO"`. Se já não existe: `404`.

---

## Entradas (recebimentos)

| Método | Endereço | O que faz |
|---|---|---|
| POST | `/api/receipts` | registra (`201`). Aceita `Idempotency-Key` |
| GET | `/api/receipts?clientId=1&startDate=2026-11-01&endDate=2026-11-30` | lista, mais recentes primeiro. Parâmetros opcionais |
| GET | `/api/receipts/{id}` | consulta uma |
| POST | `/api/receipts/{id}/delete` | apaga uma (`204`). Ver [Apagar uma entrada ou saída](#apagar-uma-entrada-ou-saída) |

**Envio:**

| Campo | Obrigatório | Regra |
|---|---|---|
| `clientId` | sim | cliente existente (`404` se não existir) |
| `amount` | não | valor recebido agora: zero ou maior, até 2 casas. **Pode ser maior que o pendente** |
| `pendingAmount` | não | quanto o cliente **passou a dever** nesta entrada: zero ou maior, até 2 casas. Depois da entrada, o cliente fica devendo `max(pendente atual - amount, 0) + pendingAmount`: o `amount` abate só a dívida que já existia, e o pendente lançado só cai nas próximas entradas |
| `date` | sim | `AAAA-MM-DD` |
| `additionalInfo` | não | até 255 caracteres |
| `paymentMethod` | não | `"PIX"` ou `"CASH"` (dinheiro). Só para registro, não muda nenhum cálculo. Entradas antigas vêm com `null` |
| `responsibleId` | sim | responsável ativo |

```json
{ "clientId": 1, "amount": 60.00, "pendingAmount": 40.00, "date": "2026-11-30", "additionalInfo": "", "responsibleId": 1, "paymentMethod": "PIX" }
```

Pelo menos um de `amount` e `pendingAmount` precisa ser maior que zero (senão `422`: "Informe o valor recebido ou o valor pendente."). Só com `pendingAmount`, nenhum recebimento é gravado e a resposta vem com `id: null`.

**Resposta:**
```json
{ "id": 1, "clientId": 1, "clientName": "Maria Souza", "amount": 60.00, "pendingAdded": 40.00, "date": "2026-11-30", "additionalInfo": "", "paymentMethod": "PIX",
  "responsibleName": "Responsável 1", "dateTime": "2026-11-30T14:20:00-03:00" }
```
`dateTime` é quando a entrada foi registrada; `date` é o dia escolhido pela pessoa.

---

## Saídas

| Método | Endereço | O que faz |
|---|---|---|
| POST | `/api/outflows` | registra (`201`). Aceita `Idempotency-Key` |
| GET | `/api/outflows?startDate=2026-11-01&endDate=2026-11-30` | lista, mais recentes primeiro. Parâmetros opcionais |
| GET | `/api/outflows/{id}` | consulta uma |
| POST | `/api/outflows/{id}/delete` | apaga uma (`204`). Ver [Apagar uma entrada ou saída](#apagar-uma-entrada-ou-saída) |

**Envio:**

| Campo | Obrigatório | Regra |
|---|---|---|
| `supplierId` | **sim** | fornecedor existente |
| `description` | não | até 255 caracteres |
| `amount` | sim | maior que zero, até 2 casas |
| `date` | sim | `AAAA-MM-DD` |
| `responsibleId` | sim | responsável ativo |

```json
{ "supplierId": 1, "description": "Compra de material", "amount": 80.00, "date": "2026-11-30", "responsibleId": 2 }
```

**Resposta:**
```json
{ "id": 1, "supplierId": 1, "supplierName": "Distribuidora X", "description": "Compra de material", "amount": 80.00, "date": "2026-11-30",
  "responsibleName": "Responsável 2", "dateTime": "2026-11-30T14:20:00-03:00" }
```

---

## Possíveis repetidos

Mesma pessoa, mesmo valor e, entre os dois, menos de 24 horas de registro ou a mesma data. Só avisa: o servidor continua aceitando os dois.

| Método | Endereço | O que faz |
|---|---|---|
| GET | `/api/duplicates` | lista os registrados nos últimos 30 dias que ninguém conferiu, mais recentes primeiro |
| POST | `/api/duplicates/keep` | mantém os dois e não avisa mais (`204`). Corpo: `{ "recordType": "RECEBIMENTO", "recordId": 2 }` |

```json
[{ "recordType": "RECEBIMENTO", "personId": 1, "personName": "Maria Souza", "amount": 60.00,
   "original": { "id": 1, "date": "2026-11-29", "dateTime": "2026-11-29T14:20:00-03:00", "responsibleName": "Responsável 1", "description": null, "paymentMethod": "PIX" },
   "repeated": { "id": 2, "date": "2026-11-30", "dateTime": "2026-11-30T09:05:00-03:00", "responsibleName": "Responsável 2", "description": null, "paymentMethod": "PIX" } }]
```
- `recordType`: `RECEBIMENTO` ou `SAIDA`. Para apagar o repetido, use a rota de apagar com `repeated.id`.
- `POST /api/receipts` e `/api/outflows` aceitam `duplicateConfirmed: true` (opcional): a pessoa já viu o aviso antes de salvar, então o registro não entra nesta lista.

---

## Relatórios

### `GET /api/reports/period?startDate=2026-11-01&endDate=2026-11-30`
Os dois parâmetros são obrigatórios (`400` se faltar). `startDate` depois de `endDate`: `422`. As datas das pontas entram na soma.
```json
{ "startDate": "2026-11-01", "endDate": "2026-11-30", "totalReceipts": 130.50, "totalOutflows": 40.00, "result": 90.50 }
```
`result` = entradas − saídas. Negativo: saiu mais do que entrou.

### `GET /api/reports/monthly?months=6`
Últimos `months` meses (1 a 24, padrão 6), do mais antigo ao **mês atual**, incluindo meses sem movimento.
```json
[ { "month": "2026-10", "totalReceipts": 200.00, "totalOutflows": 15.00, "result": 185.00 },
  { "month": "2026-11", "totalReceipts": 130.50, "totalOutflows": 40.00, "result": 90.50 } ]
```

---

## Histórico

### `GET /api/activities?page=0&size=50&startDate=2026-11-01&endDate=2026-11-30`
Mais recente primeiro. `page` começa em **0** (padrão 0); `size` de 1 a 100 (padrão 50). Datas opcionais.
```json
{
  "items": [
    { "id": 9, "responsibleName": "Responsável 1", "action": "INCLUSAO", "recordType": "SAIDA",
      "recordId": 2, "recordName": "Distribuidora X", "amount": 19.50, "dateTime": "2026-11-30T22:41:08-03:00" }
  ],
  "page": 0, "size": 50, "totalItems": 9
}
```
- `action`: `INCLUSAO`, `EDICAO` ou `EXCLUSAO`
- `recordType`: `CLIENTE`, `FORNECEDOR`, `RECEBIMENTO` ou `SAIDA`
- `recordName`: nome do cliente (cliente e entrada) ou do fornecedor (fornecedor e saída)
- `amount`: valor da entrada/saída; `null` em cadastro de cliente/fornecedor

---

## Site web (versão para navegador)

O backend serve o site gerado por `npx expo export -p web`, no mesmo endereço da API.

| Pedido | Resposta |
|---|---|
| Arquivo que existe (`/_expo/...`, `/assets/...`, `/favicon.ico`) | o arquivo |
| Qualquer outra rota que não começa com `/api` (ex.: `/clientes/5`) | o `index.html` (o Expo Router assume a rota) |
| Rota `/api` que não existe | `404` em JSON (`401` se não estiver logado) |
| `/_expo/static/*` e `/assets/*` | cache de 1 ano (nomes têm hash) |
| `index.html` | sem cache: uma publicação nova aparece no próximo carregamento |

**Antes de exportar o site:** em `mobile/src/constants/config.ts`, todos os itens de `MODULOS_REAIS` precisam estar `true`. Com `false`, o site usa dados fictícios e não fala com o backend.

**Política de segurança (CSP)** enviada em todas as respostas:
```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:;
font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
```
Na prática: nada de script inline, CDN externa, fonte do Google por URL ou chamada a outro domínio. Fontes e imagens devem vir no próprio export (como o `@expo-google-fonts` já faz).

## Desenvolvimento do app no navegador

- **Recomendado:** `npx expo start --web` com o proxy do `metro.config.js` (`API_PROXY_TARGET=http://localhost:8080` no `.env` do app). Assim o site e a API ficam no mesmo endereço, igual à produção.
- **Sem proxy:** no perfil `dev` o backend aceita CORS **só** de `http://localhost:8081`, com credenciais, métodos `GET`, `POST`, `PUT`, `OPTIONS` e cabeçalhos `Content-Type`, `X-XSRF-TOKEN`, `Idempotency-Key`. Fora do `dev` não há CORS.
- **Android (APK):** o endereço completo vem de `EXPO_PUBLIC_API_URL` (ex.: `https://SEU_DOMINIO`).
