# Course Evidence Specialist — Separate-Process A2A Service

This directory contains the **Course Evidence Specialist**, an independent process implementing the **Agent-to-Agent (A2A) 1.0 protocol**.

## Responsibilities

1. **Agent Card Discovery (`GET /.well-known/agent.json`)**: Publishes A2A protocol metadata, input schema, capabilities, and OS process ID (`pid`).
2. **Task Execution (`POST /a2a/tasks/send`)**: Accepts a JSON-RPC 2.0 A2A task request containing `request_id`, `topic`, and retrieved `evidence_passages`.
3. **Independent Verification & Conflict Detection**:
   - Inspects whether retrieved chunks meet the minimum similarity threshold (`0.35`).
   - Detects conflicting rules or numerical contradictions across distinct source files (e.g., `Fictional_Course_Policy_Version_A.md` vs `Fictional_Course_Policy_Version_B.md`).
   - Returns a structured `evidence_assessment` artifact with its own OS `specialist_pid` to prove inter-process communication.

## Running as a Separate Process

### Python (FastAPI / Uvicorn)
```bash
uvicorn specialist_service.server:app --host 127.0.0.1 --port 9000
```

### Node / TypeScript Runtime (used in live preview container)
```bash
npx tsx specialist_service/a2a_server.ts
```
