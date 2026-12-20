<#
 Testes do Activity Provider "Triagem de Urgencia Hospitalar"
 Uso (PowerShell):
   .\checkup.ps1
   .\checkup.ps1 -BaseUrl http://localhost:3000 -Ficheiro resultados_local.txt
   .\checkup.ps1 -TestesUnitarios      (corre tambem "node --test testes.js" na pasta do script)
 Se a execucao de scripts estiver bloqueada:
   powershell -ExecutionPolicy Bypass -File .\checkup.ps1
 Saida: Mostra no ecrã e grava num ficheiro de texto.
#>

param(
  [string]$BaseUrl = "https://arq-pad-sw-2026.onrender.com",
  [string]$Ficheiro = "checkup.txt",
  [switch]$TestesUnitarios
)

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$B = $BaseUrl.TrimEnd('/')
$P = "$B/triurghosp"
$linhas = New-Object System.Collections.Generic.List[string]
$ok = 0
$ko = 0

function Registar($texto) { Write-Host $texto; $linhas.Add($texto) }

function Teste($nome, [scriptblock]$cond) {
  try {
    if (& $cond) { Registar "[OK]     $nome"; $script:ok++ }
    else { Registar "[FALHA]  $nome"; $script:ko++ }
  } catch {
    Registar "[FALHA]  $nome  (erro: $($_.Exception.Message))"
    $script:ko++
  }
}

function Estado($metodo, $url, $corpo) {
  try {
    $p = @{ Uri = $url; Method = $metodo; UseBasicParsing = $true }
    if ($corpo) { $p.Body = $corpo; $p.ContentType = "application/json" }
    return [int](Invoke-WebRequest @p).StatusCode
  } catch {
    if ($_.Exception.Response) { return [int]$_.Exception.Response.StatusCode }
    return 0
  }
}

function Valor($aluno, $nome) {
  ($aluno.quantAnalytics + $aluno.qualAnalytics | Where-Object name -eq $nome).value
}

$parametros = ($PSBoundParameters.GetEnumerator() | ForEach-Object { "-$($_.Key) $($_.Value)" }) -join " "
Registar "Script:   $PSCommandPath"
Registar "Comando:  $(Split-Path $PSCommandPath -Leaf) $parametros"

Registar "Testes do Activity Provider - $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
Registar "Servidor: $B"
Registar ""

$vivo = $false
for ($i = 1; $i -le 4 -and -not $vivo; $i++) {
  try { $vivo = ((Invoke-RestMethod "$B/health" -TimeoutSec 90) -eq "ok") } catch { Start-Sleep -Seconds 5 }
}
if (-not $vivo) {
  Registar "[FALHA]  health: o servidor nao respondeu em $B"
  $linhas | Set-Content -Path $Ficheiro -Encoding UTF8
  exit 1
}

try {
  $ErrorActionPreference = "Stop"
  $reg = Invoke-RestMethod "$P/registo.json"
  $cfg = Invoke-WebRequest "$P/config.html" -UseBasicParsing
  $params = Invoke-RestMethod "$P/json-params"
  $lista = Invoke-RestMethod "$P/list-analytics"
  $al = Invoke-RestMethod "$P/analytics" -Method Post -ContentType "application/json" -Body '{"activityID":"teste-1"}'
  $url1 = Valor $al[0] relatorio
  $url2 = Valor $al[1] relatorio
  $url3 = Valor $al[2] relatorio
  $rel1 = Invoke-WebRequest $url1 -UseBasicParsing
  $rel2 = Invoke-WebRequest $url2 -UseBasicParsing
  $rel3 = Invoke-WebRequest $url3 -UseBasicParsing
} catch {
  Registar "[FALHA] Pedido base falhou: $($_.Exception.Message)"
  $linhas | Set-Content -Path $Ficheiro -Encoding UTF8
  exit 1
} finally {
  $ErrorActionPreference = "Continue"
}

Teste "health responde ok" { $vivo }
Teste "registo.json tem os 5 URL fixos (absolutos)" {
  @($reg.config_url, $reg.json_params_url, $reg.user_url, $reg.analytics_url, $reg.analytics_list_url |
    Where-Object { $_ -like "http*/triurghosp/*" }).Count -eq 5 }

