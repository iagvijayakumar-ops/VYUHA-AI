# Windows PowerShell Setup Script — Assignment 2 Multi-Agent Study Assistant
$ErrorActionPreference = "Stop"

Write-Host "1. Checking Python version..." -ForegroundColor Cyan
python --version

Write-Host "2. Creating Python virtual environment (.venv)..." -ForegroundColor Cyan
if (-Not (Test-Path ".venv")) {
    python -m venv .venv
}

Write-Host "3. Activating virtual environment and installing dependencies..." -ForegroundColor Cyan
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt

Write-Host "4. Initializing .env from .env.example if missing..." -ForegroundColor Cyan
if (-Not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "Created .env from .env.example. Update TEACHER_REVIEW_PIN and SMTP settings as needed." -ForegroundColor Yellow
}

Write-Host "5. Ensuring data directories exist..." -ForegroundColor Cyan
New-Item -ItemType Directory -Force -Path "data\uploads", "data\chroma" | Out-Null

Write-Host "Setup complete! Use .\scripts\run_all_windows.ps1 to start the A2A specialist, FastAPI backend, and Streamlit UI." -ForegroundColor Green
