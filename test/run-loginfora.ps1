# Entrar com o Google pelo navegador da pessoa: abre o Brave, o Chrome e o Edge com perfis descartaveis.
$Out = Join-Path $env:TEMP 'multiidle-loginfora'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
$shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $shots | Out-Null
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"games":[{"id":"valoridle","name":"Valor Idle","url":"http://127.0.0.1:47817/","color":"#eab308"},{"id":"outro","name":"Outro jogo","url":"http://127.0.0.1:47817/","color":"#3b82f6"}],"gamesSeeded":["pokeafk","pokeidle","pokemoon","tibidle","grandline","huntera","valoridle","pokehunt","farmricochet"],"panels":[{"id":"n1","name":"Conta 1","gameId":"valoridle","url":"http://127.0.0.1:47817/","partition":"persist:painel-n1","muted":true,"zoom":1,"cpu":"normal"},{"id":"n2","name":"Conta 2","gameId":"valoridle","url":"http://127.0.0.1:47817/","partition":"persist:painel-n2","muted":true,"zoom":1,"cpu":"normal"},{"id":"n3","name":"Conta 3","gameId":"valoridle","url":"http://127.0.0.1:47817/","partition":"persist:painel-n3","muted":true,"zoom":1,"cpu":"normal"},{"id":"n4","name":"Conta 4","gameId":"valoridle","url":"http://127.0.0.1:47817/","partition":"persist:painel-n4","muted":true,"zoom":1,"cpu":"normal"},{"id":"n5","name":"Conta 5","gameId":"outro","url":"http://127.0.0.1:47817/","partition":"persist:painel-n5","muted":true,"zoom":1,"cpu":"normal"}],"layout":{"cols":3,"rows":2},"selectedGame":"all","settings":{"novidadesVistas":"9.9.9"},"trayHintShown":true,"window":{"x":100,"y":60,"width":1500,"height":950}}')
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'loginfora-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "--disable-features=CalculateNativeWinOcclusion `"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
if (-not $p.WaitForExit(110000)) { $p.Kill() }
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
Get-Content (Join-Path $Out 'err.txt') -Encoding UTF8 | Select-String 'Uncaught|TypeError|ReferenceError' | Select-Object -First 5
