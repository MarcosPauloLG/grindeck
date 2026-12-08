$Out = Join-Path $env:TEMP 'multiidle-kickapi'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
$shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $shots | Out-Null
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"panels":[{"id":"m1","name":"Moon A","gameId":"pokemoon","url":"https://example.com/","partition":"persist:painel-l1","muted":true,"zoom":1,"cpu":"normal"},{"id":"m2","name":"Moon B","gameId":"pokemoon","url":"https://example.com/","partition":"persist:painel-l2","muted":true,"zoom":1,"cpu":"normal"},{"id":"a1","name":"AFK","gameId":"pokeafk","url":"https://example.com/","partition":"persist:painel-l3","muted":true,"zoom":1,"cpu":"normal"}],"layout":{"cols":2,"rows":2},"selectedGame":"all","trayHintShown":true,"window":{"x":-3000,"y":0,"width":1300,"height":900}}')
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'kickapi-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
$p.WaitForExit(90000) | Out-Null
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
