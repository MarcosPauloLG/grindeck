# Roda test/hunt-check.js com uma pasta de dados temporária (sem login).
$Out = Join-Path $env:TEMP 'multiidle-hunt'
$data = Join-Path $env:TEMP 'mi-hunt'  # cópia temporária das partições das contas
$shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $shots | Out-Null
$cfg = '{"panels":[{"id":"m1","name":"Conta 1","gameId":"pokemoon","url":"https://example.com/","color":"#8b5cf6","partition":"persist:painel-mxds2ikialtmag","muted":true,"zoom":1,"cpu":"frozen"},{"id":"a1","name":"Conta 1","gameId":"pokeafk","url":"https://example.com/","color":"#10b981","partition":"persist:painel-mxdi9r0j897pt8","muted":true,"zoom":1,"cpu":"frozen"}],"layout":{"cols":2,"rows":1},"trayHintShown":true,"window":{"x":-3000,"y":0,"width":1300,"height":900}}'
[IO.File]::WriteAllText((Join-Path $data 'config.json'), $cfg)
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_DEBUG = '1'
$env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'hunt-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
$p.WaitForExit(150000) | Out-Null
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|rota:|afk:|abrir|^\s+at ' }
