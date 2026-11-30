# GFinance API

Documentação para integração do aplicativo (Pessoa B) com o backend (Pessoa A).

- **Endereço local:** `http://localhost:8080`
- **Documentação interativa (Swagger):** `http://localhost:8080/swagger-ui.html`
- **Formato:** JSON, com `Content-Type: application/json`

## Regras gerais

| Assunto | Regra |
|---|---|
| Datas | `AAAA-MM-DD`, ex.: `"2026-11-29"` |
| Data e hora | `AAAA-MM-DDTHH:MM:SS`, horário de Brasília, gerada pelo backend |
| Valores | número com ponto e até 2 casas, ex.: `150.50`. Sempre maior que zero |
| Responsável | toda inclusão e edição envia `responsibleId`, escolhido da lista de `GET /api/responsibles`. Nunca enviar nome digitado |
| Histórico | é gravado automaticamente pelo backend em toda inclusão e edição |

## Evitar cadastro duplicado (Idempotency-Key)

Os POSTs de clientes, fornecedores, recebimentos e saídas aceitam o cabeçalho opcional `Idempotency-Key` (até 64 caracteres).

1. Ao **abrir a tela de cadastro**, o app gera um UUID novo.
2. Envia esse UUID no cabeçalho em **toda tentativa** de salvar aquela tela.
3. Se o mesmo UUID chegar de novo, o backend **não cria outro registro** e devolve o já criado.
4. Depois de salvar com sucesso, a próxima tela de cadastro gera um UUID novo.

## Formato de erro

Todo erro tem este formato:

```json
{ "status": 400, "erro": "O valor deve ser maior que zero.", "dataHora": "2026-11-29T22:30:00" }
```

| Status | Quando acontece |
|---|---|
| 400 | campo obrigatório vazio, valor inválido, JSON ou data mal formatados, responsável inexistente ou inativo, regra de negócio |
| 404 | registro ou endereço não encontrado |
| 405 | método HTTP não permitido no endereço |
| 409 | conflito com dados já existentes |
| 500 | erro interno inesperado |

---

## Responsáveis

### `GET /api/responsibles`
Lista os responsáveis **ativos**, em ordem de nome.

```json
[ { "id": 1, "nome": "Ricardo" }, { "id": 2, "nome": "Rafael" } ]
```

---

## Clientes

| Método | Endereço | O que faz |
|---|---|---|
| POST | `/api/clients` | cadastra |
| GET | `/api/clients` | lista em ordem de nome |
| GET | `/api/clients/{id}` | consulta um |
| PUT | `/api/clients/{id}` | edita |

**Envio (POST e PUT):**

| Campo | Obrigatório | Regra |
|---|---|---|
| `nome` | sim | até 150 caracteres |
| `outrasInformacoes` | não | até 255 caracteres |
| `responsibleId` | sim | responsável ativo |

```json
{ "nome": "Maria Souza", "outrasInformacoes": "Paga às sextas", "responsibleId": 1 }
```

**Resposta:**
```json
{
  "id": 1, "nome": "Maria Souza", "outrasInformacoes": "Paga às sextas",
  "totalAReceber": 0.00, "dataHoraRegistro": "2026-11-29T17:07:50",
  "responsavelId": 1, "responsavelNome": "Ricardo"
}
```

---

## Fornecedores

| Método | Endereço | O que faz |
|---|---|---|
| POST | `/api/suppliers` | cadastra |
| GET | `/api/suppliers` | lista em ordem de nome |
| GET | `/api/suppliers/{id}` | consulta um |
| PUT | `/api/suppliers/{id}` | edita |

**Envio:** mesmos campos de clientes (`nome`, `outrasInformacoes`, `responsibleId`).

**Resposta:**
```json
{
  "id": 1, "nome": "Distribuidora X", "outrasInformacoes": null,
  "dataHoraRegistro": "2026-11-29T18:00:00", "responsavelId": 3, "responsavelNome": "Romilton"
}
```

