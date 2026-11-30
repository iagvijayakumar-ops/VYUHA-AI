#!/usr/bin/env bash
set -euo pipefail

source .venv/bin/activate

echo "1. Starting Separate-Process A2A Specialist on http://127.0.0.1:9000 ..."
uvicorn specialist_service.server:app --host 127.0.0.1 --port 9000 &
A2A_PID=$!

sleep 2

echo "2. Starting FastAPI Main Backend on http://127.0.0.1:8000 ..."
uvicorn app.main:app --host 127.0.0.1 --port 8000 &
API_PID=$!

sleep 2

echo "3. Starting Streamlit UI on http://127.0.0.1:8501 ..."
trap "kill $A2A_PID $API_PID 2>/dev/null || true" EXIT
streamlit run app/ui/streamlit_app.py --server.port 8501
