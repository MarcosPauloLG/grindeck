# Conta fora da tela devolve a memoria parada e o jogo segue rodando (pagina local, dados descartaveis).
$Out = Join-Path $env:TEMP 'multiidle-ramauto'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
New-Item -ItemType Directory -Force $data | Out-Null
$u = 'http://127.0.0.1:47933/'
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"games":[{"id":"g2","name":"Outro","url":"' + $u + 'b","color":"#888888"},{"id":"g1","name":"Jogo","url":"' + $u + '","color":"#14b8a6"}],"panels":[{"id":"b1","name":"Conta 9","gameId":"g2","url":"' + $u + 'b","partition":"persist:painel-b1","muted":true,"zoom":1,"cpu":"normal"},{"id":"a1","name":"Conta 1","gameId":"g1","url":"' + $u + '","partition":"persist:painel-a1","muted":true,"zoom":1,"cpu":"normal"}],"layout":{"cols":1,"rows":1},"selectedGame":"all","settings":{"novidadesVistas":"9.9.9","guiaVisto":true},"trayHintShown":true,"window":{"x":100,"y":60,"width":1100,"height":750}}')
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'ramauto-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
if (-not $p.WaitForExit(75000)) { $p.Kill() }
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
Get-Content (Join-Path $Out 'err.txt') -Encoding UTF8 | Select-String 'Uncaught|TypeError|ReferenceError' | Select-Object -First 5
