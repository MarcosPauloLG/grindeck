# Aba Combos Hardmode: conta falsa e pasta de dados temporaria.
$root = Split-Path $PSScriptRoot
$Out = Join-Path $env:TEMP 'grindeck-hmcombo'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
$shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $shots | Out-Null
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"panels":[{"id":"m1","name":"Conta 1","gameId":"pokemoon","url":"https://nao-existe.invalid/","partition":"persist:painel-m1","muted":true,"zoom":1,"cpu":"normal"}],"layout":{"cols":1,"rows":1},"trayHintShown":true,"window":{"x":100,"y":60,"width":1300,"height":950}}')
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'hmcombo-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
$p.WaitForExit(90000) | Out-Null
if (-not $p.HasExited) { $p.Kill() }
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
Remove-Item -LiteralPath $data -Recurse -Force -ErrorAction SilentlyContinue
