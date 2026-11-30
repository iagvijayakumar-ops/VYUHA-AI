#!/usr/bin/env bash
set -euo pipefail

echo "1. Checking Python version..."
python3 --version

echo "2. Creating virtual environment (.venv)..."
if [ ! -d ".venv" ]; then
  python3 -m venv .venv
fi

echo "3. Activating virtual environment and installing requirements..."
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt

echo "4. Copying .env.example to .env if needed..."
if [ ! -f ".env" ]; then
  cp .env.example .env
fi

mkdir -p data/uploads data/chroma
echo "Setup complete. Run ./scripts/run_all_unix.sh to launch all services."
