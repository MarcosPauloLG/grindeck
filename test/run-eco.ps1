$Out = Join-Path $env:TEMP 'multiidle-eco'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
$shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $shots | Out-Null
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"panels":[{"id":"a1","name":"Conta 1","gameId":"pokeafk","url":"https://example.com/","partition":"persist:painel-a1","muted":true,"zoom":1,"cpu":"normal"},{"id":"a2","name":"Conta 2","gameId":"pokeafk","url":"https://example.com/","partition":"persist:painel-a2","muted":true,"zoom":1,"cpu":"normal"},{"id":"a3","name":"Conta 3","gameId":"pokeafk","url":"https://example.com/","partition":"persist:painel-a3","muted":true,"zoom":1,"cpu":"normal"}],"layout":{"cols":2,"rows":1},"selectedGame":"all","trayHintShown":true,"window":{"x":100,"y":100,"width":1300,"height":900}}')
# Conta antiga removida (login na pasta) e uma pasta sem login.
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'eco-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "--disable-features=CalculateNativeWinOcclusion `"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
$p.WaitForExit(90000) | Out-Null
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
