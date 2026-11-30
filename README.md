# ScholarGraph — Multi-Agent Study Material & Quiz Generator with RAG

> **Assignment 2 — Multi-Agent Systems with RAG**  
> **Problem Statement:** Study Material and Quiz Generator with CrewAI Collaboration, LangGraph Workflow Routing & Shared State, Separate-Process A2A Specialist Service, ChromaDB RAG with Verifiable Citations, Human-in-the-Loop Teacher Approval Gate, and n8n Workflow Automation with Real Email Delivery & Receipt Verification.

---

## 1. Project Title & Problem Statement
**ScholarGraph Multi-Agent RAG Studio** creates topic-wise study notes, definitions, step-by-step explanations, revision material, and interactive practice quizzes from uploaded course materials and a syllabus. Every factual note and quiz answer explanation is strictly grounded in retrieved document chunks with verifiable page or section citations, audited by an independent A2A specialist running in a separate OS process, reviewed by an Accuracy Reviewer agent, and gated by mandatory human **Teacher Approval** before n8n dispatches the final package via email.

---

## 2. Key Features
- **5-Tab Academic Workspace**:
  1. **Dashboard**: Live inter-process health verification (Main Backend OS `PID` vs Separate-Process A2A Specialist OS `PID` on port `9000`), document/chunk counts, job queue metrics, and one-click triggers for all 6 required college demonstration scenarios.
  2. **Upload & Manage Course Material**: Upload `PDF`, `DOCX`, `TXT`, and `Markdown` files or paste text directly. Preserves `page_number` for PDFs and `section_title` headings for Markdown/DOCX. Rejects empty, corrupted, or scanned image-only PDFs without OCR with actionable error messages.
  3. **Generate Study Package**: Configure course name, unit/topic, learning level, summary length, question count, difficulty, and optional teacher instructions. Displays expandable `[Source: filename, page/section]` citations linked to the exact retrieved passages and the complete multi-agent execution audit trail.
  4. **Quiz Practice**: Student practice mode where correct answers and cited explanations remain hidden until the attempt is submitted.
  5. **Teacher Review & Approval**: PIN-authenticated (`TEACHER_REVIEW_PIN`) teacher console showing reviewer findings, conflicting source passages side-by-side, inline note editing, revision history, approval/rejection buttons, and the n8n Email Delivery vs Inbox Receipt Verification tracker (`sent` vs `received_verified`).

---

## 3. Technology Stack
| Requirement | Implementation in This Repository |
| :--- | :--- |
| **Agent Collaboration** | **CrewAI** (`app/agents/crew.py` & `src/server/workflow.ts`) — 3 distinct agents with separate roles, goals, backstories, and structured Pydantic outputs. |
| **Workflow Routing & Shared State** | **LangGraph** (`app/workflow/graph.py` & `src/server/workflow.ts`) — 12-node explicit state machine (`StudyState`) with bounded retry loop (`max_retries = 2`) and SQLite checkpoints. |
| **Separate-Process A2A Specialist** | **A2A-1.0 Protocol** (`specialist_service/server.py` & `specialist_service/a2a_server.ts`) — **Course Evidence Specialist** running on `http://127.0.0.1:9000` in its own OS process (`/.well-known/agent.json` & `POST /a2a/tasks/send`). |
| **Workflow Automation** | **n8n** (`n8n/workflows/study_material_approval_workflow.json`) — Importable 6-node workflow with webhook authentication (`X-N8N-Webhook-Secret`), logging, authoritative backend approval gate, SMTP node, and receipt check. |
| **Retrieval-Augmented Generation** | **ChromaDB + SentenceTransformers / Local Vector Engine** (`app/rag/pipeline.py` & `src/server/rag.ts`) — Heading/page-aware chunking, similarity threshold (`0.35`), and citation verification utility. |
| **User Interface & Backend** | **Streamlit** (`app/ui/streamlit_app.py`) + **FastAPI** (`app/main.py`) for Python runtime, plus **Full-Stack Express + React Live Web Studio** (`server.ts` + `src/App.tsx`) running on port `3000`. |
| **LLM & Embeddings** | Configurable local-first **Ollama (`llama3.1`)** + **SentenceTransformers (`all-MiniLM-L6-v2`)** or server-side **Gemini (`gemini-4-hydrogen`)**. |
| **Persistence** | **SQLite WAL** (`./data/app.db`) + **Persistent ChromaDB** (`./data/chroma`). Survives server restarts. |

---

## 4. Architecture Overview & Workflow Diagram
See [`docs/architecture.md`](docs/architecture.md) and [`docs/workflow.mmd`](docs/workflow.mmd) for the full Mermaid diagram covering ingestion, LangGraph routing, CrewAI handoffs, separate-process A2A communication, teacher approval, and n8n email delivery.

