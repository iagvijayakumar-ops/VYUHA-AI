# Master Build Prompt --- Assignment 2: Multi-Agent Study Material & Quiz Generator with RAG

> **Selected project:** Study Material and Quiz Generator\
> **Purpose:** Give this entire prompt to Claude Code, Cursor,
> Antigravity, or another coding agent that can inspect and create files
> in your local workspace. The coding agent must build the complete
> project from an empty folder, run it, test it, and document it. Do not
> stop at a plan, scaffold, pseudocode, or mock demo.

------------------------------------------------------------------------

## 1. Your role and mission

Act as a **senior AI application architect, Python backend engineer,
multi-agent systems engineer, RAG engineer, DevOps engineer, and QA
tester**.

Build a complete, working, reproducible application for the following
college assignment:

**Assignment 2 --- Multi Agent Systems with RAG**

The application must create study notes and quizzes from uploaded course
material and a syllabus. It must use all the required technologies and
demonstrate genuine collaboration, coordination, conflict handling, and
human-in-the-loop approval.

Build everything **from zero** in the currently opened/selected project
directory. First inspect the directory. Preserve useful existing files,
but do not assume any application code already exists. If the directory
is empty, initialize the project cleanly.

### Non-negotiable completion rule

Do not merely explain how to build the application. Actually create the
source code, configuration, sample documents, n8n workflow export,
tests, architecture diagram, README, and run instructions. Run the
application and tests where the environment permits. Fix errors rather
than leaving TODOs.

If a credential, external service, or account permission is unavailable,
implement the integration fully with clear configuration instructions
and report exactly what cannot be verified. Never fake a successful
external operation.

------------------------------------------------------------------------

## 2. Selected problem statement

### Study Material and Quiz Generator

Develop an assistant that creates topic-wise study notes, revision
material, and quizzes from uploaded course materials and a syllabus.

The application must contain these three primary agents:

1.  **Content Analyst Agent** --- analyses the syllabus and uploaded
    material, identifies topics and subtopics, retrieves supporting
    passages, and prepares a structured topic outline.
2.  **Quiz Creator Agent** --- uses the outline and retrieved evidence
    to create questions, answer options, correct answers, explanations,
    and difficulty labels.
3.  **Accuracy Reviewer Agent** --- independently checks every generated
    note and quiz item against retrieved source evidence, identifies
    unsupported or ambiguous claims, and requests corrections.

A **Teacher Approval** stage must allow a human to approve, revise, or
reject the final learning package before it is marked as final.

Use a fourth optional **Study Planner Agent** only if it adds real
value. The three required agents must remain distinct and must genuinely
pass structured results to one another.

------------------------------------------------------------------------

## 3. Mandatory technology requirements

Use the following technologies because they are explicitly required by
the assignment.

  Requirement                         Required implementation
  ----------------------------------- ----------------------------------------------------------
  Agent collaboration                 CrewAI
  Workflow routing and shared state   LangGraph
  Specialist in a separate process    A2A protocol
  Workflow automation                 n8n
  Retrieval-Augmented Generation      RAG over uploaded/sample documents
  User interface                      Streamlit (preferred) or Gradio
  Backend                             Python
  Model                               Local LLM or configurable API
  Email                               Real email delivery to a test inbox after human approval
  Version control                     Git-ready GitHub repository

### Architecture rule

Do not replace one required technology with a home-made imitation:

-   CrewAI must orchestrate the collaborating agents.
-   LangGraph must control the workflow and shared state transitions.
-   A2A must make a real request to a specialist service running in a
    separate process. An ordinary Python function call inside the same
    process is **not** an A2A demonstration.
-   n8n must trigger the application, record the outcome, and send the
    human-approved result by email.
-   RAG must retrieve actual passages from indexed documents for each
    user request. Do not simply paste the entire document into a prompt
    and call it RAG.

Use current stable, mutually compatible package versions. Pin
dependencies in `requirements.txt` or `pyproject.toml`. Check actual
installed package APIs and use their current syntax. Do not invent
imports or methods.

------------------------------------------------------------------------

## 4. Expected user experience

Create a clean, practical Streamlit application with these pages or
tabs:

### A. Dashboard

Show: - Project name and short description. - Number of uploaded/indexed
documents. - Number of indexed chunks. - Recent generation jobs. -
Pending teacher approvals. - Approved and rejected learning packages. -
Status of the backend, specialist A2A service, and configured n8n
webhook.

Display service status honestly. A service is not healthy merely because
a configuration value exists.

### B. Upload and manage course material

Allow a student or teacher to: - Upload PDF, DOCX, TXT, and Markdown
files. - Upload a syllabus separately. - See uploaded filenames and
processing status. - Index or re-index documents. - View extracted text
and detected page/section metadata. - Remove a document from the active
collection. - See clear errors for unsupported, empty, corrupted, or
scanned PDFs.

