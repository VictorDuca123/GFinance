# GFinance — Backend

API REST e servidor do site web do GFinance.

- Spring Boot 4.2, Java 21, PostgreSQL 17, Flyway
- Contrato da API para o app: [API.md](API.md)

## Variáveis de ambiente

Nada sensível fica no código. Tudo vem do ambiente:

| Variável | Uso |
|---|---|
| `DB_USER`, `DB_PASSWORD` | usuário e senha do PostgreSQL usados pela aplicação |
| `DB_MIGRATION_USER`, `DB_MIGRATION_PASSWORD` | opcional; usuário dono das tabelas, usado só pelo Flyway. Sem eles, o Flyway usa `DB_USER` |
| `SPRING_DATASOURCE_URL` | opcional; padrão `jdbc:postgresql://localhost:5432/sgf` |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | criam o primeiro login, **só** se a tabela `app_users` estiver vazia. Senha com pelo menos 10 caracteres |
| `SPRING_PROFILES_ACTIVE` | `dev` no seu computador; `prod` no servidor |
| `NVD_API_KEY` | só para a verificação de dependências |

No IntelliJ: Run > Edit Configurations > Environment variables.

## Perfis

| | `dev` | qualquer outro (ex.: `prod`) |
|---|---|---|
| Cookie `Secure` | desligado (http local) | ligado |
| HSTS | desligado | ligado (atrás do proxy https) |
| CORS | só `http://localhost:8081`, com credenciais | nenhum |
| Swagger | `/swagger-ui.html` | desligado |

Em produção o app escuta só em `127.0.0.1` atrás do Caddy. O Tomcat confia nos cabeçalhos `X-Forwarded-*` apenas quando vêm de `127.0.0.1`/`::1`.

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

## Backup do MySQL

Scripts em [`ops/backup`](ops/backup) (Linux, usados no servidor):

| Arquivo | O que faz |
|---|---|
| `backup-mysql.sh` | `mysqldump` consistente (`--single-transaction`, com triggers), compactado, em `/var/backups/gfinance` (permissão 700). Apaga backups com mais de 7 dias |
| `restaurar-mysql.sh ARQUIVO [BANCO_NOVO]` | restaura num banco **novo**. Recusa gravar por cima de um banco que já existe |
| `testar-restauracao.sh` | restaura o último backup num banco temporário, confere tabelas, triggers, migrações e contagens, e apaga o temporário |
| `gfinance-backup.service` / `.timer` | executa backup + teste de restauração todo dia às 03:00 |
| `backup.cnf.exemplo` | modelo do arquivo de credenciais (`/etc/gfinance/backup.cnf`, permissão 600) |

Credenciais nunca vão na linha de comando: os scripts leem o arquivo `.cnf`.

**Permissões do usuário de backup no MySQL:**
```sql
GRANT SELECT, SHOW VIEW, TRIGGER, LOCK TABLES ON sgf.* TO 'gfinance_backup'@'localhost';
GRANT ALL PRIVILEGES ON `sgf\_restore\_check%`.* TO 'gfinance_backup'@'localhost';
```

**Recuperar o sistema a partir de um backup:**
1. `restaurar-mysql.sh /var/backups/gfinance/sgf-AAAAMMDD-HHMMSS.sql.gz sgf_recuperado`
2. Confira os dados em `sgf_recuperado`.
3. Pare o serviço, aponte `SPRING_DATASOURCE_URL` para `sgf_recuperado` e inicie de novo.

## Segurança

- Senhas com BCrypt (força 12). Mesma mensagem para usuário inexistente e senha errada. Bloqueio de 15 min após 5 erros.
- Toda rota `/api` exige login, exceto `/api/auth/login`. CSRF ligado. O id da sessão muda no login.
- Só consultas parametrizadas. Erros nunca devolvem stack trace, SQL ou detalhes internos.
- Logs não gravam senha, cookie, token, corpo de requisição nem dados de clientes. Erros inesperados registram só o tipo da exceção e o stack trace, sem a mensagem.
- O `.gitignore` bloqueia `.env`, chaves, logs, backups (`*.sql`, exceto migrações) e a pasta `static/`.
