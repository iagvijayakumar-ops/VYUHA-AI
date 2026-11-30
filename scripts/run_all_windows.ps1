# Windows PowerShell Multi-Process Launcher
# Starts (1) Separate-Process A2A Specialist on Port 9000, (2) FastAPI Backend on Port 8000, and (3) Streamlit UI on Port 8501

Write-Host "Starting Separate-Process A2A Course Evidence Specialist on http://127.0.0.1:9000 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", ".\.venv\Scripts\Activate.ps1; uvicorn specialist_service.server:app --host 127.0.0.1 --port 9000"

Start-Sleep -Seconds 2

Write-Host "Starting FastAPI Main Backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", ".\.venv\Scripts\Activate.ps1; uvicorn app.main:app --host 127.0.0.1 --port 8000"

Start-Sleep -Seconds 2

Write-Host "Starting Streamlit User Interface on http://127.0.0.1:8501 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", ".\.venv\Scripts\Activate.ps1; streamlit run app/ui/streamlit_app.py --server.port 8501"