For PDFs, preserve page numbers. For DOCX and Markdown, preserve
heading/section names wherever possible. If a PDF is image-only and OCR
is not configured, clearly state that text could not be extracted; do
not silently index empty content.

### C. Generate learning material

Inputs: - Course or subject name. - Unit/module selection or topic. -
Optional learning level. - Desired summary length. - Number of quiz
questions. - Question types: MCQ, true/false, short answer. -
Difficulty: easy, medium, hard, or mixed. - Optional teacher
instructions.

Outputs: - Topic overview. - Learning objectives. - Topic-wise notes
with clear headings. - Important definitions. - Step-by-step
explanations in simple language. - Examples where supported by the
documents. - Key points for revision. - Quiz questions. - Correct
answers. - Explanations for answers. - Source citations for every
factual note and every quiz answer.

The UI must make it easy to expand a citation and see the source
filename, page number or section, and retrieved passage.

### D. Quiz practice

Allow the user to attempt generated MCQs. Show: - One question at a time
or a readable question list. - Submitted answer. - Correct answer after
submission. - Explanation grounded in the source. - Score and topic-wise
performance.

Do not reveal answers before the student submits if practice mode is
selected.

### E. Teacher review and approval

Create a teacher/reviewer screen showing: - Generated learning
package. - Citations and evidence. - Reviewer findings. - Unsupported or
uncertain items. - Any contradictory source passages. - Revision
history.

The teacher must be able to: - Approve the package. - Edit notes or
questions. - Reject the package with a reason. - Request regeneration or
correction. - Add a teacher comment.

Only a teacher-approved package may be sent as the final email output. A
generated or agent-reviewed package is not automatically
teacher-approved.

For a simple college demonstration, implement a configurable teacher
access mechanism. At minimum, use a teacher review PIN or login secret
stored in environment variables, never hard-coded in source code.
Clearly label this as a demo authentication mechanism, not
production-grade identity management.

------------------------------------------------------------------------

## 5. Required multi-agent design

Implement at least the following three CrewAI agents with separate
roles, goals, backstories, tools, and structured outputs.

### Agent 1 --- Content Analyst

**Role:** Course Content Analyst

**Responsibilities:** - Read the syllabus and identify the requested
unit/topic. - Use the RAG retrieval tool to obtain relevant passages. -
Identify topic boundaries and subtopics. - Build a structured outline. -
Prepare source-grounded notes. - Attach evidence references to each
factual claim. - Identify missing syllabus coverage.

**Must not:** - Invent facts that are not in the retrieved sources. -
Treat model knowledge as course-document evidence. - fabricate page
numbers or section names.

**Expected structured output:** - `course` - `requested_topic` -
`topic_outline` - `learning_objectives` - `notes` - `key_terms` -
`coverage_gaps` - `evidence[]`

### Agent 2 --- Quiz Creator

**Role:** Assessment and Quiz Designer

**Responsibilities:** - Receive the Content Analyst's structured
output. - Use retrieved source evidence, not unsupported model
knowledge. - Generate questions that test the identified learning
objectives. - Ensure questions are unambiguous. - Ensure MCQ distractors
are plausible but not misleading. - Include correct answer and a concise
explanation. - Cite evidence for the correct answer. - Label difficulty
and question type.

**Expected structured output:** - `questions[]` - `question_id` -
`topic` - `question_type` - `difficulty` - `question` - `options[]` when
applicable - `correct_answer` - `explanation` - `evidence_ids[]` -
`citation_list[]` - `question_coverage` - `generation_warnings`

### Agent 3 --- Accuracy Reviewer

**Role:** Evidence and Assessment Quality Reviewer

**Responsibilities:** - Independently inspect the generated notes and
every quiz question. - Verify that each factual statement is supported
by the cited passage. - Check whether the cited passage actually
supports the answer. - Detect unsupported details, invented page
numbers, ambiguous questions, duplicate questions, and answer-key
mistakes. - Detect contradictions between documents. - Return specific
corrections to the relevant agent. - Escalate unresolved problems to the
teacher.

**Expected structured output:** - `review_status`: `passed`,
`needs_revision`, or `human_review_required` - `verified_items[]` -
`unsupported_items[]` - `contradictions[]` - `corrections[]` -
`review_summary` - `human_review_reason`

### Agent handoff requirements

The application must pass actual structured output from one agent to the
next. For example:

`Content Analyst → Quiz Creator → Accuracy Reviewer`

If the reviewer returns `needs_revision`, route the relevant item back
to the responsible agent and run the review again. Set a maximum of two
automatic correction attempts to prevent infinite loops. If the issue
remains unresolved, set the state to `human_review_required`.

Log each agent's: - Name. - Task. - Input summary. - Output summary. -
Start/end time. - Status. - Revision number.

