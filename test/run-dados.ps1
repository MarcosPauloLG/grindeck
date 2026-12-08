$Out = Join-Path $env:TEMP 'multiidle-dados'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
$stage = Join-Path $Out 'dados-importar'
$shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $stage, $shots | Out-Null
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"panels":[{"id":"v1","name":"Velha","gameId":"pokemoon","url":"https://example.com/","partition":"persist:painel-v1","muted":true,"zoom":1}],"trayHintShown":true,"window":{"x":-3000,"y":0,"width":1300,"height":900}}')
[IO.File]::WriteAllText((Join-Path $stage 'config.json'), '{"panels":[{"id":"i1","name":"Importada 1","gameId":"pokemoon","url":"https://example.com/","partition":"persist:painel-i1","muted":true,"zoom":1},{"id":"i2","name":"Importada 2","gameId":"pokemoon","url":"https://example.com/","partition":"persist:painel-i2","muted":true,"zoom":1}],"trayHintShown":true,"window":{"x":-3000,"y":0,"width":1300,"height":900}}')
[IO.File]::WriteAllText((Join-Path $stage '.importacao-pronta'), 'x')
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'dados-ui-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
$p.WaitForExit(60000) | Out-Null
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
"backup: " + (Test-Path (Join-Path $Out 'dados-antes-importar\config.json'))
