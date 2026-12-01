$ErrorActionPreference = 'Stop'

$pastaDoPostgres = Get-ChildItem 'C:\Program Files\PostgreSQL' -Directory -ErrorAction SilentlyContinue |
    Sort-Object { [int]$_.Name } -Descending | Select-Object -First 1
if (-not $pastaDoPostgres) {
    throw 'PostgreSQL não encontrado em C:\Program Files\PostgreSQL. Instale antes de rodar este script.'
}
$psql = Join-Path $pastaDoPostgres.FullName 'bin\psql.exe'

foreach ($variavel in 'DB_USER', 'DB_PASSWORD') {
    if (-not [Environment]::GetEnvironmentVariable($variavel)) {
        throw "A variável de ambiente $variavel não está definida neste terminal."
    }
}
if ($env:DB_PASSWORD.Length -lt 10) {
    throw 'DB_PASSWORD precisa ter pelo menos 10 caracteres.'
}

$senhaDoSuperusuario = Read-Host 'Senha do usuário postgres (a que você criou na instalação)' -AsSecureString
$env:PGPASSWORD = [Net.NetworkCredential]::new('', $senhaDoSuperusuario).Password
Remove-Variable senhaDoSuperusuario

$comandos = @'
\set ON_ERROR_STOP on
\getenv usuario DB_USER
\getenv senha DB_PASSWORD
SELECT format('CREATE ROLE %I LOGIN', :'usuario') WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'usuario') \gexec
SELECT format('ALTER ROLE %I WITH LOGIN NOSUPERUSER NOCREATEROLE PASSWORD %L', :'usuario', :'senha') \gexec
SELECT format('CREATE DATABASE %I OWNER %I ENCODING %L TEMPLATE template0', banco, :'usuario', 'UTF8')
FROM (VALUES ('sgf'), ('sgf_test')) AS bancos(banco)
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = bancos.banco) \gexec
SELECT datname AS banco, pg_get_userbyid(datdba) = :'usuario' AS dono_correto
FROM pg_database WHERE datname IN ('sgf', 'sgf_test') ORDER BY datname;
'@

try {
    $comandos | & $psql -X -q -h localhost -p 5432 -U postgres -d postgres
    if ($LASTEXITCODE -ne 0) { throw 'O psql terminou com erro.' }
    'Pronto: bancos sgf e sgf_test criados para o usuário do DB_USER.'
}
finally {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}
