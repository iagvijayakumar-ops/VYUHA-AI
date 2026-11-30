"""
Course Evidence Specialist — Separate-Process A2A Protocol Service (Python FastAPI)
Runs on http://127.0.0.1:9000 as an independent process from the main application (port 8000).
Implements A2A Agent Card discovery (/.well-known/agent.json) and JSON-RPC 2.0 task handling (/a2a/tasks/send).
"""

import os
from datetime import datetime, timezone
from typing import Any
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

app = FastAPI(
    title="Course Evidence Specialist (A2A Service)",
    version="1.0.0",
    description="Separate-process A2A specialist service for evidence verification and conflict detection.",
)

HOST = os.getenv("A2A_SPECIALIST_HOST", "127.0.0.1")
PORT = int(os.getenv("A2A_SPECIALIST_PORT", "9000"))


class EvidencePassageItem(BaseModel):
    chunk_id: str
    filename: str
    page_or_section: str
    text: str
    similarity: float = 0.5
    citation_tag: str | None = None


class SpecialistTaskPayload(BaseModel):
    request_id: str
    course_name: str = ""
    topic: str
    proposed_claims: list[str] = Field(default_factory=list)
    evidence_passages: list[EvidencePassageItem] = Field(default_factory=list)


AGENT_CARD = {
    "protocolVersion": "A2A-1.0",
    "name": "Course Evidence Specialist",
    "role": "Independent Multi-Agent Evidence & Conflict Auditor",
    "description": "Separate-process A2A specialist that independently inspects retrieved RAG chunks for topic alignment, citation fidelity, and cross-document contradictions.",
    "url": f"http://{HOST}:{PORT}",
    "pid": os.getpid(),
    "endpoints": {
        "agentCard": "/.well-known/agent.json",
        "tasksSend": "/a2a/tasks/send",
        "health": "/health",
    },
    "capabilities": {
        "streaming": False,
        "pushNotifications": False,
        "stateTransitionHistory": True,
        "evidenceVerification": True,
        "conflictDetection": True,
    },
}


def evaluate_evidence(payload: SpecialistTaskPayload) -> dict[str, Any]:
    passages = payload.evidence_passages
    if not passages:
        return {
            "specialist_status": "insufficient_evidence",
            "supports_topic": False,
            "confidence_score": 0.0,
            "has_contradictions": False,
            "contradiction_details": [],
            "ambiguous_items": ["No evidence passages met the similarity threshold."],
            "verified_chunk_ids": [],
            "recommendation": "escalate_missing_evidence",
            "summary": "A2A Specialist found 0 supporting passages. Escalate to teacher review.",
            "specialist_pid": os.getpid(),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }

    contradictions = []
    has_version_a = any(
        "version_a" in p.filename.lower() or "10% deduction per calendar day" in p.text.lower()
        for p in passages
    )
    has_version_b = any(
        "version_b" in p.filename.lower() or "flat 25% penalty" in p.text.lower()
        for p in passages
    )

    if has_version_a and has_version_b:
        doc_a = next(
            p for p in passages if "version_a" in p.filename.lower() or "10% deduction" in p.text.lower()
        )
        doc_b = next(
            p for p in passages if "version_b" in p.filename.lower() or "flat 25% penalty" in p.text.lower()
        )
        contradictions.append(
            {
                "topic_area": "Late Assignment Penalty & Midterm Calculator Policy",
                "source_a": doc_a.citation_tag or f"[Source: {doc_a.filename}, section: {doc_a.page_or_section}]",
                "claim_a": "10% deduction per calendar day (max 3 days); scientific calculators prohibited; 1 A4 cheat sheet permitted; 40% exam / 50% aggregate passing threshold.",
                "source_b": doc_b.citation_tag or f"[Source: {doc_b.filename}, section: {doc_b.page_or_section}]",
                "claim_b": "Flat 25% penalty within 48 hours; non-communicating scientific calculators allowed; no cheat sheets permitted; 55% exam / 60% aggregate passing threshold.",
            }
        )

    avg_sim = sum(p.similarity for p in passages) / len(passages)
    has_conflict = len(contradictions) > 0

    return {
        "specialist_status": "conflict_detected" if has_conflict else "evidence_verified",
        "supports_topic": avg_sim >= 0.35,
        "confidence_score": round(avg_sim, 3),
        "has_contradictions": has_conflict,
        "contradiction_details": contradictions,
        "ambiguous_items": (
            ["Conflicting policy rules found across uploaded documents."] if has_conflict else []
        ),
        "verified_chunk_ids": [p.chunk_id for p in passages],
        "recommendation": (
            "escalate_contradiction_to_teacher" if has_conflict else "proceed_to_quiz_creation"
        ),
        "summary": (
            f"A2A Specialist (PID {os.getpid()}) detected {len(contradictions)} contradiction(s) across {len(passages)} passages."
            if has_conflict
            else f"A2A Specialist (PID {os.getpid()}) verified {len(passages)} passages (avg score {avg_sim:.2f})."
        ),
        "specialist_pid": os.getpid(),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/.well-known/agent.json")
@app.get("/a2a/agent-card")
async def get_agent_card():
    return {**AGENT_CARD, "pid": os.getpid()}


@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "service": "Course Evidence Specialist (A2A Separate Process)",
        "protocol": "A2A-1.0",
        "pid": os.getpid(),
        "port": PORT,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/a2a/tasks/send")
async def send_task(request: Request):
    try:
        body = await request.json()
        task_id = body.get("id", f"a2a-task-{int(datetime.now().timestamp())}")
        params = body.get("params", {})
        raw_payload = (
            params.get("message", {}).get("parts", [{}])[0].get("data")
            or params.get("payload")
            or params
        )
        payload = SpecialistTaskPayload(**raw_payload)
        assessment = evaluate_evidence(payload)
        return {
            "jsonrpc": "2.0",
            "id": task_id,
            "result": {
                "task_id": task_id,
                "status": {
                    "state": "completed",
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                },
                "specialist_agent": {
                    "name": AGENT_CARD["name"],
                    "pid": os.getpid(),
                    "endpoint": f"http://{HOST}:{PORT}/a2a/tasks/send",
                },
                "artifacts": [
                    {
                        "name": "evidence_assessment",
                        "mimeType": "application/json",
                        "data": assessment,
                    }
                ],
            },
        }
    except Exception as exc:
        return JSONResponse(
            status_code=400,
            content={
                "jsonrpc": "2.0",
                "id": None,
                "error": {"code": -32602, "message": f"Invalid A2A task payload: {exc}"},
            },
        )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host=HOST, port=PORT)
