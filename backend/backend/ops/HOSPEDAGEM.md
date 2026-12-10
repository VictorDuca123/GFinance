# Hospedagem gratuita do GFinance

Render (backend + site) + Aiven (PostgreSQL) + UptimeRobot (monitor) + GitHub Actions (testes e backup).
Tudo no plano gratuito, sem cartão. Os nomes dos botões podem mudar um pouco nos painéis.

Onde aparecer `PREENCHA_...`, use o valor do seu painel. **Nenhum desses valores vai para o Git.**

## 1. Aiven: banco PostgreSQL

1. Crie a conta em <https://console.aiven.io/signup> (pode entrar com o GitHub). Não informe cartão.
2. **Create service** → **PostgreSQL** → plano **Free**.
   - Versão: **18** (a mesma dos testes e do backup no GitHub Actions).
   - Região: a mais próxima do Brasil entre as oferecidas no plano grátis.
   - Nome: `gfinance-db` → **Create service**. Espere ficar **Running**.
3. Na página do serviço, em **Connection information**, anote **Host** e **Port**.
   Baixe o **CA certificate** e salve como `C:\Users\WIN\gfinance-backup\aiven-ca.pem`.
4. Gere no gerenciador de senhas **3 senhas diferentes, com 24+ caracteres**: uma para `gfinance_migracao`, uma para `gfinance_app`, uma para `gfinance_backup`.
5. No PowerShell, rode:
   ```powershell
   cd C:\Users\WIN\DEV\GFinance-main\backend\backend
   powershell -ExecutionPolicy Bypass -File .\ops\aiven\preparar-banco-aiven.ps1 -Servidor PREENCHA_HOST -Porta PREENCHA_PORTA -Certificado C:\Users\WIN\gfinance-backup\aiven-ca.pem
   ```
   Ele pede a senha do `avnadmin` (no painel do Aiven, ícone de olho) e as 3 senhas novas. Cria o banco `gfinance`, os 3 usuários com permissões mínimas e mostra a conferência (ninguém administrador, dono correto, conexão com SSL).

O Aiven só aceita conexões com SSL. O script usa `verify-ca` (certificado conferido contra a autoridade exclusiva do seu projeto no Aiven) porque o `psql` 17 de Windows não lê o IPv6 que o Aiven coloca no certificado. O Render e o backup usam `verify-full`. As tabelas são criadas pelo próprio backend (Flyway) na primeira subida no Render.

## 2. Render: backend e site

1. Crie a conta em <https://dashboard.render.com/register> **com o GitHub**. Não informe cartão.
2. **New** → **Web Service** → conecte o repositório `GFinance`.
3. Preencha:

   | Campo | Valor |
   |---|---|
   | Name | `gfinance` (vira `https://gfinance.onrender.com`, ou com sufixo se já existir) |
   | Branch | `rafaella` |
   | Language / Runtime | **Docker** |
   | Root Directory | deixe vazio |
   | Dockerfile Path | `backend/backend/Dockerfile` |
   | Docker Build Context Directory | `.` |
   | Region | a mais próxima da região do Aiven |
   | Instance Type | **Free** |

4. **Environment Variables** (botão *Add Environment Variable*, uma por linha):

   | Nome | Valor |
   |---|---|
   | `SPRING_PROFILES_ACTIVE` | `prod` |
   | `SPRING_DATASOURCE_URL` | `jdbc:postgresql://PREENCHA_HOST:PREENCHA_PORTA/gfinance?sslmode=verify-full&sslfactory=org.postgresql.ssl.SingleCertValidatingFactory&sslfactoryarg=env:DB_CA_CERT` |
   | `DB_CA_CERT` | o conteúdo inteiro do `aiven-ca.pem` (de `-----BEGIN CERTIFICATE-----` até `-----END CERTIFICATE-----`) |
   | `DB_USER` | `gfinance_app` |
   | `DB_PASSWORD` | a senha do `gfinance_app` |
   | `DB_MIGRATION_USER` | `gfinance_migracao` |
   | `DB_MIGRATION_PASSWORD` | a senha do `gfinance_migracao` |
   | `ADMIN_USERNAME` | o usuário de login do sistema |
   | `ADMIN_PASSWORD` | a senha de login do sistema (10+ caracteres) |
   | `DELETE_PASSWORD` | a senha pedida para **excluir** clientes e fornecedores (crie uma; diferente da do login). Sem ela, a exclusão fica desligada |

5. **Advanced**:
   - **Health Check Path**: `/health`
   - **Auto-Deploy**: *After CI Checks Pass* (só publica se os testes do GitHub passarem)
6. **Create Web Service**. O primeiro build leva de 5 a 15 minutos (gera o site e o backend).

A conexão com o banco usa SSL `verify-full`: o certificado do Aiven é conferido e o nome do servidor também.

## 3. GitHub: segredos do backup