Do not expose hidden chain-of-thought. Store concise task summaries,
evidence, decisions, and structured results only.

------------------------------------------------------------------------

## 6. LangGraph workflow and shared state

Use LangGraph to implement the end-to-end workflow as an explicit state
graph.

Suggested state fields:

``` python
class StudyState(TypedDict, total=False):
    request_id: str
    user_id: str
    course_name: str
    syllabus_document_ids: list[str]
    source_document_ids: list[str]
    requested_topic: str
    generation_settings: dict
    retrieved_passages: list[dict]
    content_analysis: dict
    quiz_package: dict
    reviewer_result: dict
    revision_count: int
    workflow_status: str
    human_review_required: bool
    human_review_reason: str
    teacher_decision: str
    teacher_comment: str
    approved_package: dict
    email_status: dict
    error: str | None
```

Implement a graph with nodes similar to:

1.  `validate_request`
2.  `retrieve_evidence`
3.  `content_analyst`
4.  `a2a_specialist_review`
5.  `quiz_creator`
6.  `accuracy_reviewer`
7.  `route_after_review`
8.  `revise_content_or_quiz`
9.  `await_teacher_approval`
10. `finalize_approved_package`
11. `notify_n8n_or_email`
12. `complete_or_escalate`

Use conditional edges for: - Missing evidence. - Successful review. -
Reviewer correction required. - Maximum revision attempts reached. -
Conflicting source evidence. - Teacher approval/rejection.

The workflow must preserve state between nodes. Add a checkpoint
mechanism or persistent job storage so that a teacher can review a
completed package later instead of keeping the workflow alive in one
browser request.

Create a workflow diagram in Mermaid and include it in the repository.

------------------------------------------------------------------------

## 7. A2A specialist service --- separate process

The assignment requires one specialist to be reached using A2A.
Implement a real specialist service in a separate process.

### Specialist choice

Create a **Course Evidence Specialist** service.

Its responsibilities: - Receive a topic and relevant evidence references
from the main application. - Independently inspect the supplied
evidence. - Identify whether the evidence supports the proposed learning
point. - Flag ambiguous or conflicting evidence. - Return a structured
evidence assessment and recommendation.

### Process separation

Run the A2A specialist as a separate server/process, for example:

-   Main application: `http://127.0.0.1:8000`
-   A2A specialist: `http://127.0.0.1:9000`

Use the A2A protocol and its current supported message/task format.
Implement the actual A2A client call from the main workflow to the
specialist server.

Requirements: - Provide a specialist agent card or discovery metadata
according to the A2A implementation used. - Provide a documented
task/request schema. - Return structured results. - Handle timeout,
unavailable service, malformed response, and remote errors. - Log
request ID, target specialist, status, and response summary. - Include a
test proving the main process contacted the separate specialist
process. - Include a demo script or command that starts both services
separately.

Do not label a normal REST endpoint as A2A unless it actually follows
the A2A protocol and message/task conventions. If the chosen A2A SDK has
changed, consult its current official documentation and document the
exact version and implementation.

------------------------------------------------------------------------

## 8. RAG pipeline --- required for every generation request

Build a real retrieval-augmented generation pipeline over uploaded and
sample course documents.

### Ingestion pipeline

1.  Accept PDF, DOCX, TXT, and Markdown.
2.  Extract text.
3.  Preserve metadata:
    -   `document_id`
    -   `filename`
    -   `file_type`
    -   `page_number` for PDF
    -   `section_title` or heading where available
    -   `chunk_id`
    -   `upload_timestamp`
4.  Split text into meaningful chunks. Avoid splitting in the middle of
    a sentence or heading where practical.
5.  Generate embeddings using a configurable embedding model.
6.  Store chunks and metadata in a persistent vector database.

Use a local-first vector store such as **ChromaDB**. Keep the vector
database path configurable.

### Retrieval

For every learning-material generation request: - Convert the
topic/request into a retrieval query. - Retrieve the top relevant
passages. - Apply a configurable similarity threshold. - Return source
metadata with each passage. - Optionally rerank results if a suitable
lightweight reranker is available. - Pass the retrieved passages to the
agents. - Log which chunks were used.

Do not generate a factual answer when no relevant evidence is found.
Return a clear message such as:

> "I could not find enough supporting information in the uploaded course
> documents to answer this reliably. Please upload the relevant notes or
> ask your teacher to review this topic."

### Citations

Use a consistent citation format:

-   PDF: `[Source: filename.pdf, page 4]`
-   DOCX/Markdown/TXT:
    `[Source: filename.docx, section: Unit 2 — Regular Expressions]`
-   If no page or section can be identified, cite the filename and mark
    the location as unavailable. Never invent a location.

Every factual note section and every quiz question's answer explanation
must include one or more citation IDs. The UI must link citation IDs to
the retrieved evidence passage.

