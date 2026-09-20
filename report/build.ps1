# build.ps1 — Παράγει το PDF από το report.html
#
# Προαπαιτούμενο (μία φορά):
#   winget install wkhtmltopdf.wkhtmltopdf
# Εκτέλεση:
#   .\build.ps1

$wk = "C:\Program Files\wkhtmltopdf\bin\wkhtmltopdf.exe"

if (-not (Test-Path $wk)) {
  Write-Host "Δεν βρέθηκε το wkhtmltopdf στο $wk" -ForegroundColor Red
  Write-Host "Εγκατάσταση: winget install wkhtmltopdf.wkhtmltopdf" -ForegroundColor Yellow
  exit 1
}

& $wk `
  --enable-local-file-access `
  --page-size A4 `
  --margin-top 18mm --margin-bottom 16mm `
  --margin-left 16mm --margin-right 16mm `
  --encoding utf-8 `
  "report.html" "TEDI-2026-Τεκμηρίωση.pdf"

if ($LASTEXITCODE -eq 0) {
  Write-Host "OK -> TEDI-2026-Τεκμηρίωση.pdf" -ForegroundColor Green
} else {
  Write-Host "Η παραγωγή απέτυχε (κωδικός $LASTEXITCODE)" -ForegroundColor Red
}
