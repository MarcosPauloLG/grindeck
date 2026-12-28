# PokeIdle sem automacao de fora (regra de 27/12/2026), com uma pagina de mentira.
$Out = Join-Path $env:TEMP 'multiidle-idleregra'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
$shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $shots | Out-Null
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"panels":[{"id":"a1","name":"Conta 1","gameId":"pokeidle","url":"https://nao-existe.invalid/","partition":"persist:painel-a1","muted":false,"zoom":1,"cpu":"normal"},{"id":"a2","name":"Conta 2","gameId":"pokeidle","url":"https://nao-existe.invalid/","partition":"persist:painel-a2","muted":false,"zoom":1,"cpu":"normal"}],"layout":{"cols":2,"rows":1},"selectedGame":"pokeidle","settings":{"novidadesVistas":"9.9.9"},"trayHintShown":true,"window":{"x":-3000,"y":0,"width":1500,"height":900}}')
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'idleregra-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "--disable-features=CalculateNativeWinOcclusion `"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
if (-not $p.WaitForExit(110000)) { $p.Kill() }
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
Get-Content (Join-Path $Out 'err.txt') -Encoding UTF8 | Select-String 'Uncaught|TypeError|ReferenceError' | Select-Object -First 5