### Evidence validation

Create a verification utility that checks: - Every citation ID exists in
the retrieval result. - The cited document and page/section metadata are
present. - Each question has at least one evidence reference. - The
answer explanation is not missing. - The reviewer has not marked the
item unsupported.

If evidence is missing or contradictory, the workflow must flag it and
request teacher review instead of making up an answer.

------------------------------------------------------------------------

## 9. Demonstration cases that must work

Create reproducible demo data and test cases for all of the following.
These cases are essential to the assignment demonstration.

### Demo 1 --- Normal supported request

Example request:

> "Create simple revision notes and 5 MCQs on regular expressions from
> the uploaded Theory of Computation notes."

Expected: - RAG retrieves relevant passages. - Content Analyst prepares
notes and outline. - A2A Course Evidence Specialist is contacted in a
separate process. - Quiz Creator generates questions from the outline
and evidence. - Accuracy Reviewer verifies citations and answers. -
Teacher can approve the package. - Only after approval can n8n send the
result by email.

### Demo 2 --- Unsupported quiz question is corrected

Create a controlled test where the Quiz Creator initially generates a
question whose answer is not supported by the retrieved documents.

Expected: 1. Accuracy Reviewer identifies the unsupported question. 2.
Reviewer returns the question ID and reason. 3. LangGraph routes the
item back for correction. 4. Quiz Creator replaces or removes the
unsupported question. 5. Accuracy Reviewer checks the revised item. 6.
If still unsupported after the allowed attempts, escalate to teacher
review.

This must be a real workflow branch, not a static message printed for
the demo.

### Demo 3 --- Contradictory documents

Include two sample documents with conflicting statements about a
fictional course rule or syllabus detail. Clearly mark them as fictional
demonstration documents.

Expected: - RAG retrieves both relevant passages. - The system
identifies that the evidence conflicts. - The agents do not silently
choose one version. - The reviewer marks the conflict. - The workflow
requires teacher review and displays both citations.

### Demo 4 --- Missing evidence

Ask a question that is intentionally absent from the uploaded documents.

Example:

> "What is the exact internal assessment grace-mark policy?"

Expected: - Retrieval returns no sufficiently relevant evidence. - The
system refuses to invent a policy. - The user sees the limitation. - The
workflow requests teacher review or asks for the relevant document.

### Demo 5 --- Teacher rejection or revision

Expected: - Teacher opens a pending package. - Teacher edits or rejects
it with a comment. - The decision is stored in the job record. - A
rejected package is not emailed as approved. - A revised package must
pass review and be approved before final email delivery.

### Demo 6 --- A2A service unavailable

Expected: - Stop or temporarily disable the specialist process. - Main
workflow records the A2A timeout/unavailable error. - It must not
pretend the specialist approved the content. - Route to a safe fallback
or human review based on configuration.

------------------------------------------------------------------------

## 10. n8n automation --- required

Create an importable n8n workflow export, for example:

`n8n/workflows/study_material_approval_workflow.json`

The workflow must be usable after import into n8n. Do not provide only
screenshots or a diagram.

### Required automation flow

1.  **Webhook Trigger** receives a generation request or job ID.
2.  **HTTP Request** calls the main application's API to start or
    retrieve the job.
3.  **Log Result** records job ID, status, timestamps, review status,
    and a concise result summary. Use a persistent destination such as a
    database, n8n Data Table, or a documented local logging endpoint.
4.  **Approval gate** ensures only a teacher-approved package can
    proceed. The backend's approval status is authoritative; do not rely
    only on a user-editable webhook field.
5.  **Email node** sends the approved learning package to a configured
    test inbox.
6.  **Delivery verification** checks actual receipt, not merely the
    Email node's green success status.

### Real email requirement

Implement real email sending through SMTP or another supported email
provider. Use environment variables for credentials and recipient
addresses.

For the assignment demonstration: - Send to a test inbox that the
student controls. - Store the message ID, recipient, subject, and
delivery status. - Verify receipt by checking the inbox through an
available mailbox integration/API or by providing a clear manual
verification procedure with a screenshot of the received email. - A
successful n8n send-node status alone is **not** proof of receipt. -
Never claim receipt was verified unless it was actually checked.

If automated inbox verification cannot be configured, implement the send
step and document the exact manual verification procedure. The final
report must distinguish `sent` from `received_verified`.

### n8n security

-   Use a webhook secret or authentication.
-   Validate incoming payloads.
-   Do not expose n8n credentials in the repository.
-   Do not put API keys in exported workflow JSON.
-   Use placeholders or credential references and document how to
    configure them in n8n.

Include a sample webhook request and response in the README.

------------------------------------------------------------------------

## 11. Backend API

Use FastAPI unless there is a strong technical reason not to.

