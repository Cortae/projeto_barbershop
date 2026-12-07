param(
  [string]$WorkbookPath = (Join-Path $PSScriptRoot '..\Teste UAT - Entregavel PI - Sprint 3.xlsx'),
  [string]$EvidenceDirectory = (Join-Path $PSScriptRoot '..\evidencias-uat\automatizados')
)

$ErrorActionPreference = 'Stop'
$workspace = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$target = [System.IO.Path]::GetFullPath($WorkbookPath)
$evidenceRoot = [System.IO.Path]::GetFullPath($EvidenceDirectory)
$temporary = [System.IO.Path]::Combine(
  [System.IO.Path]::GetDirectoryName($target),
  ([System.IO.Path]::GetFileNameWithoutExtension($target) + '.evidencias.tmp.xlsx')
)

foreach ($path in $target, $evidenceRoot, $temporary) {
  if (-not $path.StartsWith($workspace, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw "Caminho resolvido fora do workspace: $path"
  }
}
if (-not (Test-Path -LiteralPath $target -PathType Leaf)) {
  throw "Planilha não encontrada: $target"
}

$evidences = @(
  @{ Sheet = 1; Cell = 'J20'; Name = 'Evidencia_CT001'; File = 'CT-001-cadastro-cliente-automatizado.png' },
  @{ Sheet = 2; Cell = 'J20'; Name = 'Evidencia_CT002'; File = 'CT-002-cadastro-agendamento-automatizado.png' },
  @{ Sheet = 2; Cell = 'J21'; Name = 'Evidencia_CT003'; File = 'CT-003-consulta-agenda-automatizado.png' },
  @{ Sheet = 3; Cell = 'J20'; Name = 'Evidencia_CT004'; File = 'CT-004-cadastro-produto-automatizado.png' }
)
foreach ($evidence in $evidences) {
  $image = Join-Path $evidenceRoot $evidence.File
  if (-not (Test-Path -LiteralPath $image -PathType Leaf)) {
    throw "Evidência não encontrada: $image"
  }
  $evidence.Image = $image
}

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

  foreach ($sheetNumber in 1, 2, 3) {
    $sheet = $workbook.Worksheets.Item($sheetNumber)
    try {
      $sheet.Columns.Item('J').ColumnWidth = 38
      foreach ($row in 20, 21) {
        if ($sheetNumber -in 1, 3 -and $row -eq 21) { continue }
        $sheet.Rows.Item($row).RowHeight = 180
        $sheet.Range("J$row").ClearContents()
        $sheet.Range("K$row").ClearContents()
      }
      for ($index = $sheet.Shapes.Count; $index -ge 1; $index--) {
        $shape = $sheet.Shapes.Item($index)
        if ($shape.Name -like 'Evidencia_CT*') { $shape.Delete() }
        [void][Runtime.InteropServices.Marshal]::ReleaseComObject($shape)
      }
    } finally {
      [void][Runtime.InteropServices.Marshal]::ReleaseComObject($sheet)
    }
  }

  foreach ($evidence in $evidences) {
    $sheet = $workbook.Worksheets.Item($evidence.Sheet)
    $cell = $sheet.Range($evidence.Cell)
    $shape = $null
    try {
      $shape = $sheet.Shapes.AddPicture($evidence.Image, $false, $true, 0, 0, -1, -1)
      $shape.Name = $evidence.Name
      $shape.LockAspectRatio = -1
      $maximumWidth = [double]$cell.Width - 8
      $maximumHeight = [double]$cell.Height - 8
      if (($shape.Width / $maximumWidth) -gt ($shape.Height / $maximumHeight)) {
        $shape.Width = $maximumWidth
      } else {
        $shape.Height = $maximumHeight
      }
      $shape.Left = [double]$cell.Left + (($cell.Width - $shape.Width) / 2)
      $shape.Top = [double]$cell.Top + (($cell.Height - $shape.Height) / 2)
      $shape.Placement = 1
      $shape.AlternativeText = "Evidência incorporada do caso $($evidence.Name.Replace('Evidencia_', ''))"
    } finally {
      if ($shape) { [void][Runtime.InteropServices.Marshal]::ReleaseComObject($shape) }
      [void][Runtime.InteropServices.Marshal]::ReleaseComObject($cell)
      [void][Runtime.InteropServices.Marshal]::ReleaseComObject($sheet)
    }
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
  throw 'Não foi possível salvar a planilha com as evidências incorporadas.'
}

Move-Item -LiteralPath $temporary -Destination $target -Force
Write-Output "Evidências incorporadas na planilha: $target"
