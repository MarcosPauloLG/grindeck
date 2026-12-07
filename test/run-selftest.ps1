# Roda o teste automático com uma pasta de dados temporária (não mexe na config real).
param([string]$Out = "$env:TEMP\multiidle-test")

$data = Join-Path $Out 'data'
$shots = Join-Path $Out 'shots'
Remove-Item $data -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force $data, $shots | Out-Null

$cfg = @'
{"panels":[
 {"id":"a1","name":"Conta A","url":"https://example.com/","color":"#7c5bf2","partition":"persist:painel-a1","muted":false,"zoom":1,"cpu":"normal"},
 {"id":"b2","name":"Conta B","url":"https://example.com/","color":"#3b82f6","partition":"persist:painel-b2","muted":false,"zoom":1,"cpu":"normal"},
 {"id":"c3","name":"Wikipedia","url":"https://www.wikipedia.org/","color":"#10b981","partition":"persist:painel-c3","muted":false,"zoom":1,"cpu":"normal"},
 {"id":"d4","name":"Conta D","url":"https://example.net/","color":"#f59e0b","partition":"persist:painel-d4","muted":false,"zoom":1,"cpu":"normal"}
],"layout":{"cols":2,"rows":2},"trayHintShown":true,"window":{"width":1400,"height":900}}
'@
[IO.File]::WriteAllText((Join-Path $data 'config.json'), $cfg)

$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_DEBUG = '1'
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'selftest.js'
& (Join-Path $PSScriptRoot '..\node_modules\electron\dist\electron.exe') (Join-Path $PSScriptRoot '..') 2>&1 | ForEach-Object { "$_" }