Provide clear, validated API endpoints. At minimum:

  -----------------------------------------------------------------------------------------
  Method                  Endpoint                                  Purpose
  ----------------------- ----------------------------------------- -----------------------
  GET                     `/health`                                 Backend health

  GET                     `/health/services`                        Check A2A and
                                                                    configured integrations

  POST                    `/documents/upload`                       Upload a document

  GET                     `/documents`                              List documents

  POST                    `/documents/{document_id}/index`          Index or re-index a
                                                                    document

  DELETE                  `/documents/{document_id}`                Remove document from
                                                                    active collection

  POST                    `/study/generate`                         Start a study-material
                                                                    job

  GET                     `/study/jobs/{job_id}`                    Get job status and
                                                                    result

  GET                     `/study/jobs/{job_id}/agents`             Get agent execution log

  GET                     `/study/jobs/{job_id}/evidence`           Get retrieved passages

  POST                    `/study/jobs/{job_id}/teacher-decision`   Approve, revise, or
                                                                    reject

  POST                    `/automation/n8n/start`                   n8n-triggered job entry
                                                                    point

  POST                    `/automation/n8n/approved-result`         Return approved result
                                                                    to n8n

  GET                     `/automation/email/{job_id}`              Get email
                                                                    delivery/verification
                                                                    status
  -----------------------------------------------------------------------------------------

Use Pydantic request and response models. Return useful HTTP status
codes and safe error messages. Add request IDs and structured logging.

Do not expose secrets, full environment variables, private file paths,
or stack traces to the UI.

------------------------------------------------------------------------

## 12. Suggested repository structure

You may improve this structure, but keep the code modular and easy for a
student and evaluator to understand.

``` text
study-material-multi-agent/
├── app/
│   ├── main.py
│   ├── config.py
│   ├── api/
│   │   ├── routes_health.py
│   │   ├── routes_documents.py
│   │   ├── routes_study.py
│   │   ├── routes_teacher.py
│   │   └── routes_automation.py
│   ├── agents/
│   │   ├── crew.py
│   │   ├── content_analyst.py
│   │   ├── quiz_creator.py
│   │   ├── accuracy_reviewer.py
│   │   └── tools.py
│   ├── workflow/
│   │   ├── graph.py
│   │   ├── state.py
│   │   └── nodes.py
│   ├── rag/
│   │   ├── ingestion.py
│   │   ├── extractors.py
│   │   ├── chunking.py
│   │   ├── embeddings.py
│   │   ├── vector_store.py
│   │   ├── retrieval.py
│   │   └── citations.py
│   ├── a2a_client/
│   │   └── specialist_client.py
│   ├── services/
│   │   ├── job_service.py
│   │   ├── approval_service.py
│   │   └── email_service.py
│   ├── models/
│   │   ├── schemas.py
│   │   └── database.py
│   └── ui/
│       └── streamlit_app.py
├── specialist_service/
│   ├── server.py
│   ├── agent.py
│   └── README.md
├── sample_documents/
│   ├── syllabus/
│   ├── course_notes/
│   └── conflict_demo/
├── n8n/
│   ├── workflows/
│   │   └── study_material_approval_workflow.json
│   └── README.md
├── tests/
│   ├── test_rag.py
│   ├── test_citations.py
│   ├── test_agents.py
│   ├── test_workflow.py
│   ├── test_a2a_integration.py
│   ├── test_approval.py
│   └── test_api.py
├── docs/
│   ├── architecture.md
│   ├── workflow.mmd
│   ├── demo_script.md
│   └── screenshots/
├── scripts/
│   ├── setup_windows.ps1
│   ├── setup_unix.sh
│   ├── run_all_windows.ps1
│   ├── run_all_unix.sh
│   └── create_demo_data.py
├── data/
│   ├── uploads/
│   └── chroma/
├── .env.example
├── .gitignore
├── Dockerfile
├── docker-compose.yml
├── requirements.txt
├── README.md
└── LICENSE
```

Do not create empty files just to match this tree. Every included module
must have a purpose and usable implementation.

------------------------------------------------------------------------

## 13. Model and configuration strategy

Make the model configurable so the project can run with either a local
model or an API.

### Configuration options

Support a clear configuration such as:

``` env
APP_ENV=development
APP_HOST=127.0.0.1
APP_PORT=8000

LLM_PROVIDER=ollama
LLM_MODEL=llama3.1
LLM_BASE_URL=http://localhost:11434
LLM_API_KEY=

EMBEDDING_PROVIDER=sentence_transformers
EMBEDDING_MODEL=all-MiniLM-L6-v2

VECTOR_STORE=chroma
CHROMA_PATH=./data/chroma
UPLOAD_DIR=./data/uploads
TOP_K=5
SIMILARITY_THRESHOLD=0.35

A2A_SPECIALIST_URL=http://127.0.0.1:9000
A2A_TIMEOUT_SECONDS=20

TEACHER_REVIEW_PIN=change-this-demo-pin
N8N_WEBHOOK_URL=
N8N_WEBHOOK_SECRET=

SMTP_HOST=
SMTP_PORT=587
SMTP_USERNAME=
SMTP_PASSWORD=
SMTP_FROM_EMAIL=
TEST_INBOX_EMAIL=

DATABASE_URL=sqlite:///./data/app.db
```

