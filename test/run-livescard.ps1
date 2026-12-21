$Out = Join-Path $env:TEMP 'multiidle-livescard'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
$shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $shots | Out-Null
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"panels":[{"id":"a1","name":"Conta 1","gameId":"pokeidle","url":"https://nao-existe.invalid/","partition":"persist:painel-a1","muted":true,"zoom":1},{"id":"a2","name":"Conta 2","gameId":"pokeidle","url":"https://nao-existe.invalid/","partition":"persist:painel-a2","muted":true,"zoom":1},{"id":"a3","name":"Conta 1","gameId":"pokemoon","url":"https://nao-existe.invalid/","partition":"persist:painel-a3","muted":true,"zoom":1},{"id":"a4","name":"Conta 1","gameId":"pokeafk","url":"https://nao-existe.invalid/","partition":"persist:painel-a4","muted":true,"zoom":1}],"layout":{"cols":2,"rows":2},"settings":{"tema":"fogo","novidadesVistas":"9.9.9"},"trayHintShown":true,"window":{"x":-3000,"y":0,"width":1600,"height":950}}')
# Imagens dos temas (as do PC de quem testa, se existirem)
$imgs = $env:GRINDECK_TEMAS_IMG
if ($imgs -and (Test-Path $imgs)) { New-Item -ItemType Directory -Force (Join-Path $data 'temas') | Out-Null; Copy-Item (Join-Path $imgs '*') (Join-Path $data 'temas') }
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'livescard-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
$p.WaitForExit(120000) | Out-Null
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
Get-Content (Join-Path $Out 'err.txt') -Encoding UTF8 | Select-String 'Error|error' | Select-Object -First 5


