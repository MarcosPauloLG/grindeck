# Cliques na barra lateral e nos botoes do painel com as contas mudando de titulo, e imagem de jogo bloqueada pelo site.
$Out = Join-Path $env:TEMP 'multiidle-cliques'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
$shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $shots | Out-Null
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"games":[{"id":"ja","name":"Jogo A","url":"http://127.0.0.1:47818/","color":"#22c55e"},{"id":"jb","name":"Jogo B","url":"http://127.0.0.1:47818/","color":"#3b82f6","icon":"https://icone.teste/grande.png"}],"gamesSeeded":["pokeafk","pokeidle","pokemoon","tibidle","grandline","huntera","valoridle","pokehunt","farmricochet"],"panels":[{"id":"a1","name":"Conta 1","gameId":"ja","url":"http://127.0.0.1:47818/","partition":"persist:painel-a1","muted":true,"zoom":1,"cpu":"normal"},{"id":"a2","name":"Conta 2","gameId":"ja","url":"http://127.0.0.1:47818/","partition":"persist:painel-a2","muted":true,"zoom":1,"cpu":"normal"},{"id":"a3","name":"Conta 3","gameId":"ja","url":"http://127.0.0.1:47818/","partition":"persist:painel-a3","muted":true,"zoom":1,"cpu":"normal"},{"id":"a4","name":"Conta 4","gameId":"ja","url":"http://127.0.0.1:47818/","partition":"persist:painel-a4","muted":true,"zoom":1,"cpu":"normal"},{"id":"b1","name":"Conta 1","gameId":"jb","url":"http://127.0.0.1:47818/","partition":"persist:painel-b1","muted":true,"zoom":1,"cpu":"normal"},{"id":"b2","name":"Conta 2","gameId":"jb","url":"http://127.0.0.1:47818/","partition":"persist:painel-b2","muted":true,"zoom":1,"cpu":"normal"},{"id":"b3","name":"Conta 3","gameId":"jb","url":"http://127.0.0.1:47818/","partition":"persist:painel-b3","muted":true,"zoom":1,"cpu":"normal"},{"id":"b4","name":"Conta 4","gameId":"jb","url":"http://127.0.0.1:47818/","partition":"persist:painel-b4","muted":true,"zoom":1,"cpu":"normal"}],"layout":{"cols":4,"rows":2},"selectedGame":"all","settings":{"novidadesVistas":"9.9.9"},"trayHintShown":true,"window":{"x":100,"y":60,"width":1500,"height":950}}')
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'cliques-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "--disable-features=CalculateNativeWinOcclusion `"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
if (-not $p.WaitForExit(110000)) { $p.Kill() }
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
Get-Content (Join-Path $Out 'err.txt') -Encoding UTF8 | Select-String 'Uncaught|TypeError|ReferenceError' | Select-Object -First 5
