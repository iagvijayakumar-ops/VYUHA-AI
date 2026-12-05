# VYUHA-AI
### Intelligent Academic Learning and Assessment Platform

**Smarter Learning. Intelligent Assessment. Better Outcomes.**

---

## 1. Product Overview

**VYUHA-AI** is an intelligent educational platform that uses multiple collaborating AI agents, retrieval-augmented generation (RAG), deterministic workflow orchestration, and evidence verification to help teachers create reliable academic assessments and help students learn more effectively.

Built for college students, faculty, and higher-education institutions, VYUHA-AI bridges the trust gap between automated content generation and academic rigor. Every generated study section, definition, worked example, and assessment question is grounded in uploaded syllabus and course documents, cross-checked by an independent evidence specialist process, audited by an Accuracy Reviewer agent, and held at a faculty approval gate before reaching the student learning portal.

---

## 2. Problem Statement

Higher-education faculty and students face four persistent challenges when adopting AI tools for coursework and assessment:

1. **Time-Consuming Question Paper Preparation**: Faculty spend hours manually drafting balanced multiple-choice questions, distractors, and step-by-step explanations from dense course readings.
2. **Unverified AI Inaccuracies & Hallucinations**: General-purpose LLMs frequently blend unverified external claims into curriculum assessments or invent page numbers when source documents lack coverage.
3. **Lack of Faculty Oversight Over Released Content**: Many AI learning tools expose raw, unreviewed outputs directly to students without a structured review, inline editing, or approval workflow.
4. **Disconnected Student Assessment Feedback**: Students receive quiz scores without traceable references pointing back to the exact page or section heading in their course notes.

---

## 3. The VYUHA-AI Solution

VYUHA-AI replaces fragile single-prompt generation with an audited, multi-agent RAG pipeline:

- **Source-Grounded Vector Retrieval**: Documents (`PDF`, `DOCX`, `TXT`, `Markdown`) are indexed into ChromaDB with preserved `page_number` and `section_title` metadata. A strict similarity threshold (`0.35`) halts generation whenever source evidence is absent.
- **Multi-Agent Collaboration & Self-Correction**: Specialized CrewAI agents—**Content Analyst**, **Quiz Creator**, **Accuracy Reviewer**, and **Study Planner**—collaborate over a 12-node **LangGraph** state machine. If the Accuracy Reviewer detects an unsupported claim or invalid citation, LangGraph automatically routes the item back for revision (up to 2 bounded retries).
- **Separate-Process A2A Evidence Verification**: An independent **Course Evidence Specialist** service runs on port `9000` over the A2A JSON-RPC 2.0 protocol to verify topic support and flag cross-document contradictions without silently picking one version.
- **Authoritative Teacher Approval Gate**: No study guide or quiz is visible to students—or dispatched via n8n email automation—until a faculty member approves it using a PIN-authenticated review gate.
- **Role-Separated Teacher & Student Portals**: Teachers manage subjects, documents, quiz generation, AI review, question banks, and student analytics; students study released materials, practice quizzes, inspect cited explanations, and track mastery over time.

---

## 4. Key Features

### Faculty & Teacher Experience
- **Upload & Index Course Materials**: Upload PDF, DOCX, TXT, or Markdown files or create structured lecture notes directly. Rejects empty, corrupted, or scanned image-only PDFs without extractable text.
- **Configurable Quiz & Study Package Generator**: Select subject, uploaded documents, question count, difficulty level (`Easy`, `Medium`, `Hard`, `Mixed`), question types, and custom faculty instructions.
- **AI Review & Approval Console**: View generated questions, correct answers, cited explanations, Accuracy Reviewer findings, and cross-document contradiction alerts. Approve, reject, regenerate, or edit questions inline.
- **AI Transparency & Processing Center**: Inspect all 7 workflow stages—Document Ingestion, Content Analysis, Knowledge Retrieval, Quiz Generation, Accuracy Verification, A2A Evidence Validation, and Human Approval—backed by real SQLite per-agent execution logs.
- **Approved Question Bank**: Search and filter all faculty-approved questions by difficulty, topic, or citation tag.
- **Student Performance Analytics**: Track real student quiz submissions, completion counts, average scores, and historical attempt breakdowns.

