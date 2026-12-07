param(
  [string]$WorkbookPath = (Join-Path $PSScriptRoot '..\Teste UAT - Entregavel PI - Sprint 3.xlsx'),
  [string]$EvidencePath = (Join-Path $PSScriptRoot '..\evidencias-uat\automatizados\CT-004-cadastro-produto-automatizado.png')
)

$ErrorActionPreference = 'Stop'
$workspace = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$target = [System.IO.Path]::GetFullPath($WorkbookPath)
$image = [System.IO.Path]::GetFullPath($EvidencePath)
$temporary = [System.IO.Path]::Combine(
  [System.IO.Path]::GetDirectoryName($target),
  ([System.IO.Path]::GetFileNameWithoutExtension($target) + '.produto.tmp.xlsx')
)

foreach ($path in $target, $image, $temporary) {
  if (-not $path.StartsWith($workspace, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw "Caminho resolvido fora do workspace: $path"
  }
}
if (-not (Test-Path -LiteralPath $target -PathType Leaf)) { throw "Planilha não encontrada: $target" }
if (-not (Test-Path -LiteralPath $image -PathType Leaf)) { throw "Evidência não encontrada: $image" }

Copy-Item -LiteralPath $target -Destination $temporary -Force
$excel = $null
$workbook = $null
$saved = $false

try {
  $excel = New-Object -ComObject Excel.Application
  $excel.Visible = $false
  $excel.DisplayAlerts = $false
  $excel.ScreenUpdating = $false
  $workbook = $excel.Workbooks.Open($temporary)

  $existing = $null
  foreach ($sheet in $workbook.Worksheets) {
    if ($sheet.Name -eq 'UAT - Cadastro de Produto') { $existing = $sheet; break }
    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($sheet)
  }
  if ($existing) {
    $existing.Delete()
    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($existing)
  }

  $template = $workbook.Worksheets.Item(1)
  $lastSheet = $workbook.Worksheets.Item($workbook.Worksheets.Count)
  try {
    $template.Copy([Type]::Missing, $lastSheet)
  } finally {
    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($template)
    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($lastSheet)
  }

  $productSheet = $workbook.ActiveSheet
  try {
    $productSheet.Name = 'UAT - Cadastro de Produto'
    for ($index = $productSheet.Shapes.Count; $index -ge 1; $index--) {
      $shape = $productSheet.Shapes.Item($index)
      if ($shape.Name -like 'Evidencia_CT*') { $shape.Delete() }
      [void][Runtime.InteropServices.Marshal]::ReleaseComObject($shape)
    }

    $values = @{
      C2 = 'JR Barbershop'
      C3 = 'Não informado'
      C4 = 'Codex - execução automatizada com Playwright'
      C6 = '001'
      C9 = 'Validar o cadastro de um produto/serviço e sua exibição na listagem.'
      B12 = 'Ambiente local operacional e acessível em http://localhost:5173.'
      B13 = 'Frontend (5173), gateway (3000), backend (8080) e banco de dados ativos.'
      B14 = 'Chromium do Playwright instalado; executar npm run test:e2e em apl-barbershop.'
      B15 = 'Autenticar com usuário administrador configurado para o ambiente de UAT.'
      B16 = 'Produto UAT 00694908; preço R$ 79,90; duração 45 minutos.'
      B17 = 'Execução automatizada do CT-004 concluída em 04/12/2026: aprovado em 9,3 s.'
      B20 = 'CT-004'
      C20 = 'Cadastro de produto'
      D20 = 'Autenticar; acessar Serviços; clicar em Novo serviço; preencher nome, preço e duração; salvar; conferir o produto na listagem.'
      E20 = 'Produto UAT 00694908 | R$ 79,90 | 45 minutos'
      F20 = 'O sistema deve salvar o produto/serviço e exibi-lo na listagem com nome, duração e preço informados.'
      G20 = 'N/A'
      H20 = 'OK'
      I20 = 'APROVADO'
      C29 = 'Codex - Playwright Test'
    }
    $productSheet.Range('B20:K27').ClearContents()
    foreach ($entry in $values.GetEnumerator()) {
      $productSheet.Range($entry.Key).Value2 = $entry.Value
    }
    foreach ($dateCell in 'C5', 'C30') {
      $productSheet.Range($dateCell).Formula = '=DATE(2026,12,4)'
      $productSheet.Range($dateCell).NumberFormat = 'dd/mm/yyyy'
    }
    $productSheet.Range('J20').ClearContents()
    $productSheet.Range('K20').ClearContents()
    $productSheet.Columns.Item('J').ColumnWidth = 38
    $productSheet.Rows.Item(20).RowHeight = 180

    $cell = $productSheet.Range('J20')
    $picture = $null
    try {
      $picture = $productSheet.Shapes.AddPicture($image, $false, $true, 0, 0, -1, -1)
      $picture.Name = 'Evidencia_CT004'
      $picture.LockAspectRatio = -1
      $maximumWidth = [double]$cell.Width - 8
      $maximumHeight = [double]$cell.Height - 8
      if (($picture.Width / $maximumWidth) -gt ($picture.Height / $maximumHeight)) {
        $picture.Width = $maximumWidth
      } else {
        $picture.Height = $maximumHeight
      }
      $picture.Left = [double]$cell.Left + (($cell.Width - $picture.Width) / 2)
      $picture.Top = [double]$cell.Top + (($cell.Height - $picture.Height) / 2)
      $picture.Placement = 1
      $picture.AlternativeText = 'Evidência incorporada do caso CT-004'
    } finally {
      if ($picture) { [void][Runtime.InteropServices.Marshal]::ReleaseComObject($picture) }
      [void][Runtime.InteropServices.Marshal]::ReleaseComObject($cell)
    }
  } finally {
    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($productSheet)
  }

  $workbook.Save()
  $saved = $true
} finally {
  if ($workbook) {
    $workbook.Close($saved)
    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($workbook)
  }
  if ($excel) {
    $excel.Quit()
    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($excel)
  }
  [GC]::Collect()
  [GC]::WaitForPendingFinalizers()
}

if (-not $saved) {
  if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary -Force }
  throw 'Não foi possível salvar a nova aba de produto.'
}

Move-Item -LiteralPath $temporary -Destination $target -Force
Write-Output "Aba de produto adicionada à planilha: $target"
