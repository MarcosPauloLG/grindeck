# Streamers, vínculo e buffs lidos do Naruto Idle Online e do Farm Ricochet (tudo falso, sem internet).
$Out = Join-Path $env:TEMP 'grindeck-livesjogo'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
$shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $shots | Out-Null
$velho = '"liveChannels":{"twitch":[],"kick":[]},"bonusPrio":{"v":2,"on":false,"shared":false,"twitch":[],"kick":[]}'
$lives = '"lives":{"on":true,"twitch":2,"kick":0,"chest":false}'
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"games":[{"id":"pokeidle","name":"PokeIdle","url":"https://pokeidle.io/app","color":"#ef4444"},{"id":"narutoidle","name":"Naruto Idle Online","url":"https://narutoidleonline.com/jogar","color":"#f97316",' + $velho + '},{"id":"farmricochet","name":"Farm Ricochet","url":"https://farmricochet.com/play/","color":"#84cc16",' + $velho + '}],"gamesSeeded":["pokeafk","pokeidle","pokemoon","tibidle","grandline","huntera","valoridle","pokehunt","farmricochet","narutoidle"],"panels":[{"id":"n1","name":"Ninja teste","gameId":"narutoidle","url":"https://narutoidleonline.com/jogar","partition":"persist:painel-n1","muted":true,"zoom":1,' + $lives + '},{"id":"f1","name":"Fazenda teste","gameId":"farmricochet","url":"https://farmricochet.com/play/","partition":"persist:painel-f1","muted":true,"zoom":1,' + $lives + '}],"layout":{"cols":2,"rows":1},"settings":{"novidadesVistas":"9.9.9"},"trayHintShown":true,"window":{"x":-3000,"y":0,"width":1400,"height":1000}}')
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'livesjogo-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
if (-not $p.WaitForExit(90000)) { $p.Kill() }
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
Get-Content (Join-Path $Out 'err.txt') -Encoding UTF8 | Select-String 'Uncaught|TypeError|ReferenceError' | Select-Object -First 5