### Student Learning Experience
- **Subject Explorer & Approved Study Materials**: Access only faculty-approved study guides featuring learning objectives, step-by-step procedures, worked examples, and key terminology glossaries with inline `[Source: filename, page/section]` citations.
- **Grounded Socratic Concept Tutor**: Ask concept questions answered strictly from indexed course chunks with verifiable citations.
- **Interactive Practice Quizzes**: Attempt approved quizzes with question navigation palettes; answers and explanations remain hidden until submission.
- **Detailed Results & Learning Progress**: Review graded attempts with question-by-question feedback, source references, score progression charts, and AI-generated spaced-repetition study schedules (`Day 1 → Day 3 → Day 7`).

---

## 5. System Architecture

```text
+-----------------------------------------------------------------------------------+
|                         VYUHA-AI Web Application (React + Tailwind)               |
|   [Public Landing Page]  |  [Demo Role Auth]  |  [Teacher Portal]  |  [Student]   |
+-----------------------------------------+-----------------------------------------+
                                          | REST API (/api/*)
                                          v
+-----------------------------------------------------------------------------------+
|                 Main Orchestration Server (Port 3000 / FastAPI Port 8000)         |
|                                                                                   |
|   1. Document Ingestion & RAG Pipeline (ChromaDB + Page/Section Metadata)         |
|   2. LangGraph 12-Node State Machine (StudyState + Bounded Self-Correction Loop)  |
|   3. CrewAI Multi-Agent System:                                                   |
|      - Agent 1: Content Analyst Agent                                             |
|      - Agent 2: Quiz Creator Agent                                                |
|      - Agent 3: Accuracy Reviewer Agent                                           |
|      - Agent 4: Study Planner & Spaced-Repetition Agent                           |
|   4. Authoritative Teacher Approval Gate & n8n Webhook Automation                 |
+--------------------+-----------------------------------------+--------------------+
                     | JSON-RPC 2.0 (HTTP Port 9000)           | SQLite WAL & Chroma
                     v                                         v
+-----------------------------------------+   +-------------------------------------+
| Separate-Process A2A Specialist Service |   | Persistent Storage Layer (./data/)  |
| - /.well-known/agent.json               |   | - SQLite WAL (./data/app.db)        |
| - POST /a2a/tasks/send                  |   |   (documents, chunks, jobs,         |
| - Cross-Document Contradiction Auditor  |   |    agent_logs, quiz_attempts, n8n)  |
| - Independent OS Process (Distinct PID) |   | - ChromaDB Vector Store (./data/chroma)|
+-----------------------------------------+   +-------------------------------------+
```

See [`docs/architecture.md`](docs/architecture.md) and [`docs/workflow.mmd`](docs/workflow.mmd) for the complete Mermaid workflow diagram.

---

## 6. AI Agent Architecture

| Agent / Service | Role | Core Responsibility & Output Schema |
| :--- | :--- | :--- |
| **Content Analyst Agent** (`CrewAI Agent 1`) | `Course Content Analyst` | Synthesizes `topic_overview`, `learning_objectives`, `topic_outline`, `notes` (with `step_by_step` and `examples`), and `key_terms`. Every item maps to valid `evidence_ids` and exact `citation_tags`. |
| **Course Evidence Specialist** (`Separate-Process A2A`) | `Inter-Process Evidence Auditor` | Runs in a dedicated OS process on port `9000`. Evaluates topic coverage confidence, verifies chunk citations, and detects cross-document policy or factual contradictions. |
| **Quiz Creator Agent** (`CrewAI Agent 2`) | `Assessment and Quiz Designer` | Generates calibrated assessment items (`questions[]`) with plausible MCQ distractors, `correct_answer`, grounded `explanation`, `evidence_ids[]`, and `citation_list[]`. |
| **Accuracy Reviewer Agent** (`CrewAI Agent 3`) | `Evidence & Quality Reviewer` | Audits every note and quiz question against retrieved chunks. Outputs `passed`, `needs_revision` (triggering automatic LangGraph revision up to 2 times), or `human_review_required`. |
| **Study Planner Agent** (`CrewAI Agent 4`) | `Spaced-Repetition Coach` | Builds a 3-phase spaced-repetition schedule (`Day 1`, `Day 3`, `Day 7`) and active-recall flashcards grounded in retrieved course chunks. |

