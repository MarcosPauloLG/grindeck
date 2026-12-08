$Out = Join-Path $env:TEMP 'multiidle-wall'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
$shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $shots | Out-Null
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"panels":[{"id":"m1","name":"Conta 1","gameId":"pokemoon","url":"https://example.com/","partition":"persist:painel-w1","muted":true,"zoom":1}],"layout":{"cols":2,"rows":2},"trayHintShown":true,"window":{"x":-3000,"y":0,"width":1300,"height":900}}')
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'wall-check.js'
foreach ($fase in '1', '2') {
  $env:WALL_FASE = $fase
  $log = Join-Path $Out "log$fase.txt"
  $p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out "err$fase.txt") -PassThru -WindowStyle Hidden
  $p.WaitForExit(60000) | Out-Null
  Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
}
