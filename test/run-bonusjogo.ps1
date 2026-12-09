$Out = Join-Path $env:TEMP 'grindeck-bonusjogo'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
$shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $shots | Out-Null
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"panels":[{"id":"b1","name":"Idle teste","gameId":"pokeidle","url":"https://nao-existe.invalid/","partition":"persist:painel-b1","muted":true,"zoom":1},{"id":"b2","name":"Afk teste","gameId":"pokeafk","url":"https://nao-existe.invalid/","partition":"persist:painel-b2","muted":true,"zoom":1}],"layout":{"cols":2,"rows":1},"settings":{"tema":"lua","novidadesVistas":"9.9.9"},"trayHintShown":true,"window":{"x":-3000,"y":0,"width":1400,"height":900}}')
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'bonusjogo-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
$p.WaitForExit(120000) | Out-Null
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
Get-Content (Join-Path $Out 'err.txt') -Encoding UTF8 | Select-String 'Error|error' | Select-Object -First 5
