# Valor Idle no catalogo, com paginas locais no lugar do jogo.
$Out = Join-Path $env:TEMP 'multiidle-valoridle'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
$shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $shots | Out-Null
$b = 'http://127.0.0.1:47814'
$pags = @("jogando", "entrada", "outro-lugar", "soneca")
$i = 0
$panels = ($pags | ForEach-Object { $i++; '{"id":"v' + $i + '","name":"Conta ' + $i + '","gameId":"meuvalor","url":"' + $b + '/' + $_ + '","partition":"persist:painel-v' + $i + '","muted":true,"zoom":1,"cpu":"normal"}' }) -join ','
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"games":[{"id":"meuvalor","name":"valoridle.com.br","url":"https://valoridle.com.br/","color":"#14b8a6"}],"gamesSeeded":["pokeafk","pokeidle","pokemoon","tibidle","grandline","huntera"],"panels":[' + $panels + '],"removedPanels":[{"id":"vx","name":"Antiga","gameId":"meuvalor","url":"https://valoridle.com.br/","partition":"persist:painel-vx"}],"layouts":{"meuvalor":{"auto":false,"cols":2,"rows":2}},"layout":{"cols":2,"rows":2},"selectedGame":"meuvalor","settings":{"novidadesVistas":"9.9.9"},"trayHintShown":true,"window":{"x":100,"y":60,"width":1500,"height":950}}')
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'valoridle-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "--disable-features=CalculateNativeWinOcclusion `"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
if (-not $p.WaitForExit(110000)) { $p.Kill() }
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
Get-Content (Join-Path $Out 'err.txt') -Encoding UTF8 | Select-String 'Uncaught|TypeError|ReferenceError' | Select-Object -First 5
