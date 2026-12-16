param([string]$BackendUrl = 'http://192.168.1.170:8081')
$ErrorActionPreference = 'Stop'
$uri = $null
if (-not [Uri]::TryCreate($BackendUrl, [UriKind]::Absolute, [ref]$uri) -or $uri.Scheme -notin @('http','https') -or $uri.AbsolutePath -ne '/' -or $uri.UserInfo -or $uri.Query -or $uri.Fragment) {
    throw 'BackendUrl must be a server origin such as http://192.168.1.170:8081'
}
$previousDirectory = Get-Location
$previousTarget = $env:GOC_BACKEND_TARGET
try {
    Set-Location (Split-Path $PSScriptRoot -Parent)
    if (-not (Test-Path 'node_modules')) { throw 'Run npm ci inside frontend first.' }
    $env:GOC_BACKEND_TARGET = $BackendUrl.TrimEnd('/')
    Write-Host "Frontend: http://localhost:5174 -> Backend: $env:GOC_BACKEND_TARGET" -ForegroundColor Cyan
    Write-Host 'Open localhost:5174 on this computer. No certificate bypass or browser security flags are needed.'
    & npm.cmd run dev -- --config vite.local-client.config.js --host 127.0.0.1 --port 5174 --strictPort
} finally {
    $env:GOC_BACKEND_TARGET = $previousTarget
    Set-Location $previousDirectory
}