These are examples, not hard-coded runtime defaults for secrets.
Validate required settings at startup and provide useful messages.

### Local-first recommendation

Prefer a local-first setup: - Ollama for a local LLM, where available. -
Sentence Transformers for embeddings. - ChromaDB for vector storage. -
SQLite for job and approval records.

If the local model is unavailable, show setup instructions and
optionally support an API provider through environment variables. Do not
silently switch to an external paid API.

Keep the model adapter modular so the provider can be changed without
rewriting agents.

------------------------------------------------------------------------

## 14. Data models and persistence

Persist at least: - Documents and metadata. - Indexed chunk metadata. -
Generation jobs. - Agent execution logs. - Retrieved evidence
references. - Generated notes and quizzes. - Reviewer results. - Teacher
decisions and comments. - Revision history. - Email send and
receipt-verification status.

Use SQLite for simple local persistence. Store uploaded files under a
configurable data directory. Store vector embeddings in persistent
ChromaDB storage.

A server restart must not erase teacher decisions or job history. Avoid
keeping important state only in Streamlit session state or Python
globals.

------------------------------------------------------------------------

## 15. Safety, reliability, and quality rules

Implement these rules throughout the application:

1.  **No fabricated citations.** A citation must map to a real retrieved
    chunk.
2.  **No unsupported facts.** If evidence is absent, clearly state the
    limitation.
3.  **No silent conflict resolution.** Show both conflicting passages
    and escalate.
4.  **No automatic approval.** Agents cannot approve their own final
    output.
5.  **No email before approval.** The backend must check teacher
    approval before allowing n8n to send.
6.  **Bounded retries.** Limit automatic correction loops.
7.  **Input validation.** Validate files, file sizes, request fields,
    and webhook payloads.
8.  **Safe file handling.** Prevent path traversal and unsafe filenames.
9.  **Secret management.** Keep credentials in `.env` or n8n
    credentials.
10. **Useful errors.** Report actionable errors without leaking secrets
    or stack traces.
11. **Audit trail.** Record agent decisions, reviewer findings, teacher
    action, and email status.
12. **No fake integrations.** A stub must be clearly labelled as a stub
    and cannot be counted as a completed requirement.

------------------------------------------------------------------------

## 16. Testing requirements

Write automated tests and run them.

At minimum test:

### RAG tests

-   PDF page metadata is preserved.
-   DOCX/Markdown section metadata is preserved where possible.
-   Relevant query retrieves expected chunks.
-   Missing evidence is detected.
-   Citations resolve to actual chunks.

### Agent tests

-   Content Analyst returns the expected schema.
-   Quiz Creator uses evidence IDs.
-   Accuracy Reviewer flags unsupported content.
-   Reviewer can request a correction.

### LangGraph tests

-   Successful generation path.
-   Reviewer correction path.
-   Maximum retry escalation.
-   Contradictory evidence escalation.
-   Missing evidence escalation.
-   Teacher rejection path.
-   Teacher approval path.

### A2A tests

-   Specialist service starts separately.
-   Main application contacts it using A2A.
-   A valid structured response is received.
-   Timeout/unavailable service is handled honestly.

### API and automation tests

-   Upload and indexing endpoints.
-   Generate and retrieve job endpoints.
-   Teacher approval endpoint.
-   n8n webhook authentication.
-   Unapproved job cannot be emailed.
-   Approved job can be passed to n8n.
-   Email status distinguishes sent from receipt verified.

Use mocked LLM responses for deterministic unit tests, but also provide
at least one clearly documented end-to-end test using the configured
real model. Do not pretend a mocked test proves a live LLM or email
integration works.

------------------------------------------------------------------------

## 17. Deployment and run modes

Support both local development and Docker deployment.

### Local run

Provide exact Windows PowerShell commands because the project may be run
on Windows, plus Linux/macOS equivalents.

The instructions should cover: 1. Python version. 2. Creating and
activating a virtual environment. 3. Installing dependencies. 4. Copying
`.env.example` to `.env`. 5. Installing/starting Ollama if selected. 6.
Pulling the configured model. 7. Starting the A2A specialist in its own
terminal/process. 8. Starting the FastAPI backend. 9. Starting
Streamlit. 10. Importing the n8n workflow. 11. Configuring n8n
credentials and webhook URL. 12. Sending a test request. 13. Completing
teacher approval. 14. Verifying the received test email.

