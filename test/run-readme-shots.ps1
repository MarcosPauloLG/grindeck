# Gera os prints do README em docs/img (contas de teste, pasta de dados temporÃ¡ria).
$Out = Join-Path $env:TEMP 'multiidle-readme'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
New-Item -ItemType Directory -Force $data | Out-Null
$root = Split-Path $PSScriptRoot
$shots = Join-Path $root 'docs\img'
New-Item -ItemType Directory -Force $shots | Out-Null
$p = '{"id":"ID","name":"NOME","gameId":"JOGO","url":"URL","partition":"persist:painel-ID","muted":true,"zoom":0.8,"cpu":"normal"}'
$contas = @(
  @('r1', 'Conta 1', 'pokeidle', 'https://pokeidle.io/app'),
  @('r2', 'Conta 1', 'pokeafk', 'https://pokeafk.io/'),
  @('r3', 'Conta 1', 'pokemoon', 'https://idlepokemoon.com.br/login?aba=jogar'),
  @('r4', 'Conta 1', 'grandline', 'https://grandline.idleverse.online/play/')
) | ForEach-Object { $p.Replace('ID', $_[0]).Replace('NOME', $_[1]).Replace('JOGO', $_[2]).Replace('URL', $_[3]) }
$cfg = '{"panels":[' + ($contas -join ',') + '],"layout":{"auto":true,"cols":2,"rows":2},"selectedGame":"all","trayHintShown":true,"settings":{"tema":"grindeck","temaGrindeck":true},"window":{"x":-3000,"y":0,"width":1440,"height":860}}'
[IO.File]::WriteAllText((Join-Path $data 'config.json'), $cfg)
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'readme-shots.js'
$log = Join-Path $Out 'log.txt'
$proc = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
$proc.WaitForExit(120000) | Out-Null
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO' }
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue

