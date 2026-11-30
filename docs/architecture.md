# Architecture Overview — ScholarGraph Multi-Agent RAG Studio

## 1. System Topology & Mandatory Technology Integration

| Mandatory Requirement | Concrete Implementation in Repository |
| :--- | :--- |
| **CrewAI Collaboration** | Three distinct collaborating agents (`Content Analyst Agent`, `Quiz Creator Agent`, `Accuracy Reviewer Agent`) with dedicated roles, goals, backstories, tools, and strict structured handoff schemas (`app/agents/` and `src/server/workflow.ts`). |
| **LangGraph Shared State & Routing** | Explicit 12-node state graph (`StudyState`) managing validation, RAG retrieval, A2A specialist verification, bounded correction loops (`max_retries = 2`), conflict/missing-evidence escalation, and persistent SQLite job checkpoints (`app/workflow/` and `src/server/workflow.ts`). |
| **A2A Protocol (Separate Process)** | **Course Evidence Specialist** running as an independent OS process on `http://127.0.0.1:9000` (`specialist_service/server.py` and `specialist_service/a2a_server.ts`). Publishes `/.well-known/agent.json` and accepts JSON-RPC 2.0 `tasks/send` requests at `/a2a/tasks/send`, returning its distinct OS `specialist_pid`. |
| **RAG over Course Documents** | Heading- and page-aware extraction (`PDF` page numbers, `Markdown/DOCX/TXT` section titles), sentence-aligned chunking, vector embeddings stored in persistent ChromaDB (`./data/chroma`) and SQLite (`./data/app.db`), similarity threshold filtering (`0.35`), and expandable `[Source: filename, page/section]` citations. |
| **Teacher Approval Gate** | PIN-authenticated (`TEACHER_REVIEW_PIN`) human-in-the-loop review console allowing teachers to inspect evidence, adjudicate cross-document contradictions, edit notes inline, approve, or reject with comments. |
| **n8n Workflow Automation & Real Email** | Importable workflow (`n8n/workflows/study_material_approval_workflow.json`) with webhook authentication (`X-N8N-Webhook-Secret`), result logging, authoritative backend approval check (`POST /api/automation/n8n/approved-result`), SMTP dispatch, and explicit `sent` vs `received_verified` tracking. |

## 2. Inter-Process A2A Protocol Specification

- **Main Application Process**: Runs on port `8000` (Python FastAPI) / port `3000` (Full-Stack Web Preview).
- **A2A Specialist Process**: Runs as a separate child/daemon process on `http://127.0.0.1:9000`.
- **Discovery Endpoint**: `GET http://127.0.0.1:9000/.well-known/agent.json` returns the A2A-1.0 Agent Card, input schema, and OS `pid`.
- **Task Endpoint**: `POST http://127.0.0.1:9000/a2a/tasks/send` accepts a JSON-RPC 2.0 envelope containing retrieved RAG chunks and returns an `evidence_assessment` artifact flagging whether chunks support the topic or conflict with each other.
