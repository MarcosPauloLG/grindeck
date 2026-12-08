$Out = Join-Path $env:TEMP 'multiidle-salvas'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
$shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $shots | Out-Null
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"panels":[{"id":"a1","name":"Conta 1","gameId":"pokeafk","url":"https://example.com/","partition":"persist:painel-a1","muted":true,"zoom":1,"cpu":"normal"},{"id":"a2","name":"Conta 2","gameId":"pokeafk","url":"https://example.com/","partition":"persist:painel-a2","muted":true,"zoom":1,"cpu":"normal","lives":{"on":true,"twitch":1,"kick":2,"rewardKick":"pokeAFK +10% XP · 1h"}}],"layout":{"cols":2,"rows":1},"selectedGame":"all","trayHintShown":true,"window":{"x":-3000,"y":0,"width":1300,"height":900}}')
# Conta antiga removida (login na pasta) e uma pasta sem login.
foreach ($n in 'painel-antiga1','painel-semlogin') { New-Item -ItemType Directory -Force (Join-Path $data "Partitions\$n\Local Storage\leveldb"), (Join-Path $data "Partitions\$n\Network") | Out-Null; [IO.File]::WriteAllText((Join-Path $data "Partitions\$n\Local Storage\leveldb\000003.log"), '_https://pokeafk.io' + [char]0 + 'x') }
[IO.File]::WriteAllText((Join-Path $data 'Partitions\painel-antiga1\Network\Cookies'), 'x')
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'salvas-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
$p.WaitForExit(90000) | Out-Null
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
