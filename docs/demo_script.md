# 5–8 Minute Live Demonstration Script — Assignment 2: Multi-Agent Study Material & Quiz Generator with RAG

Use this step-by-step script during your lecturer evaluation to prove all 9 mandatory rubric criteria in 5 to 8 minutes.

---

## Minute 0:00 – 1:00 | 1. Separate-Process A2A Verification & RAG Collection
1. Open the **Dashboard** tab.
2. Point out the **Live System & Inter-Process Service Verification** bar:
   - Show that **Main Backend API** has its own OS `PID` and **A2A Specialist Server (`http://127.0.0.1:9000`)** has a **different OS `PID`**, proving genuine inter-process communication.
3. Switch to the **Course Material** tab:
   - Expand `CS304_Theory_of_Computation_Syllabus.md` and `Unit2_Regular_Expressions_Notes.md` to show preserved section headings (`Unit 2 — Regular Expressions Core Definitions`) and vector chunk IDs.
   - Show the two fictional conflict demonstration documents (`Fictional_Course_Policy_Version_A.md` and `Fictional_Course_Policy_Version_B.md`).

---

## Minute 1:00 – 2:30 | 2. Demo 1: Normal Supported Request & Distinct Agent Handoffs
1. Return to **Dashboard** and click **Run Demo 1 (Supported RAG Flow)** (or use the **Generate Study Package** tab).
2. Inspect the generated package:
   - **Content Analyst Agent (CrewAI Agent 1)** produced the Topic Overview, Learning Objectives, Structured Topic Outline, Step-by-Step Notes, and Important Definitions.
   - Click any `[Source: Unit2_Regular_Expressions_Notes.md, section: ...]` citation link to open the expandable evidence drawer showing the exact retrieved passage and similarity score.
   - **A2A Course Evidence Specialist** card shows the JSON-RPC 2.0 verification from port `9000` with `Main PID -> Specialist PID`.
   - **Quiz Creator Agent (CrewAI Agent 2)** generated 5 MCQs with distractors, correct answers, grounded explanations, and citation tags.
   - Scroll to the **Agent Collaboration & Revision Audit Trail** at the bottom to show the exact timestamps, input summaries, and structured handoffs across all agents.

---

## Minute 2:30 – 3:45 | 3. Demo 2: Unsupported Quiz Question Caught & Corrected by Accuracy Reviewer
1. On the **Dashboard**, click **Run Demo 2 (Reviewer Revision Loop)**.
2. Scroll to the **Agent Collaboration & Revision Audit Trail** on the resulting job:
   - Point out that in **Revision #0**, the **Quiz Creator Agent** drafted Question `Q3` with an unsupported external PCRE2 register claim (`[Source: unverified_external_knowledge, page 999]`).
   - Show the **Accuracy Reviewer Agent (CrewAI Agent 3)** log entry: `Status: NEEDS_REVISION — Accuracy Reviewer flagged 1 unsupported item(s): [Q3]. Routing back to Quiz Creator for automatic revision (Attempt 1 of 2).`
   - Show **Revision #1**, where LangGraph routed back to the Quiz Creator, which replaced `Q3` with a verified question on `(0 + 1)*00(0 + 1)*`, and the Accuracy Reviewer subsequently passed the package (`review_status: PASSED`).

---

## Minute 3:45 – 5:00 | 4. Demo 3 (Contradictory Documents) & Demo 4 (Missing Evidence)
1. Click **Run Demo 3 (Contradiction Escalation)** on the Dashboard:
   - Show the red **Cross-Document Contradiction Escalated to Teacher Review** alert box displaying both conflicting citations side-by-side:
     - `Fictional_Course_Policy_Version_A.md` (10%/day late penalty, calculators prohibited, 1 A4 cheat sheet allowed)
     - `Fictional_Course_Policy_Version_B.md` (25% flat penalty, scientific calculators allowed, no cheat sheets)
   - Explain that the agents refused to silently pick one rule and escalated the conflict to the teacher (`workflow_status: escalated_contradiction`).
2. Click **Run Demo 4 (Missing Evidence Guard)** on the Dashboard:
   - Query: *"What is the exact internal assessment grace-mark policy?"*
   - Show that RAG retrieved 0 chunks above threshold `0.35` and returned the exact required refusal message without inventing a policy (`workflow_status: escalated_missing_evidence`).

---

## Minute 5:00 – 6:15 | 5. Demo 6: A2A Specialist Service Unavailable
1. Click **Run Demo 6 (A2A Offline Escalation)** (or toggle **Simulate A2A Specialist Down** on the Dashboard).
2. Show that when the separate A2A process on port `9000` is unreachable, the workflow records `A2A connection error: Specialist service at http://127.0.0.1:9000/a2a/tasks/send timed out or is offline` and escalates to `escalated_a2a_unavailable` rather than pretending the specialist approved the content.

---

## Minute 6:15 – 7:45 | 6. Demo 5: Teacher Rejection vs Approval & n8n Email Receipt Verification
1. Open the **Teacher Review** tab and select a pending job.
2. First, click **Test n8n Approval Gate (`POST /api/automation/n8n/approved-result`)** while the job is still `PENDING`:
   - Show the red error banner: `Email delivery blocked by authoritative backend gate: job has teacher_decision="pending". Only teacher-approved packages can be emailed.`
3. Next, enter the Teacher PIN (`teacher2026`), add a comment, and click **✓ Approve Package**:
   - Show that the package transitions to `APPROVED`, the n8n email dispatch runs, and **Current Email Status** becomes `SENT` (with a unique `Message-ID` and full email body preview).
4. Point out the distinction between `SENT` and `RECEIVED_VERIFIED`:
   - Click **Confirm Test Inbox Receipt (`sent` → `received_verified`)** after checking the recipient inbox to demonstrate the two-stage verification state machine.

---

## Evidence & Screenshot Checklist for Submission
- [ ] `docs/screenshots/01_dashboard_separate_a2a_pid.png` — Dashboard showing Main PID and distinct A2A Specialist PID on port 9000.
- [ ] `docs/screenshots/02_rag_expandable_citations.png` — Expanded RAG citation drawer showing filename, section title, chunk ID, and passage text.
- [ ] `docs/screenshots/03_demo2_reviewer_correction_loop.png` — Agent Execution Audit Trail showing Revision #0 (`NEEDS_REVISION` on Q3) and Revision #1 (`PASSED`).
- [ ] `docs/screenshots/04_demo3_contradiction_escalation.png` — Side-by-side Policy Version A vs Version B contradiction banner.
- [ ] `docs/screenshots/05_teacher_approval_and_email_verified.png` — Teacher Review screen showing `APPROVED` status and `RECEIVED_VERIFIED` email audit record.
