$ErrorActionPreference = "Stop"
$FrontendDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $FrontendDir

Write-Host "Checking Docker daemon..." -ForegroundColor Cyan
docker info --format "{{.ServerVersion}}" | Out-Null

Write-Host "Starting MailFlow Frontend via Docker..." -ForegroundColor Green
docker compose up --build
