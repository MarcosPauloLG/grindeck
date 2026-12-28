# Abas das contas acima dos paineis, barra so com icones e tema Preto (paginas locais, dados descartaveis).
$Out = Join-Path $env:TEMP 'multiidle-abas'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
New-Item -ItemType Directory -Force $data | Out-Null
$u = 'http://127.0.0.1:47935/'
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"games":[{"id":"g1","name":"Jogo Um","url":"' + $u + '","color":"#14b8a6"},{"id":"g2","name":"Jogo Dois","url":"' + $u + 'b","color":"#888888"}],"panels":[{"id":"a1","name":"Conta 1","gameId":"g1","url":"' + $u + '","partition":"persist:painel-a1","muted":true,"zoom":1,"cpu":"normal"},{"id":"a2","name":"Conta 2","gameId":"g1","url":"' + $u + '","partition":"persist:painel-a2","muted":true,"zoom":1,"cpu":"normal"},{"id":"a3","name":"Conta 3","gameId":"g1","url":"' + $u + '","partition":"persist:painel-a3","muted":true,"zoom":1,"cpu":"normal"},{"id":"b1","name":"Conta 1","gameId":"g2","url":"' + $u + 'b","partition":"persist:painel-b1","muted":true,"zoom":1,"cpu":"normal"}],"selectedGame":"g1","sidebarCollapsed":false,"settings":{"tema":"aco","temaGrindeck":true,"novidadesVistas":"9.9.9","guiaVisto":true},"trayHintShown":true,"window":{"x":100,"y":60,"width":1100,"height":750}}')
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'abas-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
if (-not $p.WaitForExit(60000)) { $p.Kill() }
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
Get-Content (Join-Path $Out 'err.txt') -Encoding UTF8 | Select-String 'Uncaught|TypeError|ReferenceError' | Select-Object -First 5
