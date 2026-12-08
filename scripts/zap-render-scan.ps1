param(
    [string]$Target = 'https://fafcare.onrender.com'
)

$ErrorActionPreference = 'Stop'
$uri = $null
if (-not [Uri]::TryCreate($Target, [UriKind]::Absolute, [ref]$uri) -or
    $uri.Scheme -ne 'https' -or $uri.UserInfo -or $uri.Query -or $uri.Fragment -or
    $uri.AbsolutePath -ne '/') {
    throw 'Target must be an authorized HTTPS origin without credentials or a path.'
}

$reportsPath = Join-Path (Split-Path -Parent $PSScriptRoot) 'reports'
New-Item -ItemType Directory -Force -Path $reportsPath | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
$prefix = "zap-render-baseline-$stamp"
$html = "$prefix.html"
$json = "$prefix.json"
$pdf = "$prefix.pdf"
foreach ($file in @($html, $json, $pdf)) {
    if (Test-Path -LiteralPath (Join-Path $reportsPath $file)) {
        throw "Report already exists: $file"
    }
}

docker run --rm -v "${reportsPath}:/zap/wrk:rw" ghcr.io/zaproxy/zaproxy:stable `
    zap-baseline.py -t $uri.AbsoluteUri -m 1 -T 5 -r $html -J $json
$zapExit = $LASTEXITCODE
if ($zapExit -notin @(0, 1, 2)) {
    throw "ZAP failed with exit code $zapExit."
}
if (-not (Test-Path -LiteralPath (Join-Path $reportsPath $html)) -or
    -not (Test-Path -LiteralPath (Join-Path $reportsPath $json))) {
    throw 'ZAP did not create both HTML and JSON reports.'
}

docker run --rm -v "${reportsPath}:/data:rw" pandoc/extra:latest `
    "/data/$html" -o "/data/$pdf" --pdf-engine=xelatex `
    -V geometry:margin=0.75in -V variable=subparagraph --variable urlcolor=blue `
    --pdf-engine-opt=-halt-on-error --pdf-engine-opt=-interaction=batchmode --wrap=preserve
if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath (Join-Path $reportsPath $pdf))) {
    throw 'PDF conversion failed; HTML and JSON reports are available in reports.'
}

Write-Host "HTML: $(Join-Path $reportsPath $html)"
Write-Host "JSON: $(Join-Path $reportsPath $json)"
Write-Host "PDF:  $(Join-Path $reportsPath $pdf)"
Write-Host "ZAP exit code: $zapExit (1 = failures, 2 = warnings)"
exit $zapExit