---

## Recebimentos

| Método | Endereço | O que faz |
|---|---|---|
| POST | `/api/receipts` | registra |
| GET | `/api/receipts` | lista, mais recentes primeiro |
| GET | `/api/receipts?clienteId=1` | lista de um cliente |
| GET | `/api/receipts/{id}` | consulta um |

**Envio:**

| Campo | Obrigatório | Regra |
|---|---|---|
| `clienteId` | sim | cliente existente |
| `valor` | sim | maior que zero, até 2 casas |
| `dataRecebimento` | sim | `AAAA-MM-DD` |
| `informacoesAdicionais` | não | até 255 caracteres |
| `responsibleId` | sim | responsável ativo |

```json
{ "clienteId": 1, "valor": 150.50, "dataRecebimento": "2026-11-29", "responsibleId": 1 }
```

**Resposta:**
```json
{
  "id": 1, "clienteId": 1, "clienteNome": "Maria Souza", "valor": 150.50,
  "dataRecebimento": "2026-11-29", "informacoesAdicionais": null,
  "dataHoraRegistro": "2026-11-29T21:00:00", "responsavelId": 1, "responsavelNome": "Ricardo"
}
```

---

## Saídas

| Método | Endereço | O que faz |
|---|---|---|
| POST | `/api/expenses` | registra |
| GET | `/api/expenses` | lista, mais recentes primeiro |
| GET | `/api/expenses/{id}` | consulta uma |

**Envio:**

| Campo | Obrigatório | Regra |
|---|---|---|
| `descricao` | sim | até 255 caracteres |
| `valor` | sim | maior que zero, até 2 casas |
| `dataSaida` | sim | `AAAA-MM-DD` |
| `fornecedorId` | não | fornecedor existente, se enviado |
| `responsibleId` | sim | responsável ativo |

```json
{ "descricao": "Compra de material", "valor": 80.00, "dataSaida": "2026-11-29", "fornecedorId": 1, "responsibleId": 2 }
```

**Resposta:**
```json
{
  "id": 1, "descricao": "Compra de material", "valor": 80.00, "dataSaida": "2026-11-29",
  "fornecedorId": 1, "fornecedorNome": "Distribuidora X",
  "dataHoraRegistro": "2026-11-29T21:05:00", "responsavelId": 2, "responsavelNome": "Rafael"
}
```

---

## Relatório por período

### `GET /api/reports/summary?inicio=2026-11-01&fim=2026-11-30`
Ambos os parâmetros são obrigatórios. `inicio` não pode ser depois de `fim`. As datas das pontas entram na soma.

```json
{ "inicio": "2026-11-01", "fim": "2026-11-30", "totalRecebimentos": 150.50, "totalSaidas": 200.00, "resultado": -49.50 }
```

`resultado` = recebimentos − saídas. Negativo significa que saiu mais do que entrou.

---

## Histórico

### `GET /api/history`
Lista do mais recente para o mais antigo.

```json
[
  {
    "id": 2, "dataHora": "2026-11-29T17:08:53", "responsavelId": 2, "responsavelNome": "Rafael",
    "acao": "EDICAO", "tipoRegistro": "CLIENTE", "idRegistro": 1
  }
]
```

- `acao`: `INCLUSAO` ou `EDICAO`
- `tipoRegistro`: `CLIENTE`, `FORNECEDOR`, `RECEBIMENTO` ou `SAIDA`
- `idRegistro`: o `id` do registro afetado

## Como rodar o backend localmente

1. Ter Java e MySQL instalados, com o banco `sgf` criado.
2. Definir as variáveis de ambiente `DB_USER` e `DB_PASSWORD` (no IntelliJ: Run > Edit Configurations > Environment variables).
3. Rodar `BackendApplication`. As tabelas são criadas automaticamente pelo Flyway.