param(
    [Parameter(Mandatory = $true)][string]$Servidor,
    [Parameter(Mandatory = $true)][int]$Porta,
    [Parameter(Mandatory = $true)][string]$Certificado,
    [string]$Administrador = 'avnadmin'
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $Certificado -PathType Leaf)) {
    throw "Certificado não encontrado: $Certificado"
}
$Certificado = (Resolve-Path -LiteralPath $Certificado).Path.Replace('\', '/')
$pastaDoPostgres = Get-ChildItem 'C:\Program Files\PostgreSQL' -Directory -ErrorAction SilentlyContinue |
    Sort-Object { [int]$_.Name } -Descending | Select-Object -First 1
if (-not $pastaDoPostgres) {
    throw 'PostgreSQL não encontrado em C:\Program Files\PostgreSQL.'
}
$psql = Join-Path $pastaDoPostgres.FullName 'bin\psql.exe'

function Read-SenhaForte([string]$pergunta) {
    $segura = Read-Host $pergunta -AsSecureString
    $texto = [Net.NetworkCredential]::new('', $segura).Password
    if ($texto.Length -lt 20) {
        throw 'Use uma senha com pelo menos 20 caracteres (gere no gerenciador de senhas).'
    }
    return $texto
}

$variaveisTemporarias = 'PGPASSWORD', 'GF_SENHA_MIGRACAO', 'GF_SENHA_APP', 'GF_SENHA_BACKUP'

try {
    $senhaDoAdministrador = Read-Host "Senha do $Administrador (aparece no console do Aiven)" -AsSecureString
    $env:PGPASSWORD = [Net.NetworkCredential]::new('', $senhaDoAdministrador).Password
    Remove-Variable senhaDoAdministrador
    $env:GF_SENHA_MIGRACAO = Read-SenhaForte 'Nova senha do gfinance_migracao'
    $env:GF_SENHA_APP = Read-SenhaForte 'Nova senha do gfinance_app'
    $env:GF_SENHA_BACKUP = Read-SenhaForte 'Nova senha do gfinance_backup'
    if (@($env:GF_SENHA_MIGRACAO, $env:GF_SENHA_APP, $env:GF_SENHA_BACKUP | Select-Object -Unique).Count -ne 3) {
        throw 'As três senhas precisam ser diferentes entre si.'
    }

    $conexao = "host=$Servidor port=$Porta dbname=defaultdb user=$Administrador sslmode=verify-ca sslrootcert=$Certificado"

    $comandos = @'
\set ON_ERROR_STOP on
\getenv senha_migracao GF_SENHA_MIGRACAO
\getenv senha_app GF_SENHA_APP
\getenv senha_backup GF_SENHA_BACKUP
SELECT format('CREATE ROLE %I LOGIN', papel)
FROM (VALUES ('gfinance_migracao'), ('gfinance_app'), ('gfinance_backup')) AS papeis(papel)
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = papeis.papel) \gexec
SELECT format('ALTER ROLE gfinance_migracao WITH LOGIN CONNECTION LIMIT 3 PASSWORD %L', :'senha_migracao') \gexec
SELECT format('ALTER ROLE gfinance_app WITH LOGIN CONNECTION LIMIT 10 PASSWORD %L', :'senha_app') \gexec
SELECT format('ALTER ROLE gfinance_backup WITH LOGIN CONNECTION LIMIT 2 PASSWORD %L', :'senha_backup') \gexec
GRANT gfinance_migracao TO CURRENT_USER;
SELECT 'CREATE DATABASE gfinance OWNER gfinance_migracao ENCODING ''UTF8'' TEMPLATE template0'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'gfinance') \gexec
REVOKE ALL ON DATABASE gfinance FROM PUBLIC;
GRANT CONNECT ON DATABASE gfinance TO gfinance_migracao, gfinance_app, gfinance_backup;
\connect gfinance
SET ROLE gfinance_migracao;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO gfinance_app, gfinance_backup;
ALTER DEFAULT PRIVILEGES FOR ROLE gfinance_migracao IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO gfinance_app;
ALTER DEFAULT PRIVILEGES FOR ROLE gfinance_migracao IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO gfinance_app;
ALTER DEFAULT PRIVILEGES FOR ROLE gfinance_migracao IN SCHEMA public GRANT SELECT ON TABLES TO gfinance_backup;
ALTER DEFAULT PRIVILEGES FOR ROLE gfinance_migracao IN SCHEMA public GRANT SELECT ON SEQUENCES TO gfinance_backup;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO gfinance_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO gfinance_app;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO gfinance_backup;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO gfinance_backup;
RESET ROLE;
\echo
\echo Usuarios criados (nenhum pode ser administrador):
SELECT rolname AS usuario, rolsuper AS administrador, rolcreatedb AS cria_bancos, rolcreaterole AS cria_usuarios, rolconnlimit AS conexoes_maximas
FROM pg_roles WHERE rolname LIKE 'gfinance\_%' ORDER BY rolname;
\echo Dono do banco gfinance:
SELECT pg_get_userbyid(datdba) AS dono FROM pg_database WHERE datname = 'gfinance';
\echo Conexao atual:
SELECT ssl AS usando_ssl, version AS versao_tls FROM pg_stat_ssl WHERE pid = pg_backend_pid();
'@

    $comandos | & $psql -X -q -d $conexao
    if ($LASTEXITCODE -ne 0) { throw 'O psql terminou com erro. Nada foi exibido sobre as senhas.' }
    'Pronto: banco gfinance e usuários criados no Aiven.'
}
finally {
    foreach ($variavel in $variaveisTemporarias) {
        Remove-Item "Env:$variavel" -ErrorAction SilentlyContinue
    }
}