Teste "config_url: 200 e HTML" { $cfg.StatusCode -eq 200 -and $cfg.Headers['Content-Type'] -like "text/html*" }
Teste "config_url: campos nomeados (casos_clinicos, tempo_limite, criterio_validacao)" {
  ($cfg.Content -match 'name="casos_clinicos"') -and ($cfg.Content -match 'name="tempo_limite"') -and ($cfg.Content -match 'name="criterio_validacao"') }
Teste "config_url: sem botao OK/Guardar" { $cfg.Content -notmatch '(?i)type="submit"|<button' }

Teste "json_params_url: 3 campos com name e type" {
  @($params).Count -eq 3 -and (($params.name) -join ",") -eq "casos_clinicos,tempo_limite,criterio_validacao" -and -not ($params | Where-Object { -not $_.type }) }

Teste "deploy: devolve o URL da atividade" { (Invoke-RestMethod "$P/deploy?activityID=teste-1") -like "http*/triurghosp/atividade?id=teste-1" }
Teste "deploy sem identificador -> 400" { (Estado GET "$P/deploy") -eq 400 }

Teste "list-analytics: 7 quantitativos e 2 qualitativos" { @($lista.quantAnalytics).Count -eq 7 -and @($lista.qualAnalytics).Count -eq 2 }
Teste "list-analytics: nomes sem espacos e com tipo" {
  -not (@($lista.quantAnalytics) + @($lista.qualAnalytics) | Where-Object { $_.name -ne $_.name.Trim() -or -not $_.type }) }

Teste "analytics: 3 alunos (1001, 1002, 1003)" { (@($al).inveniraStdID -join ",") -eq "1001,1002,1003" }
Teste "analytics: nomes e tipos iguais aos da lista de analytics" {
  $q = (@($lista.quantAnalytics) | ForEach-Object { "$($_.name):$($_.type)" }) -join ","
  $l = (@($lista.qualAnalytics)  | ForEach-Object { "$($_.name):$($_.type)" }) -join ","
  $falhas = @($al) | Where-Object {
    ((@($_.quantAnalytics) | ForEach-Object { "$($_.name):$($_.type)" }) -join ",") -ne $q -or
    ((@($_.qualAnalytics)  | ForEach-Object { "$($_.name):$($_.type)" }) -join ",") -ne $l }
  -not $falhas }
Teste "aluno 1001: concluiu, 100%, precisao 60, tempo 43, 1 sub, 1 sobre" {
  $a = $al[0]
  (Valor $a concluiu) -eq $true -and (Valor $a percentagem_concluidos) -eq 100 -and (Valor $a percentagem_precisao) -eq 60 -and
  (Valor $a tempo_medio) -eq 43 -and (Valor $a numero_subtriagens) -eq 1 -and (Valor $a numero_sobretriagens) -eq 1 }
Teste "aluno 1002: nao concluiu, 60%, precisao 33, 2 sub" {
  $a = $al[1]
  (Valor $a concluiu) -eq $false -and (Valor $a percentagem_concluidos) -eq 60 -and (Valor $a percentagem_precisao) -eq 33 -and (Valor $a numero_subtriagens) -eq 2 }
Teste "aluno 1003: nao iniciou, tudo a zero" {
  $a = $al[2]
  (Valor $a iniciou) -eq $false -and (Valor $a percentagem_concluidos) -eq 0 -and (Valor $a tempo_medio) -eq 0 }
Teste "analytics sem activityID -> 400" { (Estado POST "$P/analytics" '{}') -eq 400 }
Teste "analytics com JSON invalido -> 400" { (Estado POST "$P/analytics" '{nao-json') -eq 400 }

Teste "Relatorio: URL absoluto com activityID e stdID" { $url1 -like "http*/triurghosp/relatorio?*activityID=teste-1*" -and $url1 -like "*stdID=1001*" }
Teste "Relatorio 1001: abre (200, HTML)" { $rel1.StatusCode -eq 200 -and $rel1.Headers['Content-Type'] -like "text/html*" }
Teste "Relatorio 1001: mostra o aluno e os 5 casos" { ($rel1.Content -match '<strong>1001</strong>') -and ($rel1.Content -match 'Caso1') -and ($rel1.Content -match 'Caso5') }
Teste "Relatorio 1001: compara escolhida com esperada (acerto/subtriagem/sobretriagem)" {
  ($rel1.Content -match 'Escolhida') -and ($rel1.Content -match 'Esperada') -and ($rel1.Content -match 'subtriagem') -and ($rel1.Content -match 'sobretriagem') }