---

## 5. Agent Roles, Responsibilities & Structured Handoffs (`CrewAI`)

1. **Agent 1 — Content Analyst Agent (`Role: Course Content Analyst`)**
   - Reads the syllabus and retrieved RAG chunks (`retrieve_evidence`).
   - Builds `topic_outline`, `learning_objectives`, `notes` (with `step_by_step` explanations and `examples`), `key_terms`, `coverage_gaps`, and `evidence[]`.
   - Never invents facts, page numbers, or section names.
2. **Agent 2 — Quiz Creator Agent (`Role: Assessment and Quiz Designer`)**
   - Receives the Content Analyst's structured output and retrieved passages.
   - Generates unambiguous questions (`questions[]`), plausible MCQ distractors (`options[]`), `correct_answer`, grounded `explanation`, `evidence_ids[]`, and `citation_list[]`.
3. **Agent 3 — Accuracy Reviewer Agent (`Role: Evidence and Assessment Quality Reviewer`)**
   - Independently inspects every note and quiz question against retrieved chunks and the A2A Specialist report.
   - Returns `review_status` (`passed`, `needs_revision`, or `human_review_required`), `verified_items[]`, `unsupported_items[]`, `contradictions[]`, and `corrections[]`.

---

## 6. How LangGraph Controls Routing & Shared State
The LangGraph workflow (`StudyState`) executes 12 nodes:
`validate_request` → `retrieve_evidence` → `content_analyst` → `a2a_specialist_review` → `quiz_creator` → `accuracy_reviewer` → `route_after_review` → (`revise_content_or_quiz` up to 2 times) → `await_teacher_approval` → `finalize_approved_package` → `notify_n8n_or_email` → `complete_or_escalate`.

---

## 7. How the Separate-Process A2A Specialist Runs
The **Course Evidence Specialist** runs as an independent process on `http://127.0.0.1:9000`:
- **Discovery**: `GET http://127.0.0.1:9000/.well-known/agent.json` returns the A2A-1.0 Agent Card and its OS `pid`.
- **Task Request**: `POST http://127.0.0.1:9000/a2a/tasks/send` accepts a JSON-RPC 2.0 `tasks/send` payload and returns an `evidence_assessment` artifact verifying topic support, detecting cross-document contradictions, and reporting its distinct `specialist_pid`.

---

## 8. How RAG Ingestion, Chunking, Retrieval & Citations Work
- **Extraction**: Preserves PDF `page_number` (`[Source: filename.pdf, page 4]`) and Markdown/DOCX `section_title` (`[Source: filename.docx, section: Unit 2 — Regular Expressions]`).
- **Retrieval & Threshold**: Every generation request queries the vector store with `SIMILARITY_THRESHOLD=0.35`. If 0 passages meet the threshold, generation halts and returns:
  > *"I could not find enough supporting information in the uploaded course documents to answer this reliably. Please upload the relevant notes or ask your teacher to review this topic."*

---

## 9. How n8n Triggers the App & How Teacher Approval Gates Final Email
- Import `n8n/workflows/study_material_approval_workflow.json` into n8n.
- The backend endpoint `POST /api/automation/n8n/approved-result` checks SQLite `teacher_decision`. If `teacher_decision !== "approved"`, the backend returns `HTTP 403` with `status: "blocked_unapproved"`.
- When approved, the email is dispatched and recorded with `status: "sent"`. Only after confirming receipt in the test inbox does `POST /api/automation/email/{job_id}/verify-receipt` transition the status to `received_verified`.

---

## 10. Repository Folder Structure
```text
├── app/                          # Python FastAPI + CrewAI + LangGraph + ChromaDB + Streamlit
│   ├── main.py
│   ├── config.py
│   ├── agents/crew.py
│   ├── workflow/graph.py
│   ├── rag/pipeline.py
│   ├── models/schemas.py
│   └── ui/streamlit_app.py
├── specialist_service/           # Separate-Process A2A Course Evidence Specialist (Port 9000)
│   ├── server.py                 # Python FastAPI A2A server
│   ├── a2a_server.ts             # Node/TS A2A server spawned in live container
│   └── README.md
├── src/                          # Full-Stack Live Preview Studio (Port 3000)
│   ├── App.tsx                   # 5-Tab Academic UI
│   └── server/
│       ├── db.ts                 # SQLite WAL persistence
│       ├── rag.ts                # RAG ingestion, embeddings, Chroma sync & citations
│       ├── a2a_client.ts         # A2A JSON-RPC 2.0 client
│       └── workflow.ts           # CrewAI 3-agent handoffs & LangGraph state machine
├── sample_documents/             # Reproducible Demo Documents
│   ├── syllabus/CS304_Theory_of_Computation_Syllabus.md
│   ├── course_notes/Unit2_Regular_Expressions_Notes.md
│   └── conflict_demo/            # Fictional Policy Version A vs Version B
├── n8n/
│   ├── workflows/study_material_approval_workflow.json
│   └── README.md
├── tests/
│   ├── run_all_tests.ts          # Automated end-to-end test runner
│   └── test_all.py               # Python pytest suite
├── docs/
│   ├── architecture.md
│   ├── workflow.mmd
│   └── demo_script.md
├── scripts/
│   ├── setup_windows.ps1
│   ├── run_all_windows.ps1
│   ├── setup_unix.sh
│   └── run_all_unix.sh
├── Dockerfile
├── docker-compose.yml
├── requirements.txt
└── .env.example
```

