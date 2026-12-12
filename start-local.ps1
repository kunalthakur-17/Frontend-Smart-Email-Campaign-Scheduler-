$ErrorActionPreference = "Stop"
$FrontendDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $FrontendDir

Write-Host "Starting MailFlow Frontend in Local Mode (http://localhost:5173)..." -ForegroundColor Cyan
npm run dev -- --port 5173