Provide separate terminal commands and explain which terminal runs each
process.

### Docker

Create: - A working `Dockerfile`. - A `docker-compose.yml` with the main
application and A2A specialist as separate services. - Persistent
volumes for SQLite/uploads/ChromaDB. - Health checks where practical. -
Environment variable configuration. - Clear port mapping.

Do not assume Docker can automatically provide a local Ollama service.
Document how to connect to an Ollama instance on the host or use a
configured API provider.

### Hosted deployment

Provide a Streamlit-friendly deployment option if practical. Explain any
limitations for a multi-service A2A setup and n8n. Do not claim that a
single Streamlit deployment hosts the separate specialist and n8n unless
it truly does.

------------------------------------------------------------------------

## 18. README and assignment submission requirements

Create a detailed `README.md` that a lecturer can follow without asking
the developer for missing steps.

It must include:

1.  Project title and problem statement.
2.  Features.
3.  Technology stack.
4.  Architecture overview.
5.  Agent roles and responsibilities.
6.  How CrewAI collaboration works.
7.  How LangGraph controls routing and shared state.
8.  How the A2A specialist runs as a separate process.
9.  How RAG ingestion, chunking, embedding, retrieval, and citations
    work.
10. How n8n triggers the application and records results.
11. How human approval gates the final email.
12. Folder structure.
13. Prerequisites.
14. Installation steps.
15. `.env` configuration.
16. How to run every service.
17. How to upload documents and generate notes/quizzes.
18. How a teacher approves, revises, or rejects.
19. How to import and configure the n8n workflow.
20. How to verify the actual received email.
21. Test commands and test results.
22. Demo scenarios and expected outcomes.
23. Docker build/run instructions.
24. Troubleshooting.
25. Security notes and known limitations.
26. Screenshots or placeholders clearly labelled for screenshots that
    still need to be captured.
27. GitHub submission checklist.

Include a `.env.example` containing placeholders only. Ensure `.env`,
credentials, API keys, uploaded private documents, databases, and
generated secrets are ignored by Git.

------------------------------------------------------------------------

## 19. Workflow diagram and demonstration evidence

Create `docs/workflow.mmd` using Mermaid. It must show:

-   User request.
-   Document ingestion and vector indexing.
-   LangGraph workflow state.
-   Content Analyst.
-   RAG retrieval.
-   Separate A2A specialist service.
-   Quiz Creator.
-   Accuracy Reviewer.
-   Revision loop.
-   Missing evidence/conflict escalation.
-   Teacher approval/rejection.
-   n8n trigger/logging.
-   Email sending.
-   Receipt verification.

Create `docs/demo_script.md` with a step-by-step 5--8 minute
presentation plan. The demonstration must visibly prove:

1.  The three agents have distinct responsibilities.
2.  The agents pass results to one another.
3.  RAG citations show source filename and page/section.
4.  A real A2A exchange occurs with the separate specialist process.
5.  The reviewer catches and corrects an unsupported question.
6.  A contradictory or missing-evidence case escalates.
7.  The teacher approves or rejects a package.
8.  n8n records the outcome.
9.  A real email is received in the test inbox, with evidence of
    receipt.

Capture screenshots only when the application is actually running. Do
not fabricate screenshots, logs, agent outputs, or email receipts. If a
screenshot cannot be captured in the current environment, create a
clearly labelled evidence checklist explaining what the student must
capture.

------------------------------------------------------------------------

## 20. Git and repository readiness

Prepare the project for GitHub:

-   Initialize Git only if appropriate and not already initialized.
-   Do not overwrite an existing `.git` directory or change an existing
    remote without permission.
-   Create `.gitignore`.
-   Include `.env.example`.
-   Exclude `.env`, API keys, email credentials, databases, uploads,
    vector-store files, virtual environments, caches, and local logs.
-   Do not commit private college documents unless the user explicitly
    chooses to include them.
-   Add sample fictional/demo documents that are safe to publish.
-   Provide exact commands for committing and pushing to a new GitHub
    repository.
-   Do not invent a GitHub URL or claim that the repository was pushed
    if authentication or network access is unavailable.

------------------------------------------------------------------------

## 21. Implementation approach --- work in phases, but complete all phases

Follow this sequence. After each phase, run the relevant checks and fix
issues before moving on.

### Phase 1 --- Inspect and plan

-   Inspect the current folder and environment.
-   Check Python and available package/runtime versions.
-   Create a concise implementation checklist.
-   Identify any integration that needs credentials.
-   Then begin implementation; do not stop after planning.

### Phase 2 --- Project foundation

-   Create the folder structure.
-   Add configuration and dependency files.
-   Add persistent database models.
-   Add logging and error handling.

### Phase 3 --- RAG

