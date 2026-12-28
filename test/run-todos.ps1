# Roda todos os testes do Grindeck e mostra um resumo.
# Uso: powershell -File test/run-todos.ps1        (tudo)
#      powershell -File test/run-todos.ps1 -CI    (sem os que precisam de internet, celular-app ou ponte local)
# Um teste que falha é repetido 1 vez (alguns dependem de tempo). Sai com código 1 se algum falhar.
param([switch]$CI)
$ErrorActionPreference = 'Continue'
# Fora da lista: provas manuais, os que usam contas/internet de verdade e os que só tiram fotos.
$fora = @('run-todos', 'run-aovivo-prova', 'run-aovivo-prova2', 'run-kickapi', 'run-readme-shots', 'run-ronin-prova', 'run-ram', 'run-wall-temas')
if ($CI) { $fora += @('run-celular-app', 'run-celular-nuvem', 'run-uso', 'run-apkqr') }
$testes = Get-ChildItem (Join-Path $PSScriptRoot 'run-*.ps1') | Where-Object { $fora -notcontains $_.BaseName } | Sort-Object Name
$res = @()
$ini = Get-Date
foreach ($t in $testes) {
  $tent = 0; $ok = $false; $linha = ''
  $max = if ($CI) { 3 } else { 2 }
  while (-not $ok -and $tent -lt $max) {
    $tent++
    $saida = & powershell -NoProfile -ExecutionPolicy Bypass -File $t.FullName 2>&1 | Out-String
    $r = ($saida -split "`n" | Where-Object { $_ -match 'RESULTADO' } | Select-Object -Last 1)
    $falhas = ($saida -split "`n" | Where-Object { $_ -match '^\s*FAIL' }).Count
    $linha = if ($r) { $r.Trim() } else { 'sem RESULTADO' }
    $ok = $r -and $falhas -eq 0 -and ($r -match 'OK' -or $r -match 'RESULTADO: (\d+)/\1 ')
  }
  $nome = $t.BaseName -replace '^run-', ''
  $marca = if ($ok) { if ($tent -gt 1) { "OK ($($tent)a vez)" } else { 'OK' } } else { 'FALHOU' }
  Write-Host ('{0,-22} {1,-12} {2}' -f $nome, $marca, $linha)
  if (-not $ok) { $saida -split "`n" | Where-Object { $_ -match '^\s*FAIL' } | ForEach-Object { Write-Host ('    ' + $_.Trim()) } }
  $res += [pscustomobject]@{ teste = $nome; ok = $ok }
}
$bad = @($res | Where-Object { -not $_.ok })
$min = [math]::Round(((Get-Date) - $ini).TotalMinutes, 1)
Write-Host ''
Write-Host ("TOTAL: {0}/{1} testes passaram em {2} min" -f ($res.Count - $bad.Count), $res.Count, $min)
if ($bad.Count) { Write-Host ('Falharam: ' + (($bad | ForEach-Object { $_.teste }) -join ', ')); exit 1 }
exit 0
