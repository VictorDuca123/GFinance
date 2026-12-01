# GFinance — Backend

API REST e servidor do site web do GFinance.

- Spring Boot 4.2, Java 21, PostgreSQL 18 (o PC pode usar o 17), Flyway
- Contrato da API para o app: [API.md](API.md)
- Hospedagem gratuita (Render + Aiven + UptimeRobot): [ops/HOSPEDAGEM.md](ops/HOSPEDAGEM.md)

## Variáveis de ambiente

Nada sensível fica no código. Tudo vem do ambiente:

| Variável | Uso |
|---|---|
| `DB_USER`, `DB_PASSWORD` | usuário e senha do PostgreSQL usados pela aplicação |
| `DB_MIGRATION_USER`, `DB_MIGRATION_PASSWORD` | opcional; usuário dono das tabelas, usado só pelo Flyway. Sem eles, o Flyway usa `DB_USER` |
| `SPRING_DATASOURCE_URL` | opcional; padrão `jdbc:postgresql://localhost:5432/sgf` |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | criam o primeiro login, **só** se a tabela `app_users` estiver vazia. Senha com pelo menos 10 caracteres |
| `ADMIN_RESET` | `true` redefine a senha de `ADMIN_USERNAME` (ou cria esse usuário) na subida e zera o bloqueio. Remova depois de usar |
| `SPRING_PROFILES_ACTIVE` | `dev` no seu computador; `prod` no servidor |
| `PORT` | porta HTTP; o Render define sozinho (padrão `8080`) |
| `DB_CA_CERT` | só em produção: certificado (PEM) da autoridade do Aiven, usado no SSL `verify-full` |
| `NVD_API_KEY` | só para a verificação de dependências |

No IntelliJ: Run > Edit Configurations > Environment variables.

## Perfis

| | `dev` | qualquer outro (ex.: `prod`) |
|---|---|---|
| Cookie `Secure` | desligado (http local) | ligado |
| HSTS | desligado | ligado (atrás do proxy https) |
| CORS | só `http://localhost:8081`, com credenciais | nenhum |
| Swagger | `/swagger-ui.html` | desligado |

Em produção (Render) o app roda no contêiner da imagem Docker, na porta `PORT`, atrás do proxy https do Render. No perfil `prod` o Tomcat confia nos cabeçalhos `X-Forwarded-*` vindos da rede interna (faixas privadas), o que faz o cookie `Secure` e o HSTS funcionarem. A conexão com o banco usa SSL `verify-full`, com o certificado do Aiven na variável `DB_CA_CERT`.

## Rodar localmente

```powershell
cd backend\backend
.\mvnw.cmd spring-boot:run
```
As tabelas são criadas e atualizadas pelo Flyway na subida.

**Primeira vez no PC:** instale o PostgreSQL 17 e rode `powershell -ExecutionPolicy Bypass -File .\ops\local\preparar-postgres-local.ps1` num terminal com `DB_USER` e `DB_PASSWORD` definidos. Ele cria o usuário (sem privilégios de administrador) e os bancos `sgf` e `sgf_test`.

**Migrações:** ficam em `db/migration/postgresql/`. Nunca edite uma migração já aplicada; mudanças no banco vão sempre numa migração nova (próxima: `V2__...`), sem comentários.

As migrações antigas do MySQL (`V1` a `V4`) estão guardadas sem alteração em `db/migration/mysql/`, apenas como histórico: o projeto não usa mais MySQL.

## Site web

1. A Pessoa B gera o site com `npx expo export -p web` (com `MODULOS_REAIS` todos `true`).
2. Copie o **conteúdo** da pasta `dist` para `src/main/resources/static/` (a pasta fica fora do Git).
3. Gere o `.jar` (`.\mvnw.cmd clean package`). O site vai dentro dele.

Regras de entrega, cache e CSP: veja a seção "Site web" do [API.md](API.md).

## Testes

```powershell
.\mvnw.cmd clean verify
```

- Usam **sempre** o banco `sgf_test` do PostgreSQL local. A URL é fixada pelos próprios testes e ignora `SPRING_DATASOURCE_URL`.
- Antes de cada teste há uma trava: se o banco conectado não terminar em `_test`, o teste para **sem apagar nada**.
- O usuário de teste usa uma senha aleatória gerada a cada execução. Nenhum dado real é usado.
- Cobrem: login, bloqueio, sessão, CSRF, 401/403/404/405/422, cabeçalhos de segurança, CORS, cálculo do pendente, idempotência (inclusive pedidos simultâneos), relatórios, histórico, site com fallback e logs sem dados sensíveis.

## Verificação de dependências (OWASP)

```powershell
$env:NVD_API_KEY = [Environment]::GetEnvironmentVariable('NVD_API_KEY','User')
.\mvnw.cmd org.owasp:dependency-check-maven:check
```
Falha se alguma dependência tiver vulnerabilidade com CVSS 7 ou mais. Relatório em `target/dependency-check-report.html`.

## Backup do banco

Feito pelo GitHub Actions ([`.github/workflows/backup.yml`](../../.github/workflows/backup.yml)), todo dia às 03:17 (horário de Brasília):

1. `pg_dump` do banco no Aiven, com SSL `verify-full`, usando o usuário **só de leitura** `gfinance_backup`.
2. Restaura o backup num PostgreSQL temporário da própria execução e confere tabelas, triggers e histórico do Flyway ([`ops/backup/conferir-restauracao.sh`](ops/backup/conferir-restauracao.sh)). Se não bater, a execução falha e o GitHub te avisa por e-mail.
3. Criptografa com [`age`](https://age-encryption.org) usando a **chave pública** (variável `BACKUP_AGE_RECIPIENT` do repositório). A **chave privada fica só com você**, fora do GitHub.
4. Guarda o arquivo `.age` como artefato da execução por **7 dias**. Como o repositório é público, o arquivo só é útil para quem tiver a chave privada.

O agendamento do GitHub só roda na branch padrão (`main`). O backup também roda ao alterar o próprio workflow e pelo botão **Run workflow** na aba Actions.

**Restaurar no seu PC** (num banco **novo**; nunca grava por cima de um banco que já existe):
```powershell
powershell -ExecutionPolicy Bypass -File .\ops\backup\restaurar-backup.ps1 -Arquivo C:\caminho\gfinance-AAAAMMDD-HHMMSS.dump.age -ChavePrivada C:\caminho\chave-backup.txt -BancoNovo sgf_restaurado
```
Precisa do `age` (`winget install FiloSottile.age`), do PostgreSQL local e de `DB_USER`/`DB_PASSWORD` no terminal.

## Segurança

- Senhas com BCrypt (força 12). Mesma mensagem para usuário inexistente e senha errada. Bloqueio de 1 min após 5 erros.
- Toda rota `/api` exige login, exceto `/api/auth/login`. CSRF ligado. O id da sessão muda no login.
- Só consultas parametrizadas. Erros nunca devolvem stack trace, SQL ou detalhes internos.
- Logs não gravam senha, cookie, token, corpo de requisição nem dados de clientes. Erros inesperados registram só o tipo da exceção e o stack trace, sem a mensagem.
- O `.gitignore` bloqueia `.env`, chaves, logs, backups (`*.sql`, exceto migrações) e a pasta `static/`.