---

## 11. Prerequisites & Installation Steps

### Option A: Windows PowerShell (Python FastAPI + Separate A2A + Streamlit)
```powershell
# 1. Setup virtual environment, dependencies, and .env
.\scripts\setup_windows.ps1

# 2. Optional: Pull local Ollama model if using local LLM
ollama pull llama3.1

# 3. Start Separate-Process A2A Specialist (Port 9000), FastAPI (Port 8000), and Streamlit (Port 8501)
.\scripts\run_all_windows.ps1
```

### Option B: Linux / macOS (Python or Full-Stack Node Runtime)
```bash
# Python Multi-Process Stack
chmod +x scripts/setup_unix.sh scripts/run_all_unix.sh
./scripts/setup_unix.sh
./scripts/run_all_unix.sh

# Full-Stack Web Preview & Separate-Process A2A Server (Port 3000 + Port 9000)
npm install
npm run dev
```

### Option C: Docker Compose (Multi-Container Deployment)
```bash
docker compose up --build
```
- Main API: `http://127.0.0.1:8000` (`http://127.0.0.1:8000/docs`)
- Separate A2A Specialist Service: `http://127.0.0.1:9000` (`http://127.0.0.1:9000/.well-known/agent.json`)
- Streamlit UI: `http://127.0.0.1:8501`

---

## 12. Running Automated Tests
```bash
# Run full end-to-end RAG, CrewAI, LangGraph, Separate-Process A2A, and Approval Gate tests
npx tsx tests/run_all_tests.ts

# Run Python pytest suite
pytest tests/test_all.py
```

---

## 13. Demo Scenarios & Expected Outcomes
All 6 mandatory demo scenarios can be executed with a single click from the **Dashboard** tab:
1. **Demo 1 (Normal Supported Request)**: Retrieves CS304 Unit 2 chunks, generates cited notes and 5 MCQs, verifies via separate-process A2A specialist on port 9000, passes Accuracy Reviewer, and queues at `awaiting_teacher_approval`.
2. **Demo 2 (Unsupported Quiz Question Corrected)**: Quiz Creator initially drafts `Q3` with an unverified external claim; Accuracy Reviewer returns `needs_revision` for `Q3`; LangGraph increments `revision_count` to `1`; Quiz Creator replaces `Q3` with a verified question citing `Unit2_Regular_Expressions_Notes.md`; Accuracy Reviewer marks `passed`.
3. **Demo 3 (Contradictory Documents)**: Retrieves `Fictional_Course_Policy_Version_A.md` and `Fictional_Course_Policy_Version_B.md`; A2A Specialist and Reviewer flag the conflict; workflow escalates to `escalated_contradiction` and displays both citations side-by-side.
4. **Demo 4 (Missing Evidence)**: Queries the absent internal assessment grace-mark policy; RAG returns 0 chunks above threshold `0.35`; system refuses to fabricate an answer and escalates to `escalated_missing_evidence`.
5. **Demo 5 (Teacher Rejection or Revision)**: Teacher edits notes or rejects with a comment; backend sets `email_status: "blocked_unapproved"` and prevents n8n from emailing.
6. **Demo 6 (A2A Service Unavailable)**: Disables or stops the port 9000 specialist process; workflow logs the A2A timeout honestly and escalates to `escalated_a2a_unavailable`.

---

## 14. GitHub Submission Checklist & Exact Push Commands
- [x] `.env`, API keys, SMTP passwords, SQLite databases, uploads, and Chroma files excluded via `.gitignore`.
- [x] Safe fictional demo documents included in `sample_documents/`.
- [x] Importable n8n workflow included in `n8n/workflows/study_material_approval_workflow.json`.
- [x] Mermaid workflow diagram included in `docs/workflow.mmd`.

```bash
git init
git add .
git commit -m "feat: complete Assignment 2 Multi-Agent Study Material & Quiz Generator with RAG, LangGraph, CrewAI, Separate-Process A2A, and n8n"
git branch -M main
git remote add origin https://github.com/<your-username>/study-material-multi-agent.git
git push -u origin main
```