---

## 7. Technology Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4 (Light & Dark Mode), Lucide Icons
- **Backend & Orchestration**: Node.js + Express (`server.ts`) & Python FastAPI (`app/main.py`)
- **Multi-Agent Framework**: CrewAI (`app/agents/crew.py` & `src/server/workflow.ts`)
- **Workflow State Machine**: LangGraph (`app/workflow/graph.py` & `src/server/workflow.ts`)
- **Inter-Agent Protocol**: A2A-1.0 JSON-RPC 2.0 Separate-Process Specialist (`specialist_service/`)
- **Vector RAG & Embeddings**: ChromaDB Persistent Collection (`./data/chroma`), SentenceTransformers (`all-MiniLM-L6-v2`)
- **LLM Support**: Server-side Gemini SDK (`@google/genai`) with deterministic local RAG fallback (`Ollama / llama3.1`)
- **Database**: SQLite with WAL mode (`./data/app.db`)
- **Workflow Automation**: n8n importable workflow (`n8n/workflows/study_material_approval_workflow.json`) + SMTP / Local Spool Email Gate

---

## 8. Installation Instructions

### Prerequisites
- **Node.js** v20+ and `npm`
- **Python** 3.11+ (optional, if running the standalone Python FastAPI + Streamlit stack)

### Quick Start (Full-Stack Web Platform + Separate-Process A2A Server)

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env

# 3. Start the Full-Stack Platform (Port 3000) and Separate-Process A2A Specialist (Port 9000)
npm run dev
```

Open `http://localhost:3000` in your browser.

### Alternative: Python Multi-Process Runtime / Docker Compose

```bash
# Linux / macOS Python Stack
chmod +x scripts/setup_unix.sh scripts/run_all_unix.sh
./scripts/setup_unix.sh
./scripts/run_all_unix.sh

# Windows PowerShell
.\scripts\setup_windows.ps1
.\scripts\run_all_windows.ps1

# Docker Compose
docker compose up --build
```

---

## 9. Environment Configuration

All configuration variables are documented in `.env.example`:

| Variable | Default Value | Description |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | *(Optional)* | Server-side Gemini API key. Falls back to deterministic RAG extraction if omitted. |
| `A2A_SPECIALIST_PORT` | `9000` | Port for the separate-process Course Evidence Specialist service. |
| `SIMILARITY_THRESHOLD` | `0.35` | Minimum cosine similarity required to retrieve a document chunk. |
| `TEACHER_REVIEW_PIN` | `teacher2026` | PIN required to authorize faculty approval, edits, or rejection. |
| `N8N_WEBHOOK_SECRET` | `n8n-demo-secret-2026` | Shared secret validating `X-N8N-Webhook-Secret` on n8n webhook endpoints. |
| `SMTP_HOST` / `SMTP_PORT` | *(Optional)* | Live SMTP configuration; defaults to local test spool with `sent` vs `received_verified` tracking. |

---

## 10. API Documentation

