# Пересчёт оглавления в собранной пояснительной записке.
#
# Номера страниц знает только Word, поэтому сборщик ставит в «Содержание» поле
# оглавления, а этот сценарий открывает документ, обновляет поле и приводит
# стили оглавления к требованиям методички: Times New Roman 14, чёрный,
# интервал 1,5, одноуровневый список, номера страниц по правому краю.
#
# Запуск:  pwsh -File "Сборка/Обновить-оглавление.ps1" "Диплом/Готовое/Пояснительная записка.docx"

param([Parameter(Mandatory = $true)][string]$Path)

$full = (Resolve-Path $Path).Path
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$doc = $word.Documents.Open($full)

if ($doc.TablesOfContents.Count -eq 0) {
    $doc.Close(0); $word.Quit()
    throw "В документе нет поля оглавления: $full"
}

$TOC_STYLES = -20, -21, -22        # wdStyleTOC1…TOC3
$LEFT = 0                          # wdAlignParagraphLeft
$SINGLE = 1                        # wdLineSpace1pt5 задаётся через LineSpacingRule = 1

foreach ($id in $TOC_STYLES) {
    $style = $doc.Styles($id)
    $style.Font.Name = "Times New Roman"
    $style.Font.Size = 14
    $style.Font.Color = 0
    $style.ParagraphFormat.Alignment = $LEFT
    $style.ParagraphFormat.LeftIndent = 0
    $style.ParagraphFormat.FirstLineIndent = 0
    $style.ParagraphFormat.SpaceBefore = 0
    $style.ParagraphFormat.SpaceAfter = 0
    $style.ParagraphFormat.LineSpacingRule = $SINGLE
}

$doc.TablesOfContents.Item(1).Update()
$doc.Repaginate()
Write-Output ("страниц: " + $doc.ComputeStatistics(2))
$doc.Save()
$doc.Close(0)
$word.Quit()