No repositório: **Settings** → **Secrets and variables** → **Actions**.

**Secrets** (aba *Secrets* → *New repository secret*):

| Nome | Valor |
|---|---|
| `BACKUP_DB_HOST` | host do Aiven |
| `BACKUP_DB_PORT` | porta do Aiven |
| `BACKUP_DB_NAME` | `gfinance` |
| `BACKUP_DB_USER` | `gfinance_backup` |
| `BACKUP_DB_PASSWORD` | a senha do `gfinance_backup` |
| `BACKUP_DB_CA_CERT` | o conteúdo inteiro do `aiven-ca.pem` |

**Variables** (aba *Variables* → *New repository variable*):

| Nome | Valor |
|---|---|
| `BACKUP_AGE_RECIPIENT` | o conteúdo de `C:\Users\WIN\gfinance-backup\chave-publica-backup.txt` |

A chave **privada** (`C:\Users\WIN\gfinance-backup\chave-privada-backup.txt`) **nunca** vai para o GitHub. Guarde uma cópia no gerenciador de senhas: sem ela, nenhum backup pode ser aberto.

O backup agendado só roda na branch `main`. Enquanto o código estiver só na `rafaella`, ele roda quando o workflow é alterado.

## 4. UptimeRobot: manter acordado e avisar se cair

1. Crie a conta em <https://uptimerobot.com>. Antes, confira nos termos (*Terms*) se o plano grátis permite o seu uso. Se não permitir, use o <https://cron-job.org> com a mesma URL a cada 5 minutos.
2. **Add New Monitor**:
   - Type: **HTTP(s)**
   - Friendly Name: `GFinance`
   - URL: `https://PREENCHA_NOME.onrender.com/health`
   - Monitoring Interval: **5 minutes**
   - Alert Contacts: o seu e-mail
3. **Create Monitor**.

O Render grátis dorme após 15 minutos sem acesso. Com o monitor a cada 5 minutos ele fica acordado, e as 750 horas grátis por mês cobrem um serviço ligado o mês inteiro. A rota `/health` também consulta o banco, o que mantém o Aiven ativo.

## 5. Restaurar um backup

1. No GitHub: **Actions** → **Backup do banco** → a execução desejada → **Artifacts** → baixe o `.age` (vem dentro de um `.zip`).
2. No PowerShell:
   ```powershell
   cd C:\Users\WIN\DEV\GFinance-main\backend\backend
   powershell -ExecutionPolicy Bypass -File .\ops\backup\restaurar-backup.ps1 -Arquivo C:\caminho\gfinance-AAAAMMDD-HHMMSS.dump.age -ChavePrivada C:\Users\WIN\gfinance-backup\chave-privada-backup.txt -Age C:\Users\WIN\gfinance-backup\age.exe -BancoNovo sgf_restaurado
   ```
   Precisa do PostgreSQL **18** no PC (o `pg_restore` 17 não abre backups do 18). Restaura num banco **novo** do PostgreSQL do PC. Para voltar o sistema a partir dele, restaure no Aiven num banco novo com o usuário `gfinance_migracao`, rode de novo o `preparar-banco-aiven.ps1` (ele reaplica as permissões) e troque o nome do banco na `SPRING_DATASOURCE_URL` do Render.

## 6. Esqueci a senha do sistema

1. No Render: **Environment** → confira `ADMIN_USERNAME` (o login diferencia maiúsculas) e troque `ADMIN_PASSWORD` por uma senha nova (10+ caracteres).
2. Adicione `ADMIN_RESET` = `true` → **Save, rebuild and deploy**.
3. Quando ficar **Live**, entre com a senha nova. O bloqueio por tentativas também é zerado.
4. **Apague a variável `ADMIN_RESET`** e salve. Enquanto ela existir, cada reinício volta a senha para a do Render.

Espaços e quebras de linha nas pontas de `ADMIN_USERNAME` e `ADMIN_PASSWORD` são ignorados.

## 7. Checklist final

- [ ] `https://PREENCHA_NOME.onrender.com/` abre o site, e `/clientes` também (rota interna do app)
- [ ] `http://` redireciona para `https://` (o Render faz isso)
- [ ] `/api/clients` sem login → 401 em JSON
- [ ] 5 senhas erradas → 423 (bloqueio de 1 minuto)
- [ ] o banco recusa conexão sem SSL, e as senhas têm 24+ caracteres
- [ ] backup rodou no GitHub Actions e a conferência da restauração passou
- [ ] restauração testada no PC com o `restaurar-backup.ps1`
- [ ] UptimeRobot mostrando o monitor **Up**
- [ ] nenhuma senha no Git (os testes, o `.gitignore` e a revisão dos commits garantem)
- [ ] o app da Pessoa B com `MODULOS_REAIS` todos `true` na branch publicada (senão o site mostra dados fictícios)
