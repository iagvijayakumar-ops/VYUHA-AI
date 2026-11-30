# n8n Automation Setup & Approval Gate Documentation

## Overview
The file `n8n/workflows/study_material_approval_workflow.json` is a complete, importable n8n workflow that implements the required 6-step automation flow:

1. **Webhook Trigger (`POST /webhook/study-material-approved`)**: Accepts a `job_id` or a generation request (`course_name`, `requested_topic`).
2. **HTTP Request (`POST /api/automation/n8n/start`)**: Authenticates with the `X-N8N-Webhook-Secret` header and starts or retrieves the study job.
3. **Log Result & Query Authoritative Approval Gate (`POST /api/automation/n8n/approved-result`)**: Records the job ID, timestamps, review status, and queries the backend's authoritative SQLite `teacher_decision` status.
4. **Authoritative Teacher Approval Gate (`IF` Node)**: Verifies `approved === true` AND `teacher_decision === "approved"`. An unapproved or rejected package is blocked by the backend with HTTP `403` and cannot proceed to the email node.
5. **Email Node (SMTP)**: Sends the teacher-approved study notes, citations, and quiz answers to `TEST_INBOX_EMAIL`.
6. **Delivery vs Receipt Verification (`GET /api/automation/email/{job_id}`)**: Queries the email status, which explicitly distinguishes `sent` (SMTP 250 OK) from `received_verified` (confirmed in the destination mailbox).

## How to Import & Configure in n8n

1. Open n8n (`http://localhost:5678`) and click **Workflows → Import from File**.
2. Select `n8n/workflows/study_material_approval_workflow.json`.
3. Configure an **SMTP Credential** in n8n named `University Test Inbox SMTP Account` using the same `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, and `SMTP_PASSWORD` from `.env`.
4. Set environment variables in your n8n runtime:
   - `APP_BACKEND_URL=http://127.0.0.1:8000` (or `http://127.0.0.1:3000` for the TypeScript preview server)
   - `N8N_WEBHOOK_SECRET=n8n-demo-secret-2026`
   - `TEST_INBOX_EMAIL=student-test-inbox@university.edu`

## Sample Webhook Request & Response

### Request
```bash
curl -X POST http://127.0.0.1:3000/api/automation/n8n/approved-result \
  -H "Content-Type: application/json" \
  -H "X-N8N-Webhook-Secret: n8n-demo-secret-2026" \
  -d '{"job_id": "job_12345", "recipient_email": "student-test-inbox@university.edu"}'
```

### Response (When Unapproved — Blocked by Gate)
```json
{
  "approved": false,
  "job_id": "job_12345",
  "teacher_decision": "pending",
  "workflow_status": "awaiting_teacher_approval",
  "email_status": {
    "status": "blocked_unapproved",
    "error": "Email delivery blocked by authoritative backend gate: job has teacher_decision=\"pending\". Only teacher-approved packages can be emailed."
  }
}
```
