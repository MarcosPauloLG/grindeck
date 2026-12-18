# Etapa 2 no PC: controle ao vivo com um celular simulado (pagina falsa local).
$root = Split-Path $PSScriptRoot
$Out = Join-Path $env:TEMP 'grindeck-continuar'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'; $shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $shots | Out-Null
$ps = foreach ($g in 'pokeafk','pokeidle','pokemoon') { '{"id":"t-' + $g + '","name":"Teste ' + $g + '","gameId":"' + $g + '","url":"http://127.0.0.1:47993/","partition":"persist:painel-t' + $g + '","muted":true,"zoom":1,"cpu":"normal"}' }
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"panels":[' + ($ps -join ',') + '],"trayHintShown":true,"window":{"x":100,"y":60,"width":1300,"height":900}}')
$env:MULTIIDLE_DATA = $data; $env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'pokeafk-continuar-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$root`" `"--host-resolver-rules=MAP pokeafk.io 127.0.0.1`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
$p.WaitForExit(120000) | Out-Null
if (-not $p.HasExited) { $p.Kill(); 'FAIL  nao terminou' }
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
