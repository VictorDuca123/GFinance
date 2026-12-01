param(
    [Parameter(Mandatory = $true)][string]$Arquivo,
    [Parameter(Mandatory = $true)][string]$ChavePrivada,
    [string]$BancoNovo = 'sgf_restaurado',
    [string]$Age = 'age'
)

$ErrorActionPreference = 'Stop'

if ($BancoNovo -notmatch '^[a-z0-9_]{1,63}$') {
    throw 'Nome de banco inválido: use só letras minúsculas, números e _.'
}
foreach ($caminho in $Arquivo, $ChavePrivada) {
    if (-not (Test-Path -LiteralPath $caminho -PathType Leaf)) {
        throw "Arquivo não encontrado: $caminho"
    }
}
foreach ($variavel in 'DB_USER', 'DB_PASSWORD') {
    if (-not [Environment]::GetEnvironmentVariable($variavel)) {
        throw "A variável de ambiente $variavel não está definida neste terminal."
    }
}
if (-not (Get-Command $Age -ErrorAction SilentlyContinue)) {
    throw "Programa age não encontrado. Instale com: winget install FiloSottile.age"
}

$pastaDoPostgres = Get-ChildItem 'C:\Program Files\PostgreSQL' -Directory -ErrorAction SilentlyContinue |
    Sort-Object { [int]$_.Name } -Descending | Select-Object -First 1
if (-not $pastaDoPostgres) {
    throw 'PostgreSQL não encontrado em C:\Program Files\PostgreSQL.'
}
$psql = Join-Path $pastaDoPostgres.FullName 'bin\psql.exe'
$pgRestore = Join-Path $pastaDoPostgres.FullName 'bin\pg_restore.exe'

$backupAberto = Join-Path ([IO.Path]::GetTempPath()) ("gfinance-" + [guid]::NewGuid().ToString('N') + '.dump')

try {
    & $Age --decrypt --identity $ChavePrivada --output $backupAberto $Arquivo
    if ($LASTEXITCODE -ne 0) { throw 'Não foi possível descriptografar: confira a chave privada.' }

    $senhaDoSuperusuario = Read-Host 'Senha do usuário postgres (para criar o banco novo)' -AsSecureString
    $env:PGPASSWORD = [Net.NetworkCredential]::new('', $senhaDoSuperusuario).Password
    Remove-Variable senhaDoSuperusuario
    $env:BANCO_NOVO = $BancoNovo

    $criacao = @'
\set ON_ERROR_STOP on
\getenv banco BANCO_NOVO
\getenv dono DB_USER
SELECT 1 / (CASE WHEN EXISTS (SELECT 1 FROM pg_database WHERE datname = :'banco') THEN 0 ELSE 1 END) AS banco_ainda_nao_existe;
SELECT format('CREATE DATABASE %I OWNER %I ENCODING %L TEMPLATE template0', :'banco', :'dono', 'UTF8') \gexec
'@
    $criacao | & $psql -X -q -h localhost -p 5432 -U postgres -d postgres
    if ($LASTEXITCODE -ne 0) { throw "O banco $BancoNovo já existe ou não pôde ser criado. A restauração nunca grava por cima de um banco." }

    $env:PGPASSWORD = $env:DB_PASSWORD
    & $pgRestore --no-owner --no-privileges --exit-on-error -h localhost -p 5432 -U $env:DB_USER -d $BancoNovo $backupAberto
    if ($LASTEXITCODE -ne 0) { throw 'O pg_restore terminou com erro.' }

    $contagem = @'
SELECT relname AS tabela, n_live_tup AS linhas_aproximadas FROM pg_stat_user_tables ORDER BY relname;
'@
    & $psql -X -q -h localhost -p 5432 -U $env:DB_USER -d $BancoNovo -c 'ANALYZE' | Out-Null
    $contagem | & $psql -X -h localhost -p 5432 -U $env:DB_USER -d $BancoNovo
    "Restaurado no banco novo: $BancoNovo"
}
finally {
    Remove-Item -LiteralPath $backupAberto -Force -ErrorAction SilentlyContinue
    Remove-Item Env:PGPASSWORD, Env:BANCO_NOVO -ErrorAction SilentlyContinue
}
