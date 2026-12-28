# PokeHunt e Farm Ricochet no catalogo, vindo de quem ja tinha os dois adicionados a mao.
$Out = Join-Path $env:TEMP 'multiidle-catalogo'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
$shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $shots | Out-Null
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"games":[{"id":"m1hunt","name":"PokeHunt","url":"https://pokehunt.com.br/","color":"#ef4444","icon":"https://127.0.0.1:1/favicon.svg","voteUrl":"https://pokehunt.com.br/votar"},{"id":"m2farm","name":"farmricochet","url":"https://farmricochet.com/","color":"#ec4899"}],"gamesSeeded":["pokeafk","pokeidle","pokemoon","tibidle","grandline","huntera","valoridle"],"panels":[{"id":"c1","name":"Principal","gameId":"m1hunt","url":"http://127.0.0.1:47815/a","partition":"persist:painel-c1","muted":true,"zoom":1,"cpu":"normal"},{"id":"c2","name":"Outra","gameId":"m1hunt","url":"http://127.0.0.1:47815/b","partition":"persist:painel-c2","muted":true,"zoom":1,"cpu":"normal"},{"id":"c3","name":"Fazenda","gameId":"m2farm","url":"http://127.0.0.1:47815/c","partition":"persist:painel-c3","muted":true,"zoom":1,"cpu":"normal"}],"removedPanels":[{"id":"cx","name":"Antiga","gameId":"m1hunt","url":"https://pokehunt.com.br/","partition":"persist:painel-cx"}],"layouts":{"m2farm":{"auto":false,"cols":1,"rows":1}},"layout":{"cols":2,"rows":2},"selectedGame":"m2farm","settings":{"novidadesVistas":"9.9.9"},"trayHintShown":true,"window":{"x":100,"y":60,"width":1500,"height":950}}')
[IO.File]::WriteAllText((Join-Path $data 'navegacao.json'), '{"permitidos":{"m1hunt":["phantom.app"],"m2farm":["roninchain.com"]}}')
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'catalogo-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "--disable-features=CalculateNativeWinOcclusion `"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
if (-not $p.WaitForExit(110000)) { $p.Kill() }
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
Get-Content (Join-Path $Out 'err.txt') -Encoding UTF8 | Select-String 'Uncaught|TypeError|ReferenceError' | Select-Object -First 5