Teste "Relatorio 1002: so 3 casos feitos (sem Caso4 e Caso5)" { ($rel2.Content -match 'Caso3') -and ($rel2.Content -notmatch 'Caso4') }
Teste "Relatorio 1003: abre e indica sem tentativas" { $rel3.StatusCode -eq 200 -and $rel3.Content -match 'Sem tentativas' }
Teste "Relatorio sem stdID -> 400" { (Estado GET "$P/relatorio?activityID=teste-1") -eq 400 }
Teste "Relatorio de aluno desconhecido -> 404" { (Estado GET "$P/relatorio?activityID=teste-1&stdID=9999") -eq 404 }

Teste "Provide activity nao implementado (404)" { (Estado POST "$P/atividade?id=teste-1" '{}') -eq 404 }

# Facade:
Teste "Facade/getConfigurationParameters: json-params responde 200 em application/json" {
  $r = Invoke-WebRequest "$P/json-params" -UseBasicParsing
  $r.StatusCode -eq 200 -and $r.Headers['Content-Type'] -like "application/json*" }
Teste "Facade/getAvailableAnalytics: list-analytics responde 200 em application/json" {
  $r = Invoke-WebRequest "$P/list-analytics" -UseBasicParsing
  $r.StatusCode -eq 200 -and $r.Headers['Content-Type'] -like "application/json*" }
Teste "Facade/getActivityAnalytics: analytics responde 200 em application/json" {
  $r = Invoke-WebRequest "$P/analytics" -Method Post -ContentType "application/json" -Body '{"activityID":"teste-1"}' -UseBasicParsing
  $r.StatusCode -eq 200 -and $r.Headers['Content-Type'] -like "application/json*" }
Teste "Facade/deployActivity: aceita outro nome de parametro com um unico valor" {
  (Invoke-RestMethod "$P/deploy?id=teste-2") -like "http*/triurghosp/atividade?id=teste-2" }
Teste "Facade/deployActivity: repetir o mesmo activityID devolve o mesmo URL" {
  (Invoke-RestMethod "$P/deploy?activityID=teste-3") -eq (Invoke-RestMethod "$P/deploy?activityID=teste-3") }
Teste "Facade/getActivityAnalytics: dois pedidos iguais devolvem o mesmo resultado (sem estado)" {
  $c = '{"activityID":"teste-1"}'
  $x = Invoke-RestMethod "$P/analytics" -Method Post -ContentType "application/json" -Body $c
  $y = Invoke-RestMethod "$P/analytics" -Method Post -ContentType "application/json" -Body $c
  (ConvertTo-Json $x -Depth 8 -Compress) -eq (ConvertTo-Json $y -Depth 8 -Compress) }
Teste "Facade/getAvailableAnalytics: dois pedidos iguais devolvem o mesmo catalogo" {
  (ConvertTo-Json (Invoke-RestMethod "$P/list-analytics") -Depth 8 -Compress) -eq (ConvertTo-Json (Invoke-RestMethod "$P/list-analytics") -Depth 8 -Compress) }
Teste "Facade/getStudentReport: o URL de relatorio dos analytics abre o relatorio do mesmo aluno" {
  $r = Invoke-WebRequest (Valor $al[1] relatorio) -UseBasicParsing
  $r.Content -match '<strong>1002</strong>' }
Teste "Servidor: metodo errado nas rotas da Facade -> 404 (POST config.html, GET analytics)" {
  (Estado POST "$P/config.html" '{}') -eq 404 -and (Estado GET "$P/analytics") -eq 404 }
Teste "Servidor: rota desconhecida -> 404" { (Estado GET "$P/nao-existe") -eq 404 }

if ($TestesUnitarios) {
  Registar ""
  Teste "testes.js (node --test): Facade, Builder e rotas (16 testes)" {
    $node = Get-Command node -ErrorAction SilentlyContinue
    if (-not $node -or -not (Test-Path (Join-Path $PSScriptRoot "testes.js"))) { throw "node ou testes.js nao encontrado em $PSScriptRoot" }
    Push-Location $PSScriptRoot
    try { $saida = & node --test testes.js 2>&1; $LASTEXITCODE -eq 0 } finally { Pop-Location }
  }
}

Registar ""
Registar "Resultado: $ok OK, $ko FALHA(S)"
$linhas | Set-Content -Path $Ficheiro -Encoding UTF8
Write-Host "Resultados gravados em: $(Resolve-Path $Ficheiro)"
if ($ko -gt 0) { exit 1 }

