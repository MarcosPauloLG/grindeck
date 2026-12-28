# Link de fora clicado no jogo: abre no navegador padrao, no perfil da conta (paginas locais, perfil descartavel).
$Out = Join-Path $env:TEMP 'multiidle-linkfora'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
New-Item -ItemType Directory -Force $data | Out-Null
$u = 'http://127.0.0.1:47823/'
$panels = (1..2 | ForEach-Object { '{"id":"k' + $_ + '","name":"Conta ' + $_ + '","gameId":"j1","url":"' + $u + '","partition":"persist:painel-k' + $_ + '","muted":true,"zoom":1,"cpu":"normal"}' }) -join ','
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"games":[{"id":"j1","name":"Jogo","url":"' + $u + '","color":"#eab308"}],"gamesSeeded":["pokeafk","pokeidle","pokemoon","tibidle","grandline","huntera","valoridle","pokehunt","farmricochet"],"panels":[' + $panels + '],"layout":{"cols":2,"rows":1},"selectedGame":"all","settings":{"novidadesVistas":"9.9.9"},"trayHintShown":true,"window":{"x":100,"y":60,"width":1300,"height":800}}')
[IO.File]::WriteAllText((Join-Path $data 'navegacao.json'), '{"permitidos":{"j1":["conta.localhost"]}}')
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'linkfora-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "--disable-features=CalculateNativeWinOcclusion `"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
if (-not $p.WaitForExit(80000)) { $p.Kill() }
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
Get-Content (Join-Path $Out 'err.txt') -Encoding UTF8 | Select-String 'Uncaught|TypeError|ReferenceError' | Select-Object -First 5