| Method & Endpoint | Description |
| :--- | :--- |
| `GET /api/health` | Returns main application PID, document count, chunk count, and job count. |
| `GET /api/health/services` | Comprehensive health check across Main Backend, Separate A2A Process (Port 9000), ChromaDB RAG, n8n, and Email service. |
| `GET /api/documents` | Lists all uploaded documents and their extracted page/section chunks. |
| `POST /api/documents/upload` | Uploads and indexes a `PDF`, `DOCX`, `TXT`, or `MD` file (or raw text payload) into ChromaDB. |
| `POST /api/documents/:id/index` | Re-indexes a document by ID. |
| `DELETE /api/documents/:id` | Deletes a document and its vector chunks. |
| `POST /api/study/generate` | Executes the 12-node LangGraph & CrewAI study package and quiz generation workflow. |
| `GET /api/study/jobs` | Lists all study generation jobs and their LangGraph states. |
| `GET /api/study/jobs/:job_id/agents` | Returns real per-agent execution audit logs from SQLite (`agent_logs`). |
| `POST /api/study/jobs/:job_id/teacher-decision` | Submits a PIN-verified teacher decision (`approved`, `rejected`, or `revised`). |
| `GET /api/teacher/analytics` | Aggregates real document, job, approved question bank, and student quiz attempt metrics. |
| `GET /api/student/approved-packages` | Returns strictly teacher-approved packages for the Student Dashboard. |
| `POST /api/student/quiz-attempts` | Grades and persists a student quiz submission in SQLite (`quiz_attempts`). |
| `GET /api/student/quiz-attempts` | Lists historical quiz attempts and scores. |
| `POST /api/study/ask` | Grounded Socratic Concept Tutor endpoint backed by RAG citations. |
| `POST /api/automation/n8n/approved-result` | Authoritative backend gate for n8n email delivery (`HTTP 403` if unapproved). |

---

## 11. Demo Credentials

The platform includes a structured role-based demo authentication system on the Login screen:

| Workspace Role | Demo Email | Demo Password | Additional Authorization |
| :--- | :--- | :--- | :--- |
| **Teacher / Faculty** | `teacher@vyuha.ai` | `Teacher@123` | Approval Gate PIN: `teacher2026` |
| **College Student** | `student@vyuha.ai` | `Student@123` | Accesses approved modules & practice quizzes |

*Note: Demo login credentials are provided for interactive product evaluation and role routing.*

---

## 12. Screenshots & Product Walkthrough

1. **Public SaaS Landing Page**: Explains the academic trust gap, 8 core platform capabilities, 8-stage workflow, and 6-layer multi-agent architecture with Light/Dark theme support.
2. **Teacher Dashboard & AI Review Console**: Enables PDF/document ingestion, configurable quiz generation, inline question editing, contradiction inspection, PIN-gated approval, and student analytics.
3. **AI Transparency & Processing Center**: Visualizes all 7 processing stages with live agent logs, execution durations, retry counts, and verified source citations.
4. **Student Learning & Practice Studio**: Provides citation-backed study notes, a Grounded Concept Tutor, interactive practice quizzes, graded explanations, and spaced-repetition progress tracking.

---

## 13. Running Automated Verification Tests

Run the automated end-to-end test suite verifying RAG metadata extraction, separate-process A2A communication, CrewAI handoffs, LangGraph self-correction loops, contradiction escalation, zero-evidence guards, and teacher approval gates:

```bash
npx tsx tests/run_all_tests.ts
```

---

## 14. Security Considerations

- **Server-Side Secret Isolation**: All API keys (`GEMINI_API_KEY`), SMTP credentials, and webhook secrets remain strictly in server-side environment variables and are never exposed to the browser bundle.
- **Upload Validation & Sanitization**: Uploaded filenames are sanitized, file sizes are capped at 15 MB, extensions are restricted to `.pdf`, `.docx`, `.txt`, and `.md`, and binary/corrupted files without extractable text are rejected with `HTTP 422`.
- **Role & Approval Gate Enforcement**: The student API (`/api/student/approved-packages`) queries strictly for `teacher_decision = 'approved' AND workflow_status = 'approved'`. Unapproved or rejected jobs are blocked at the backend level from student access and n8n email dispatch.

---

## 15. Future Roadmap

- **Institutional SSO & OAuth 2.0 / OIDC Integration**: Connect demo role routing to university Google Workspace, Microsoft Entra ID, and SAML 2.0 identity providers.
- **LMS Gradebook Synchronization**: Direct LTI 1.3 export of approved quizzes and student attempt scores to Canvas, Moodle, and Blackboard.
- **OCR Pipeline for Scanned Archival PDFs**: Integrate local Tesseract / Vision OCR for handwritten or scanned legacy course documents.
- **Cohort Item-Response Analytics**: Question-level discrimination index and distractor effectiveness heatmaps across multi-section university cohorts.