-   Implement document extraction, chunking, embeddings, persistent
    vector storage, retrieval, metadata, and citations.
-   Add sample documents.
-   Test ingestion and retrieval.

### Phase 4 --- Agents

-   Implement the three CrewAI agents and their tools.
-   Define strict Pydantic output schemas.
-   Implement real structured handoffs.
-   Add deterministic test fixtures.

### Phase 5 --- A2A

-   Implement the separate Course Evidence Specialist service.
-   Implement A2A discovery/client communication.
-   Add separate startup commands and integration tests.

### Phase 6 --- LangGraph

-   Implement the state graph, conditional routing, retry limits,
    checkpoints, and escalation.
-   Test every branch.

### Phase 7 --- API and UI

-   Implement FastAPI endpoints.
-   Implement Streamlit UI.
-   Connect the UI to backend APIs rather than duplicating business
    logic inside Streamlit.

### Phase 8 --- Teacher approval and email

-   Implement approval, revision, rejection, and audit records.
-   Implement email delivery.
-   Enforce approval on the backend before email is allowed.

### Phase 9 --- n8n

-   Create and validate the importable workflow JSON.
-   Document credentials and setup.
-   Test the webhook and result logging.
-   Test actual email delivery if credentials are available.

### Phase 10 --- Tests and deployment

-   Run unit, integration, and API tests.
-   Build Docker images if Docker is available.
-   Fix failures.
-   Verify the app starts and the main demo path works.

### Phase 11 --- Documentation and final report

-   Complete README, architecture diagram, demo script, and setup
    scripts.
-   Provide a final completion report with real test results and
    limitations.

------------------------------------------------------------------------

## 22. Coding standards

-   Use readable, beginner-friendly Python.
-   Use type hints for important functions.
-   Use Pydantic schemas for agent outputs and API contracts.
-   Keep modules focused; avoid one giant Python file.
-   Add comments only where they clarify non-obvious logic.
-   Avoid unnecessary abstractions and overengineering.
-   Use asynchronous API calls where appropriate.
-   Add timeouts and retries for network operations.
-   Never swallow exceptions silently.
-   Never use fake placeholder outputs in the real execution path.
-   Make the UI clear and professional, but prioritize correctness and
    demonstrability over decorative design.
-   Ensure commands and paths work on Windows PowerShell as well as
    Linux/macOS where possible.

------------------------------------------------------------------------

## 23. Definition of done

The project is complete only when all applicable items below are true:

-   [ ] Three distinct CrewAI agents are implemented.
-   [ ] Agent outputs are passed between agents in a real workflow.
-   [ ] LangGraph controls the shared state and conditional routing.
-   [ ] A2A specialist runs in a separate process and is contacted using
    A2A.
-   [ ] Documents can be uploaded, extracted, chunked, embedded, and
    indexed.
-   [ ] Every generation request performs retrieval.
-   [ ] Generated notes and quiz answers contain verifiable page/section
    citations.
-   [ ] Unsupported content is corrected or escalated.
-   [ ] Contradictory evidence is displayed and escalated.
-   [ ] Missing evidence is not answered through invention.
-   [ ] Teacher can approve, revise, or reject.
-   [ ] Unapproved output cannot be emailed.
-   [ ] n8n can trigger the application and record the result.
-   [ ] n8n sends the approved result by real email when configured.
-   [ ] Email status distinguishes sent from receipt verified.
-   [ ] Sample documents and reproducible demo cases are included.
-   [ ] Tests exist and have been run; results are reported honestly.
-   [ ] README, workflow diagram, demo guide, `.env.example`, and n8n
    export exist.
-   [ ] Dockerfile and Docker Compose are provided and tested where
    Docker is available.
-   [ ] Secrets and private data are excluded from Git.
-   [ ] The application can be started by following the README.

If any item cannot be completed because of unavailable credentials,
external services, package incompatibility, or environment restrictions,
do not fake it. Implement as much as possible, document the blocker,
provide the exact remaining manual steps, and mark that item as **not
verified**.

------------------------------------------------------------------------

## 24. Final response expected from you, the coding agent

When implementation is finished, provide a concise but complete report
containing:

1.  What was built.
2.  The selected architecture and how each mandatory technology is used.
3.  The exact folder/repository location.
4.  Exact commands to start each process.
5.  Exact URL(s) for the UI, API, API docs, A2A specialist, and n8n
    where applicable.
6.  Tests run and their actual pass/fail results.
7.  Which demo scenarios were successfully demonstrated.
8.  Whether A2A was verified across separate processes.
9.  Whether n8n was imported and tested.
10. Whether the email was sent and whether receipt was independently
    verified.
11. Any incomplete or unverified requirements and why.
12. The exact GitHub push commands.

**Start now by inspecting the current workspace, then build the complete
application. Do not stop at the plan.**
