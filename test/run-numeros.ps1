# Números do PokeHunt, Grand Line e Farm Ricochet, com páginas locais no lugar dos jogos.
$Out = Join-Path $env:TEMP 'multiidle-numeros'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
$shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $shots | Out-Null
$b = 'http://127.0.0.1:47813'
$jogos = @(@('g1','PokeHunt','/pokehunt.com.br/game',''), @('g2','PokeHunt sem Premium','/pokehunt.com.br/game/gratis',''), @('g3','PokeHunt personagens','/pokehunt.com.br/characters',''), @('grandline','Grand Line IdleVerse','/grandline',''), @('g5','Farm Ricochet','/farmricochet.com/play',''), @('g6','Farm Ricochet entrada','/farmricochet.com/play/entrada',''))
$games = ($jogos | ForEach-Object { '{"id":"' + $_[0] + '","name":"' + $_[1] + '","url":"' + $b + $_[2] + '","color":"#14b8a6"' + $_[3] + '}' }) -join ','
$i = 0
$panels = ($jogos | ForEach-Object { $i++; '{"id":"n' + $i + '","name":"Conta ' + $i + '","gameId":"' + $_[0] + '","url":"' + $b + $_[2] + '","partition":"persist:painel-n' + $i + '","muted":true,"zoom":1,"cpu":"normal"}' }) -join ','
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"games":[' + $games + '],"panels":[' + $panels + '],"layout":{"cols":3,"rows":2},"selectedGame":"all","settings":{"novidadesVistas":"9.9.9"},"trayHintShown":true,"window":{"x":100,"y":60,"width":1500,"height":950}}')
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'numeros-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "--disable-features=CalculateNativeWinOcclusion `"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
if (-not $p.WaitForExit(110000)) { $p.Kill() }
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
Get-Content (Join-Path $Out 'err.txt') -Encoding UTF8 | Select-String 'Uncaught|TypeError|ReferenceError' | Select-Object -First 5
