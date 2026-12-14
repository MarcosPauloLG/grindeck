# Abre todas as telas do app. -App permite testar outra copia do codigo.
param([string]$App)
$root = Split-Path $PSScriptRoot
if (-not $App) { $App = $root }
$Out = Join-Path $env:TEMP 'grindeck-telas'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'; $shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $shots | Out-Null
$ps = foreach ($g in 'pokeafk','pokeidle','pokemoon') { '{"id":"t-' + $g + '","name":"Teste ' + $g + '","gameId":"' + $g + '","url":"https://nao-existe.invalid/","partition":"persist:painel-t' + $g + '","muted":true,"zoom":1,"cpu":"normal"}' }
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"panels":[' + ($ps -join ',') + '],"trayHintShown":true,"window":{"x":100,"y":60,"width":1300,"height":900}}')
$env:MULTIIDLE_DATA = $data; $env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'telas-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$App`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
$p.WaitForExit(120000) | Out-Null
if (-not $p.HasExited) { $p.Kill(); 'FAIL  nao terminou' }
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
