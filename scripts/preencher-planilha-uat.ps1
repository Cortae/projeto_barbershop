param(
  [string]$WorkbookPath = (Join-Path $PSScriptRoot '..\Teste UAT - Entregavel PI - Sprint 3.xlsx')
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.IO.Compression

$workspace = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$target = [System.IO.Path]::GetFullPath($WorkbookPath)
if (-not $target.StartsWith($workspace, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw "A planilha deve estar dentro do workspace: $workspace"
}
if (-not (Test-Path -LiteralPath $target -PathType Leaf)) {
  throw "Planilha não encontrada: $target"
}

$temporary = "$target.uat.tmp"
if (-not ([System.IO.Path]::GetFullPath($temporary)).StartsWith($workspace, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw 'O arquivo temporário foi resolvido fora do workspace.'
}
Copy-Item -LiteralPath $target -Destination $temporary -Force

$script:spreadsheetNamespace = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'

function Get-ZipXml {
  param($Archive, [string]$EntryName)
  $entry = $Archive.GetEntry($EntryName)
  if (-not $entry) { throw "Entrada ausente no XLSX: $EntryName" }
  $reader = [System.IO.StreamReader]::new($entry.Open())
  try {
    $document = [System.Xml.XmlDocument]::new()
    [void]($document.PreserveWhitespace = $true)
    $document.LoadXml($reader.ReadToEnd())
    return ,$document
  } finally {
    $reader.Dispose()
  }
}

function Save-ZipXml {
  param($Archive, [string]$EntryName, [System.Xml.XmlDocument]$Document)
  $entry = $Archive.GetEntry($EntryName)
  $stream = $entry.Open()
  try {
    $stream.SetLength(0)
    $settings = [System.Xml.XmlWriterSettings]::new()
    $settings.Encoding = [System.Text.UTF8Encoding]::new($false)
    $settings.Indent = $false
    $settings.OmitXmlDeclaration = $false
    $writer = [System.Xml.XmlWriter]::Create($stream, $settings)
    try { $Document.Save($writer) } finally { $writer.Dispose() }
  } finally {
    $stream.Dispose()
  }
}

function Get-NamespaceManager {
  param([System.Xml.XmlDocument]$Document)
  $manager = [System.Xml.XmlNamespaceManager]::new($Document.NameTable)
  [void]$manager.AddNamespace('x', $script:spreadsheetNamespace)
  return ,$manager
}

function Set-CellText {
  param([System.Xml.XmlDocument]$Document, [string]$Reference, [string]$Text)
  $manager = Get-NamespaceManager $Document
  $cell = $Document.SelectSingleNode("//x:c[@r='$Reference']", $manager)
  if (-not $cell) { throw "Célula não encontrada no modelo: $Reference" }
  while ($cell.HasChildNodes) { [void]$cell.RemoveChild($cell.FirstChild) }
  $cell.SetAttribute('t', 'inlineStr')
  $inlineString = $Document.CreateElement('is', $script:spreadsheetNamespace)
  $textNode = $Document.CreateElement('t', $script:spreadsheetNamespace)
  $textNode.InnerText = $Text
  [void]$inlineString.AppendChild($textNode)
  [void]$cell.AppendChild($inlineString)
}

function Clear-Cell {
  param([System.Xml.XmlDocument]$Document, [string]$Reference)
  $manager = Get-NamespaceManager $Document
  $cell = $Document.SelectSingleNode("//x:c[@r='$Reference']", $manager)
  if (-not $cell) { return }
  while ($cell.HasChildNodes) { [void]$cell.RemoveChild($cell.FirstChild) }
  $cell.RemoveAttribute('t')
}

function Set-CommonFields {
  param([System.Xml.XmlDocument]$Sheet, [string]$Objective, [string]$MassDescription)
  Set-CellText $Sheet 'C2' 'JR Barbershop'
  Set-CellText $Sheet 'C3' 'Não informado'
  Set-CellText $Sheet 'C4' 'Codex - execução automatizada com Playwright'
  Set-CellText $Sheet 'C5' '04/12/2026'
  Set-CellText $Sheet 'C6' '001'
  Set-CellText $Sheet 'C9' $Objective
  Set-CellText $Sheet 'B12' 'Ambiente local operacional e acessível em http://localhost:5173.'
  Set-CellText $Sheet 'B13' 'Frontend (5173), gateway (3000), backend (8080) e banco de dados ativos.'
  Set-CellText $Sheet 'B14' 'Chromium do Playwright instalado; executar npm run test:e2e em apl-barbershop.'
  Set-CellText $Sheet 'B15' 'Autenticar com usuário administrador configurado para o ambiente de UAT.'
  Set-CellText $Sheet 'B16' $MassDescription
  Set-CellText $Sheet 'B17' 'Execução automatizada concluída em 04/12/2026: 3 testes aprovados em 10,6 s.'
  foreach ($row in 20..27) {
    foreach ($column in 'B','C','D','E','F','G','H','I','J','K') {
      Clear-Cell $Sheet "$column$row"
    }
  }
  Set-CellText $Sheet 'C29' 'Codex - Playwright Test'
  Set-CellText $Sheet 'C30' '04/12/2026'
}

try {
  $archive = [System.IO.Compression.ZipFile]::Open($temporary, [System.IO.Compression.ZipArchiveMode]::Update)
  try {
    $workbook = Get-ZipXml $archive 'xl/workbook.xml'
    $workbookNamespaces = Get-NamespaceManager $workbook
    $sheets = $workbook.SelectNodes('/x:workbook/x:sheets/x:sheet', $workbookNamespaces)
    if ($sheets.Count -lt 2) { throw 'O modelo deve conter pelo menos duas abas.' }
    $sheets[0].SetAttribute('name', 'UAT - Cadastro de Cliente')
    $sheets[1].SetAttribute('name', 'UAT - Agendamento e Agenda')

    $clientSheet = Get-ZipXml $archive 'xl/worksheets/sheet1.xml'
    Set-CommonFields $clientSheet 'Validar o cadastro de um novo cliente e sua exibição na listagem.' 'Cliente UAT 89650479; telefone 11989650479; apelido UAT; nascimento 15/01/1990.'
    Set-CellText $clientSheet 'B20' 'CT-001'
    Set-CellText $clientSheet 'C20' 'Cadastro de cliente'
    Set-CellText $clientSheet 'D20' 'Autenticar; acessar Clientes; clicar em Novo cliente; preencher nome, apelido, telefone e nascimento; salvar; pesquisar o cliente cadastrado.'
    Set-CellText $clientSheet 'E20' 'Cliente UAT 89650479 | UAT | 11989650479 | 15/01/1990'
    Set-CellText $clientSheet 'F20' 'O sistema deve salvar o cliente, retornar à listagem e exibir o nome e o telefone informados.'
    Set-CellText $clientSheet 'G20' 'N/A'
    Set-CellText $clientSheet 'H20' 'OK'
    Set-CellText $clientSheet 'I20' 'APROVADO'
    Set-CellText $clientSheet 'J20' 'evidencias-uat\automatizados\CT-001-cadastro-cliente-automatizado.png'
    Set-CellText $clientSheet 'K20' 'apl-barbershop\playwright-report\index.html'

    $scheduleSheet = Get-ZipXml $archive 'xl/worksheets/sheet2.xml'
    Set-CommonFields $scheduleSheet 'Validar o cadastro de um agendamento e sua posterior consulta na agenda.' 'Cliente UAT 89650479; Corte tradicional; 07/12/2026 às 09:00; duração 30 min; valor R$ 45,00.'
    Set-CellText $scheduleSheet 'B20' 'CT-002'
    Set-CellText $scheduleSheet 'C20' 'Cadastro de agendamento'
    Set-CellText $scheduleSheet 'D20' 'Autenticar; clicar em Novo agendamento; selecionar o cliente; selecionar Corte tradicional; informar 07/12/2026 e 09:00; salvar.'
    Set-CellText $scheduleSheet 'E20' 'Cliente UAT 89650479 | Corte tradicional | 07/12/2026 | 09:00'
    Set-CellText $scheduleSheet 'F20' 'O sistema deve salvar, abrir a agenda do dia e exibir o agendamento com serviço, duração e status Agendado.'
    Set-CellText $scheduleSheet 'G20' 'N/A'
    Set-CellText $scheduleSheet 'H20' 'OK'
    Set-CellText $scheduleSheet 'I20' 'APROVADO'
    Set-CellText $scheduleSheet 'J20' 'evidencias-uat\automatizados\CT-002-cadastro-agendamento-automatizado.png'
    Set-CellText $scheduleSheet 'K20' 'apl-barbershop\playwright-report\index.html'
    Set-CellText $scheduleSheet 'B21' 'CT-003'
    Set-CellText $scheduleSheet 'C21' 'Consulta da agenda'
    Set-CellText $scheduleSheet 'D21' 'Autenticar; acessar Agenda pelo menu; avançar até 07/12/2026; localizar o horário 09:00 e conferir os dados do agendamento.'
    Set-CellText $scheduleSheet 'E21' 'Data 07/12/2026 | horário 09:00 | Cliente UAT 89650479'
    Set-CellText $scheduleSheet 'F21' 'A agenda deve exibir o cliente, Corte tradicional, duração de 30 min e status Agendado no horário 09:00.'
    Set-CellText $scheduleSheet 'G21' 'N/A'
    Set-CellText $scheduleSheet 'H21' 'OK'
    Set-CellText $scheduleSheet 'I21' 'APROVADO'
    Set-CellText $scheduleSheet 'J21' 'evidencias-uat\automatizados\CT-003-consulta-agenda-automatizado.png'
    Set-CellText $scheduleSheet 'K21' 'apl-barbershop\playwright-report\index.html'

    Save-ZipXml $archive 'xl/workbook.xml' $workbook
    Save-ZipXml $archive 'xl/worksheets/sheet1.xml' $clientSheet
    Save-ZipXml $archive 'xl/worksheets/sheet2.xml' $scheduleSheet
  } finally {
    $archive.Dispose()
  }
  Move-Item -LiteralPath $temporary -Destination $target -Force
  Write-Output "Planilha UAT atualizada: $target"
} catch {
  if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary -Force }
  throw
}
