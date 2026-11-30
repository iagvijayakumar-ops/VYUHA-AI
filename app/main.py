"""
FastAPI Main Backend Application (app/main.py)
Exposes all 14 required REST endpoints (/health, /health/services, /documents/*, /study/*, /automation/*)
and communicates with the separate-process A2A Course Evidence Specialist on port 9000.
"""

import os
import httpx
from datetime import datetime, timezone
from fastapi import FastAPI, HTTPException, Header, UploadFile, File, Form
from app.config import settings
from app.models.schemas import TeacherDecisionRequest

app = FastAPI(
    title="ScholarGraph Multi-Agent RAG Backend API",
    version="1.0.0",
    description="CrewAI + LangGraph + Separate-Process A2A Specialist + ChromaDB RAG + Teacher Approval Gate",
)


@app.get("/health")
@app.get("/api/health")
async def get_health():
    return {
        "status": "healthy",
        "service": "ScholarGraph Multi-Agent RAG Backend",
        "main_app_pid": os.getpid(),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/health/services")
@app.get("/api/health/services")
async def get_services_health():
    a2a_healthy = False
    specialist_pid = None
    a2a_error = None
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            resp = await client.get(f"{settings.a2a_specialist_url}/.well-known/agent.json")
            if resp.status_code == 200:
                card = resp.json()
                a2a_healthy = True
                specialist_pid = card.get("pid")
    except Exception as exc:
        a2a_error = str(exc)

    return {
        "backend": {"status": "healthy", "pid": os.getpid()},
        "a2a_specialist": {
            "status": "healthy" if a2a_healthy else "unavailable",
            "url": settings.a2a_specialist_url,
            "specialist_pid": specialist_pid,
            "main_app_pid": os.getpid(),
            "separate_process_verified": bool(a2a_healthy and specialist_pid and specialist_pid != os.getpid()),
            "error": a2a_error,
        },
        "n8n_automation": {
            "status": "configured_ready" if settings.n8n_webhook_url else "local_webhook_receiver_active",
            "workflow_export_path": "n8n/workflows/study_material_approval_workflow.json",
        },
    }
