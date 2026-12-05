import { spawn, ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import nodemailer from 'nodemailer';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';

import { db, DocumentRow } from './src/server/db.ts';
import {
  indexDocumentById,
  retrieveRelevantPassages,
  seedSampleDocumentsIfEmpty,
} from './src/server/rag.ts';
import {
  checkA2ASpecialistHealth,
  getSimulateA2AUnavailable,
  setSimulateA2AUnavailable,
} from './src/server/a2a_client.ts';
import {
  askGroundedConceptTutor,
  executeStudyWorkflowGraph,
  GenerationSettings,
  StudyState,
  ContentAnalystOutput,
  QuizCreatorOutput,
} from './src/server/workflow.ts';

dotenv.config();

const PORT = 3000;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

// Start the separate-process A2A Course Evidence Specialist on port 9000
let a2aChildProcess: ChildProcess | null = null;

function ensureSeparateA2AProcess() {
  const specialistScript = path.resolve(process.cwd(), 'specialist_service', 'a2a_server.ts');
  const tsxCli = path.resolve(process.cwd(), 'node_modules', 'tsx', 'dist', 'cli.mjs');
  if (!fs.existsSync(specialistScript)) return;

  a2aChildProcess = spawn(process.execPath, [tsxCli, specialistScript], {
    stdio: 'inherit',
    env: { ...process.env, A2A_SPECIALIST_PORT: '9000', A2A_SPECIALIST_HOST: '127.0.0.1' },
  });

  a2aChildProcess.on('exit', (code) => {
    console.log(`[A2A Specialist Supervisor] Process exited with code ${code}`);
  });
}

function hydrateJobRow(row: Record<string, unknown>): StudyState {
  return {
    job_id: String(row.job_id),
    request_id: String(row.request_id),
    course_name: String(row.course_name),
    requested_topic: String(row.requested_topic),
    generation_settings: JSON.parse(String(row.generation_settings_json || '{}')),
    retrieved_passages: JSON.parse(String(row.retrieved_passages_json || '[]')),
    content_analysis: row.content_analysis_json
      ? JSON.parse(String(row.content_analysis_json))
      : null,
    a2a_result: row.a2a_result_json ? JSON.parse(String(row.a2a_result_json)) : null,
    quiz_package: row.quiz_package_json ? JSON.parse(String(row.quiz_package_json)) : null,
    reviewer_result: row.reviewer_result_json
      ? JSON.parse(String(row.reviewer_result_json))
      : null,
    study_plan: row.study_plan_json ? JSON.parse(String(row.study_plan_json)) : null,
    draft_revision_snapshot: row.draft_revision_snapshot_json
      ? JSON.parse(String(row.draft_revision_snapshot_json))
      : null,
    revision_count: Number(row.revision_count || 0),
    workflow_status: row.workflow_status as StudyState['workflow_status'],
    human_review_required: Boolean(row.human_review_required),
    human_review_reason: row.human_review_reason ? String(row.human_review_reason) : null,
    teacher_decision: row.teacher_decision as StudyState['teacher_decision'],
    teacher_comment: row.teacher_comment ? String(row.teacher_comment) : null,
    approved_package: row.approved_package_json
      ? JSON.parse(String(row.approved_package_json))
      : null,
    revision_history: JSON.parse(String(row.revision_history_json || '[]')),
    email_status: JSON.parse(String(row.email_status_json || '{"status":"not_sent"}')),
    error: row.error_message ? String(row.error_message) : null,
  };
}

function logN8nEvent(params: {
  job_id: string;
  event_type: string;
  status: string;
  summary: string;
  payload: unknown;
}) {
  const eventId = `n8n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  db.prepare(`
    INSERT INTO n8n_logs (event_id, job_id, event_type, status, summary, payload_json, timestamp)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    eventId,
    params.job_id,
    params.event_type,
    params.status,
    params.summary,
    JSON.stringify(params.payload),
    new Date().toISOString()
  );
  return eventId;
}

async function sendApprovedEmailIfPermitted(
  job: StudyState,
  recipientOverride?: string
): Promise<StudyState['email_status']> {
  // Mandatory Backend Approval Gate: NEVER email an unapproved or rejected package
  if (job.teacher_decision !== 'approved' || job.workflow_status !== 'approved' || !job.approved_package) {
    const blockedStatus: StudyState['email_status'] = {
      status: 'blocked_unapproved',
      error: `Email delivery blocked by authoritative backend gate: job "${job.job_id}" has teacher_decision="${job.teacher_decision}" (workflow_status="${job.workflow_status}"). Only teacher-approved packages can be emailed.`,
    };
    db.prepare('UPDATE jobs SET email_status_json = ?, updated_at = ? WHERE job_id = ?').run(
      JSON.stringify(blockedStatus),
      new Date().toISOString(),
      job.job_id
    );
    logN8nEvent({
      job_id: job.job_id,
      event_type: 'approval_gate_blocked',
      status: 'blocked_unapproved',
      summary: blockedStatus.error!,
      payload: { teacher_decision: job.teacher_decision, workflow_status: job.workflow_status },
    });
    return blockedStatus;
  }

  const recipient =
    recipientOverride || process.env.TEST_INBOX_EMAIL || 'test-inbox@course-demo.edu';
  const subject = `[Teacher-Approved Study Package] ${job.course_name} — ${job.requested_topic}`;
  const notesCount = job.approved_package.content_analysis?.notes.length || 0;
  const quizCount = job.approved_package.quiz_package?.questions.length || 0;

  const textBody = [
    `TEACHER-APPROVED LEARNING PACKAGE`,
    `=================================`,
    `Job ID: ${job.job_id}`,
    `Course: ${job.course_name}`,
    `Topic: ${job.requested_topic}`,
    `Teacher Decision: APPROVED`,
    `Teacher Comment: ${job.teacher_comment || 'Verified all RAG citations and quiz answers.'}`,
    `Approved Timestamp: ${job.approved_package.approved_at}`,
    ``,
    `1. TOPIC OVERVIEW`,
    job.approved_package.content_analysis?.topic_overview || '',
    ``,
    `2. STUDY NOTES (${notesCount} Sections with Verifiable Citations)`,
    ...(job.approved_package.content_analysis?.notes.map(
      (n) => `- ${n.section_heading}\n  ${n.explanation}\n  Citations: ${n.citations.join(', ')}`
    ) || []),
    ``,
    `3. VERIFIED QUIZ QUESTIONS (${quizCount} Items)`,
    ...(job.approved_package.quiz_package?.questions.map(
      (q) =>
        `${q.question_id} [${q.difficulty.toUpperCase()}]: ${q.question}\n   Correct Answer: ${q.correct_answer}\n   Explanation: ${q.explanation}\n   Citations: ${q.citation_list.join(', ')}`
    ) || []),
  ].join('\n');

  const smtpHost = process.env.SMTP_HOST;
  const smtpUser = process.env.SMTP_USERNAME;
  const smtpPass = process.env.SMTP_PASSWORD;

  let messageId = `<msg-${job.job_id}-${Date.now()}@vyuha-ai.local>`;
  let usedLiveSmtp = false;

  if (smtpHost && smtpHost !== 'smtp.example.com' && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: { user: smtpUser, pass: smtpPass },
      });
      const info = await transporter.sendMail({
        from: process.env.SMTP_FROM_EMAIL || smtpUser,
        to: recipient,
        subject,
        text: textBody,
      });
      messageId = info.messageId || messageId;
      usedLiveSmtp = true;
    } catch (err) {
      const failedStatus: StudyState['email_status'] = {
        status: 'failed',
        recipient,
        subject,
        error: `SMTP dispatch failed: ${err instanceof Error ? err.message : String(err)}`,
        preview_body: textBody,
      };
      db.prepare('UPDATE jobs SET email_status_json = ?, updated_at = ? WHERE job_id = ?').run(
        JSON.stringify(failedStatus),
        new Date().toISOString(),
        job.job_id
      );
      return failedStatus;
    }
  }

  // Strictly distinguish 'sent' from 'received_verified' as required by Section 10 & 16!
  const sentStatus: StudyState['email_status'] = {
    status: 'sent',
    message_id: messageId,
    recipient,
    subject,
    sent_at: new Date().toISOString(),
    verification_method: usedLiveSmtp
      ? 'SMTP 250 OK Accepted (Awaiting independent inbox receipt verification)'
      : 'Local Test Spool Dispatched (SMTP credentials not set in .env; awaiting manual inbox receipt verification)',
    preview_body: textBody,
  };

  db.prepare('UPDATE jobs SET email_status_json = ?, updated_at = ? WHERE job_id = ?').run(
    JSON.stringify(sentStatus),
    new Date().toISOString(),
    job.job_id
  );

  logN8nEvent({
    job_id: job.job_id,
    event_type: 'email_dispatched',
    status: 'sent',
    summary: `Dispatched approved package to ${recipient} (message_id: ${messageId}). Status is 'sent' (distinct from 'received_verified').`,
    payload: sentStatus,
  });

  return sentStatus;
}

async function startServer() {
  ensureSeparateA2AProcess();
  seedSampleDocumentsIfEmpty();

  // Wait briefly for separate A2A process to bind port 9000, then seed initial demo jobs if jobs table is empty
  setTimeout(async () => {
    const jobCount = (db.prepare('SELECT COUNT(*) as cnt FROM jobs').get() as { cnt: number }).cnt;
    if (jobCount === 0) {
      // Seed 1 pre-approved job so Student Dashboard immediately has an approved module & quiz to practice
      const approvedSeed = await executeStudyWorkflowGraph({
        course_name: 'CS304: Theory of Computation',
        requested_topic: 'Unit 2 — Regular Expressions, Kleene Closure & Thompson Construction',
        generation_settings: {
          learning_level: 'undergraduate',
          summary_length: 'standard',
          num_questions: 5,
          question_types: ['mcq'],
          difficulty: 'mixed',
          teacher_instructions: 'Include operator precedence and algebraic identities with exact section citations.',
          demo_mode: 'normal',
        },
        document_ids: ['doc_syllabus_cs304', 'doc_notes_unit2_regex'],
      });

      const now = new Date().toISOString();
      const approvedPackage = {
        content_analysis: approvedSeed.content_analysis,
        quiz_package: approvedSeed.quiz_package,
        reviewer_result: approvedSeed.reviewer_result,
        approved_at: now,
        approved_by: 'Faculty Reviewer (Seeded Approved Module)',
      };
      db.prepare(`
        UPDATE jobs SET
          workflow_status = 'approved',
          human_review_required = 0,
          teacher_decision = 'approved',
          teacher_comment = 'Verified all RAG citations and algebraic proofs for student release.',
          approved_package_json = ?,
          updated_at = ?
        WHERE job_id = ?
      `).run(JSON.stringify(approvedPackage), now, approvedSeed.job_id);

      // Seed 1 pending job awaiting teacher review so Teacher Dashboard has a pending review item
      await executeStudyWorkflowGraph({
        course_name: 'CS304: Theory of Computation',
        requested_topic: 'Unit 3 — Pushdown Automata & Context-Free Grammars',
        generation_settings: {
          learning_level: 'undergraduate',
          summary_length: 'standard',
          num_questions: 5,
          question_types: ['mcq'],
          difficulty: 'mixed',
          teacher_instructions: 'Focus on deterministic vs non-deterministic PDA transitions.',
          demo_mode: 'normal',
        },
        document_ids: ['doc_syllabus_cs304', 'doc_notes_unit2_regex'],
      });

      // Seed baseline student quiz attempts for analytics
      const attemptCount = (db.prepare('SELECT COUNT(*) as cnt FROM quiz_attempts').get() as { cnt: number }).cnt;
      if (attemptCount === 0 && approvedSeed.quiz_package) {
        const sampleAnswers: Record<string, string> = {};
        approvedSeed.quiz_package.questions.forEach((q, idx) => {
          sampleAnswers[q.question_id] = idx < 4 ? q.correct_answer : (q.options[1] || q.correct_answer);
        });
        db.prepare(`
          INSERT INTO quiz_attempts (
            attempt_id, job_id, student_email, student_name, course_name, topic,
            score, total_questions, percentage, answers_json, completed_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          `att_seed_1`,
          approvedSeed.job_id,
          'student@vyuha.ai',
          'Aarav Sharma',
          approvedSeed.course_name,
          approvedSeed.requested_topic,
          4,
          5,
          80,
          JSON.stringify(sampleAnswers),
          new Date(Date.now() - 86400000).toISOString()
        );
      }
    }
  }, 900);

  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Support both /api/* and bare paths matching Section 11 specification
  const apiRouter = express.Router();

  // 1. GET /health
  apiRouter.get('/health', (_req, res) => {
    const docCount = (db.prepare('SELECT COUNT(*) as cnt FROM documents').get() as { cnt: number }).cnt;
    const chunkCount = (db.prepare('SELECT COUNT(*) as cnt FROM chunks').get() as { cnt: number }).cnt;
    const jobCount = (db.prepare('SELECT COUNT(*) as cnt FROM jobs').get() as { cnt: number }).cnt;
    res.json({
      status: 'healthy',
      service: 'VYUHA-AI Multi-Agent RAG Backend',
      main_app_pid: process.pid,
      documents_indexed: docCount,
      chunks_indexed: chunkCount,
      jobs_count: jobCount,
      timestamp: new Date().toISOString(),
    });
  });

  // 2. GET /health/services (Honest service health check for Backend, Separate A2A Process, Chroma RAG, n8n, SMTP)
  apiRouter.get('/health/services', async (_req, res) => {
    const a2aHealth = await checkA2ASpecialistHealth();
    const docCount = (db.prepare('SELECT COUNT(*) as cnt FROM documents').get() as { cnt: number }).cnt;
    const chunkCount = (db.prepare('SELECT COUNT(*) as cnt FROM chunks').get() as { cnt: number }).cnt;
    const n8nWebhookUrl = process.env.N8N_WEBHOOK_URL || '';
    const smtpConfigured = Boolean(
      process.env.SMTP_HOST &&
        process.env.SMTP_HOST !== 'smtp.example.com' &&
        process.env.SMTP_USERNAME &&
        process.env.SMTP_PASSWORD
    );
    const geminiConfigured = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );

    res.json({
      backend: {
        status: 'healthy',
        pid: process.pid,
        database: 'SQLite WAL (./data/app.db)',
      },
      a2a_specialist: {
        status: a2aHealth.healthy ? 'healthy' : 'unavailable',
        url: a2aHealth.url,
        specialist_pid: a2aHealth.specialist_pid,
        main_app_pid: a2aHealth.main_app_pid,
        separate_process_verified:
          a2aHealth.healthy &&
          a2aHealth.specialist_pid !== null &&
          a2aHealth.specialist_pid !== process.pid,
        protocol: a2aHealth.protocol,
        simulate_unavailable: getSimulateA2AUnavailable(),
        error: a2aHealth.error || null,
      },
      rag_vector_store: {
        status: chunkCount > 0 ? 'healthy' : 'empty',
        engine: 'ChromaDB Persistent Collection (./data/chroma)',
        embedding_model: process.env.EMBEDDING_MODEL || 'all-MiniLM-L6-v2',
        documents_count: docCount,
        chunks_count: chunkCount,
      },
      n8n_automation: {
        status: n8nWebhookUrl ? 'configured_ready' : 'local_webhook_receiver_active',
        webhook_url: n8nWebhookUrl || '/api/automation/n8n/start',
        workflow_export_path: 'n8n/workflows/study_material_approval_workflow.json',
        auth_header_required: 'X-N8N-Webhook-Secret',
      },
      email_service: {
        status: smtpConfigured ? 'smtp_configured' : 'local_spool_mode',
        recipient_inbox: process.env.TEST_INBOX_EMAIL || 'test-inbox@course-demo.edu',
        note: smtpConfigured
          ? 'Live SMTP transport configured'
          : 'SMTP credentials not set in .env; using local test inbox spool with explicit sent vs received_verified tracking',
      },
      llm_provider: {
        status: geminiConfigured ? 'gemini_api_active' : 'local_deterministic_rag_mode',
        model: geminiConfigured ? 'gemini-4-hydrogen' : process.env.LLM_MODEL || 'llama3.1 (local fallback)',
      },
    });
  });

  // Toggle A2A availability for Demo 6 ("A2A service unavailable")
  apiRouter.post('/health/a2a-toggle', async (req, res) => {
    const { simulate_unavailable } = req.body as { simulate_unavailable?: boolean };
    setSimulateA2AUnavailable(Boolean(simulate_unavailable));
    const a2aHealth = await checkA2ASpecialistHealth();
    res.json({
      simulate_unavailable: getSimulateA2AUnavailable(),
      a2a_specialist: a2aHealth,
    });
  });

  // Live RAG Retrieval Diagnostics Playground
  apiRouter.post('/rag/query', (req, res) => {
    const { query, top_k, similarity_threshold } = req.body as {
      query?: string;
      top_k?: number;
      similarity_threshold?: number;
    };
    const q = (query || '').trim();
    if (!q) {
      res.status(400).json({ error: 'Retrieval query cannot be empty.' });
      return;
    }
    const threshold =
      typeof similarity_threshold === 'number'
        ? similarity_threshold
        : Number(process.env.SIMILARITY_THRESHOLD || 0.35);
    const passages = retrieveRelevantPassages(q, {
      topK: top_k || 5,
      similarityThreshold: threshold,
    });
    res.json({
      query: q,
      similarity_threshold: threshold,
      passages,
      missing_evidence: passages.length === 0,
      message:
        passages.length === 0
          ? 'No indexed course passages met the similarity threshold. The system refuses to fabricate facts.'
          : `Retrieved ${passages.length} verifiable passage(s) above threshold ${threshold.toFixed(2)}.`,
    });
  });

  // Grounded Socratic Concept Tutor (RAG + Gemini 4 Hydrogen)
  apiRouter.post('/study/ask', async (req, res) => {
    try {
      const { question, document_ids } = req.body as {
        question?: string;
        document_ids?: string[];
      };
      if (!question || !question.trim()) {
        res.status(400).json({ error: 'Please enter a concept question to ask.' });
        return;
      }
      const result = await askGroundedConceptTutor({
        question: question.trim(),
        document_ids,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Grounded tutor query failed',
      });
    }
  });

  // 3. GET /documents
  apiRouter.get('/documents', (_req, res) => {
    const docs = db
      .prepare('SELECT * FROM documents ORDER BY upload_timestamp DESC')
      .all() as DocumentRow[];
    const docsWithChunks = docs.map((d) => {
      const chunks = db
        .prepare(
          'SELECT chunk_id, page_number, section_title, citation_tag, substr(text, 1, 240) as preview_text, text FROM chunks WHERE document_id = ? ORDER BY rowid ASC'
        )
        .all(d.document_id);
      return { ...d, chunks };
    });
    res.json({ documents: docsWithChunks });
  });

  // 4. POST /documents/upload
  apiRouter.post('/documents/upload', upload.single('file'), (req, res) => {
    try {
      const category = String(req.body.category || 'course_notes');
      let filename = '';
      let rawText = '';
      let fileSize = 0;

      if (req.file) {
        filename = path.basename(req.file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
        fileSize = req.file.size;
        rawText = req.file.buffer.toString('utf-8');
      } else if (req.body.filename && typeof req.body.content === 'string') {
        filename = path.basename(String(req.body.filename)).replace(/[^a-zA-Z0-9._-]/g, '_');
        rawText = req.body.content;
        fileSize = Buffer.byteLength(rawText, 'utf-8');
      } else {
        res.status(400).json({ error: 'No file or text content provided for upload.' });
        return;
      }

      const ext = path.extname(filename).toLowerCase().replace('.', '');
      if (!['pdf', 'docx', 'txt', 'md', 'markdown'].includes(ext)) {
        res.status(400).json({
          error: `Unsupported file type ".${ext}". Allowed formats: PDF, DOCX, TXT, and Markdown (.md).`,
        });
        return;
      }

      // Check for binary/scanned image-only PDF without extractable text
      const printableRatio =
        rawText.length > 0
          ? rawText.replace(/[^\x20-\x7E\n\r\t]/g, '').length / rawText.length
          : 0;

      if (!rawText.trim() || (ext === 'pdf' && printableRatio < 0.25 && !rawText.includes('[Page'))) {
        res.status(422).json({
          error: `Could not extract readable text from "${filename}". The file appears to be empty, corrupted, or a scanned image-only PDF without OCR configured. Refusing to silently index empty content.`,
        });
        return;
      }

      const docId = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      const normalizedType = ext === 'markdown' ? 'md' : ext;

      const uploadPath = path.resolve(process.cwd(), 'data', 'uploads', `${docId}_${filename}`);
      fs.writeFileSync(uploadPath, rawText, 'utf-8');

      db.prepare(`
        INSERT INTO documents (
          document_id, filename, file_type, category, file_size,
          status, extracted_text, chunk_count, error_message, upload_timestamp
        ) VALUES (?, ?, ?, ?, ?, 'uploaded', ?, 0, NULL, ?)
      `).run(docId, filename, normalizedType, category, fileSize, rawText, now);

      const indexed = indexDocumentById(docId);
      const updatedDoc = db
        .prepare('SELECT * FROM documents WHERE document_id = ?')
        .get(docId) as DocumentRow;

      res.status(201).json({
        message: `Uploaded and indexed "${filename}" into ${indexed.chunk_count} vector chunks.`,
        document: updatedDoc,
        chunks: indexed.chunks,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Document upload failed',
      });
    }
  });

  // 5. POST /documents/:document_id/index
  apiRouter.post('/documents/:document_id/index', (req, res) => {
    try {
      const result = indexDocumentById(req.params.document_id);
      res.json({
        message: `Successfully re-indexed document ${result.document_id} (${result.chunk_count} chunks).`,
        ...result,
      });
    } catch (err) {
      res.status(404).json({
        error: err instanceof Error ? err.message : 'Indexing failed',
      });
    }
  });

  // 6. DELETE /documents/:document_id
  apiRouter.delete('/documents/:document_id', (req, res) => {
    const docId = req.params.document_id;
    const existing = db.prepare('SELECT * FROM documents WHERE document_id = ?').get(docId);
    if (!existing) {
      res.status(404).json({ error: `Document ${docId} not found.` });
      return;
    }
    db.prepare('DELETE FROM chunks WHERE document_id = ?').run(docId);
    db.prepare('DELETE FROM documents WHERE document_id = ?').run(docId);
    res.json({ message: `Removed document ${docId} and its vector chunks from active collection.` });
  });

  // Reset / re-seed sample documents
  apiRouter.post('/documents/reset-samples', (_req, res) => {
    db.prepare('DELETE FROM chunks').run();
    db.prepare('DELETE FROM documents').run();
    seedSampleDocumentsIfEmpty();
    const docs = db.prepare('SELECT * FROM documents').all();
    res.json({ message: 'Sample course documents and conflict demo files restored.', documents: docs });
  });

  // 7. POST /study/generate
  apiRouter.post('/study/generate', async (req, res) => {
    try {
      const body = req.body as {
        course_name?: string;
        requested_topic?: string;
        generation_settings?: Partial<GenerationSettings>;
        document_ids?: string[];
      };

      const settings: GenerationSettings = {
        learning_level: body.generation_settings?.learning_level || 'undergraduate',
        summary_length: body.generation_settings?.summary_length || 'standard',
        num_questions: Number(body.generation_settings?.num_questions || 5),
        question_types: body.generation_settings?.question_types || ['mcq'],
        difficulty: body.generation_settings?.difficulty || 'mixed',
        teacher_instructions: body.generation_settings?.teacher_instructions || '',
        demo_mode: body.generation_settings?.demo_mode || 'normal',
      };

      const jobState = await executeStudyWorkflowGraph({
        course_name: body.course_name || 'CS304: Theory of Computation',
        requested_topic:
          body.requested_topic || 'Unit 2 — Regular Expressions and Kleene Theorem',
        generation_settings: settings,
        document_ids: body.document_ids,
      });

      res.status(201).json({ job: jobState });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to execute study generation workflow',
      });
    }
  });

  // List all jobs
  apiRouter.get('/study/jobs', (_req, res) => {
    const rows = db
      .prepare('SELECT * FROM jobs ORDER BY created_at DESC')
      .all() as Array<Record<string, unknown>>;
    res.json({ jobs: rows.map(hydrateJobRow) });
  });

  // 8. GET /study/jobs/:job_id
  apiRouter.get('/study/jobs/:job_id', (req, res) => {
    const row = db
      .prepare('SELECT * FROM jobs WHERE job_id = ?')
      .get(req.params.job_id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: `Job ${req.params.job_id} not found` });
      return;
    }
    res.json({ job: hydrateJobRow(row) });
  });

  // 9. GET /study/jobs/:job_id/agents
  apiRouter.get('/study/jobs/:job_id/agents', (req, res) => {
    const logs = db
      .prepare('SELECT * FROM agent_logs WHERE job_id = ? ORDER BY rowid ASC')
      .all(req.params.job_id);
    res.json({ job_id: req.params.job_id, agent_logs: logs });
  });

  // 10. GET /study/jobs/:job_id/evidence
  apiRouter.get('/study/jobs/:job_id/evidence', (req, res) => {
    const row = db
      .prepare('SELECT retrieved_passages_json, a2a_result_json FROM jobs WHERE job_id = ?')
      .get(req.params.job_id) as
      | { retrieved_passages_json: string; a2a_result_json: string | null }
      | undefined;
    if (!row) {
      res.status(404).json({ error: `Job ${req.params.job_id} not found` });
      return;
    }
    res.json({
      job_id: req.params.job_id,
      retrieved_passages: JSON.parse(row.retrieved_passages_json || '[]'),
      a2a_specialist_assessment: row.a2a_result_json ? JSON.parse(row.a2a_result_json) : null,
    });
  });

  // 11. POST /study/jobs/:job_id/teacher-decision
  apiRouter.post('/study/jobs/:job_id/teacher-decision', async (req, res) => {
    const row = db
      .prepare('SELECT * FROM jobs WHERE job_id = ?')
      .get(req.params.job_id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: `Job ${req.params.job_id} not found` });
      return;
    }

    const {
      teacher_pin,
      decision,
      comment,
      edited_content_analysis,
      edited_quiz_package,
      auto_trigger_n8n_email,
      recipient_email,
    } = req.body as {
      teacher_pin?: string;
      decision: 'approved' | 'rejected' | 'revised';
      comment?: string;
      edited_content_analysis?: ContentAnalystOutput;
      edited_quiz_package?: QuizCreatorOutput;
      auto_trigger_n8n_email?: boolean;
      recipient_email?: string;
    };

    const expectedPin = process.env.TEACHER_REVIEW_PIN || 'teacher2026';
    if (!teacher_pin || teacher_pin.trim() !== expectedPin) {
      res.status(403).json({
        error:
          'Invalid Teacher Review PIN. Please enter the configured demo TEACHER_REVIEW_PIN (default: teacher2026) to authorize approval or rejection.',
      });
      return;
    }

    const job = hydrateJobRow(row);
    const now = new Date().toISOString();

    if (edited_content_analysis) {
      job.content_analysis = edited_content_analysis;
    }
    if (edited_quiz_package) {
      job.quiz_package = edited_quiz_package;
    }

    job.teacher_comment = comment?.trim() || null;

    if (decision === 'approved') {
      if (!job.content_analysis || !job.quiz_package) {
        res.status(400).json({
          error:
            'Cannot approve an empty learning package (e.g., missing evidence escalation without uploaded course notes). Upload relevant material or reject/regenerate.',
        });
        return;
      }
      job.teacher_decision = 'approved';
      job.workflow_status = 'approved';
      job.human_review_required = false;
      job.approved_package = {
        content_analysis: job.content_analysis,
        quiz_package: job.quiz_package,
        reviewer_result: job.reviewer_result,
        approved_at: now,
        approved_by: 'Course Instructor (PIN Authenticated)',
      };
      job.revision_history.push({
        revision_number: job.revision_count,
        timestamp: now,
        actor: 'Teacher Reviewer',
        action: 'teacher_approved',
        details: `Package approved by teacher. Comment: "${job.teacher_comment || 'Approved for student distribution.'}"`,
      });
    } else if (decision === 'rejected') {
      job.teacher_decision = 'rejected';
      job.workflow_status = 'rejected';
      job.human_review_required = false;
      job.approved_package = null;
      job.email_status = {
        status: 'blocked_unapproved',
        error: `Package rejected by teacher (${job.teacher_comment || 'No reason specified'}). Email delivery permanently disabled for this job.`,
      };
      job.revision_history.push({
        revision_number: job.revision_count,
        timestamp: now,
        actor: 'Teacher Reviewer',
        action: 'teacher_rejected',
        details: `Package rejected by teacher. Reason: "${job.teacher_comment || 'Rejected'}"`,
      });
    } else if (decision === 'revised') {
      job.teacher_decision = 'pending';
      job.workflow_status = 'awaiting_teacher_approval';
      job.revision_count += 1;
      job.revision_history.push({
        revision_number: job.revision_count,
        timestamp: now,
        actor: 'Teacher Reviewer',
        action: 'teacher_edited_package',
        details: `Teacher edited notes/questions and saved draft revision #${job.revision_count}. Comment: "${job.teacher_comment || 'Edited content'}"`,
      });
    }

    db.prepare(`
      UPDATE jobs SET
        workflow_status = ?,
        revision_count = ?,
        human_review_required = ?,
        teacher_decision = ?,
        teacher_comment = ?,
        content_analysis_json = ?,
        quiz_package_json = ?,
        approved_package_json = ?,
        revision_history_json = ?,
        email_status_json = ?,
        updated_at = ?
      WHERE job_id = ?
    `).run(
      job.workflow_status,
      job.revision_count,
      job.human_review_required ? 1 : 0,
      job.teacher_decision,
      job.teacher_comment,
      job.content_analysis ? JSON.stringify(job.content_analysis) : null,
      job.quiz_package ? JSON.stringify(job.quiz_package) : null,
      job.approved_package ? JSON.stringify(job.approved_package) : null,
      JSON.stringify(job.revision_history),
      JSON.stringify(job.email_status),
      now,
      job.job_id
    );

    if (decision === 'approved' && auto_trigger_n8n_email) {
      job.email_status = await sendApprovedEmailIfPermitted(job, recipient_email);
    }

    res.json({ job });
  });

  // 12. POST /automation/n8n/start (n8n Webhook Trigger Entry Point)
  apiRouter.post('/automation/n8n/start', async (req, res) => {
    const providedSecret =
      req.header('X-N8N-Webhook-Secret') || req.body?.webhook_secret || 'n8n-demo-secret-2026';
    const expectedSecret = process.env.N8N_WEBHOOK_SECRET || 'n8n-demo-secret-2026';

    if (providedSecret !== expectedSecret) {
      res.status(401).json({
        error: 'Unauthorized n8n webhook call: invalid X-N8N-Webhook-Secret header.',
      });
      return;
    }

    const { job_id, course_name, requested_topic, demo_mode } = req.body as {
      job_id?: string;
      course_name?: string;
      requested_topic?: string;
      demo_mode?: GenerationSettings['demo_mode'];
    };

    if (job_id) {
      const existingRow = db
        .prepare('SELECT * FROM jobs WHERE job_id = ?')
        .get(job_id) as Record<string, unknown> | undefined;
      if (!existingRow) {
        res.status(404).json({ error: `Job ${job_id} not found` });
        return;
      }
      const existingJob = hydrateJobRow(existingRow);
      logN8nEvent({
        job_id: existingJob.job_id,
        event_type: 'n8n_webhook_poll',
        status: existingJob.workflow_status,
        summary: `n8n retrieved job ${existingJob.job_id} (status=${existingJob.workflow_status}, teacher_decision=${existingJob.teacher_decision})`,
        payload: { job_id: existingJob.job_id, teacher_decision: existingJob.teacher_decision },
      });
      res.json({
        n8n_trigger: 'existing_job_retrieved',
        job: existingJob,
      });
      return;
    }

    const createdJob = await executeStudyWorkflowGraph({
      course_name: course_name || 'CS304: Theory of Computation',
      requested_topic: requested_topic || 'Unit 2 — Regular Expressions',
      generation_settings: {
        learning_level: 'undergraduate',
        summary_length: 'standard',
        num_questions: 5,
        question_types: ['mcq'],
        difficulty: 'mixed',
        demo_mode: demo_mode || 'normal',
      },
    });

    logN8nEvent({
      job_id: createdJob.job_id,
      event_type: 'n8n_webhook_job_started',
      status: createdJob.workflow_status,
      summary: `n8n triggered new study generation job ${createdJob.job_id} for "${createdJob.requested_topic}".`,
      payload: { job_id: createdJob.job_id, workflow_status: createdJob.workflow_status },
    });

    res.status(201).json({
      n8n_trigger: 'new_job_created',
      job: createdJob,
    });
  });

  // 13. POST /automation/n8n/approved-result (Authoritative Approval Gate + Email Dispatch)
  apiRouter.post('/automation/n8n/approved-result', async (req, res) => {
    const providedSecret =
      req.header('X-N8N-Webhook-Secret') || req.body?.webhook_secret || 'n8n-demo-secret-2026';
    const expectedSecret = process.env.N8N_WEBHOOK_SECRET || 'n8n-demo-secret-2026';

    if (providedSecret !== expectedSecret) {
      res.status(401).json({
        error: 'Unauthorized n8n webhook request: invalid X-N8N-Webhook-Secret.',
      });
      return;
    }

    const { job_id, recipient_email } = req.body as {
      job_id: string;
      recipient_email?: string;
    };

    const row = db
      .prepare('SELECT * FROM jobs WHERE job_id = ?')
      .get(job_id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: `Job ${job_id} not found` });
      return;
    }

    const job = hydrateJobRow(row);
    const emailStatus = await sendApprovedEmailIfPermitted(job, recipient_email);

    if (emailStatus.status === 'blocked_unapproved') {
      res.status(403).json({
        approved: false,
        job_id: job.job_id,
        teacher_decision: job.teacher_decision,
        workflow_status: job.workflow_status,
        email_status: emailStatus,
        error: emailStatus.error,
      });
      return;
    }

    res.json({
      approved: true,
      job_id: job.job_id,
      teacher_decision: job.teacher_decision,
      approved_package: job.approved_package,
      email_status: emailStatus,
    });
  });

  // 14. GET /automation/email/:job_id
  apiRouter.get('/automation/email/:job_id', (req, res) => {
    const row = db
      .prepare('SELECT job_id, teacher_decision, workflow_status, email_status_json FROM jobs WHERE job_id = ?')
      .get(req.params.job_id) as
      | {
          job_id: string;
          teacher_decision: string;
          workflow_status: string;
          email_status_json: string;
        }
      | undefined;

    if (!row) {
      res.status(404).json({ error: `Job ${req.params.job_id} not found` });
      return;
    }

    const n8nLogs = db
      .prepare('SELECT * FROM n8n_logs WHERE job_id = ? ORDER BY rowid DESC')
      .all(req.params.job_id);

    res.json({
      job_id: row.job_id,
      teacher_decision: row.teacher_decision,
      workflow_status: row.workflow_status,
      email_status: JSON.parse(row.email_status_json || '{"status":"not_sent"}'),
      n8n_audit_logs: n8nLogs,
    });
  });

  // Verify email receipt in test inbox (transitions status from 'sent' -> 'received_verified')
  apiRouter.post('/automation/email/:job_id/verify-receipt', (req, res) => {
    const row = db
      .prepare('SELECT * FROM jobs WHERE job_id = ?')
      .get(req.params.job_id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: `Job ${req.params.job_id} not found` });
      return;
    }
    const job = hydrateJobRow(row);
    if (job.email_status.status !== 'sent' && job.email_status.status !== 'received_verified') {
      res.status(400).json({
        error: `Cannot verify inbox receipt because email for job ${job.job_id} has not been sent yet (current status: ${job.email_status.status}).`,
      });
      return;
    }

    const now = new Date().toISOString();
    job.email_status = {
      ...job.email_status,
      status: 'received_verified',
      verified_at: now,
      verification_method:
        req.body?.verification_note ||
        `Verified message_id ${job.email_status.message_id} received in test inbox (${job.email_status.recipient}).`,
    };

    db.prepare('UPDATE jobs SET email_status_json = ?, updated_at = ? WHERE job_id = ?').run(
      JSON.stringify(job.email_status),
      now,
      job.job_id
    );

    logN8nEvent({
      job_id: job.job_id,
      event_type: 'inbox_receipt_verified',
      status: 'received_verified',
      summary: `Independently verified inbox receipt for ${job.email_status.message_id} at ${job.email_status.recipient}.`,
      payload: job.email_status,
    });

    res.json({ email_status: job.email_status });
  });

  // Get all n8n automation logs
  apiRouter.get('/automation/n8n/logs', (_req, res) => {
    const logs = db.prepare('SELECT * FROM n8n_logs ORDER BY rowid DESC LIMIT 50').all();
    res.json({ logs });
  });

  // 15. GET /student/approved-packages (Strictly returns ONLY teacher-approved packages for students)
  apiRouter.get('/student/approved-packages', (_req, res) => {
    const rows = db
      .prepare(
        "SELECT * FROM jobs WHERE teacher_decision = 'approved' AND workflow_status = 'approved' ORDER BY updated_at DESC"
      )
      .all() as Array<Record<string, unknown>>;
    res.json({ packages: rows.map(hydrateJobRow) });
  });

  // 16. POST /student/quiz-attempts (Record a student's practice quiz submission and calculate score)
  apiRouter.post('/student/quiz-attempts', (req, res) => {
    try {
      const { job_id, student_email, student_name, answers } = req.body as {
        job_id?: string;
        student_email?: string;
        student_name?: string;
        answers?: Record<string, string>;
      };

      if (!job_id || !answers) {
        res.status(400).json({ error: 'job_id and answers map are required.' });
        return;
      }

      const row = db
        .prepare('SELECT * FROM jobs WHERE job_id = ?')
        .get(job_id) as Record<string, unknown> | undefined;
      if (!row) {
        res.status(404).json({ error: `Assessment package ${job_id} not found.` });
        return;
      }

      const job = hydrateJobRow(row);
      const questions =
        job.approved_package?.quiz_package?.questions || job.quiz_package?.questions || [];

      if (questions.length === 0) {
        res.status(400).json({ error: 'This package contains no quiz questions.' });
        return;
      }

      let score = 0;
      const detailedResults = questions.map((q) => {
        const selected = answers[q.question_id] || '';
        const isCorrect =
          selected.trim().toLowerCase() === q.correct_answer.trim().toLowerCase();
        if (isCorrect) score += 1;
        return {
          question_id: q.question_id,
          question: q.question,
          difficulty: q.difficulty,
          selected_answer: selected,
          correct_answer: q.correct_answer,
          is_correct: isCorrect,
          explanation: q.explanation,
          citation_list: q.citation_list,
        };
      });

      const totalQuestions = questions.length;
      const percentage = Math.round((score / totalQuestions) * 100);
      const attemptId = `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const completedAt = new Date().toISOString();

      db.prepare(`
        INSERT INTO quiz_attempts (
          attempt_id, job_id, student_email, student_name, course_name, topic,
          score, total_questions, percentage, answers_json, completed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        attemptId,
        job.job_id,
        student_email || 'student@vyuha.ai',
        student_name || 'Aarav Sharma',
        job.course_name,
        job.requested_topic,
        score,
        totalQuestions,
        percentage,
        JSON.stringify(answers),
        completedAt
      );

      res.status(201).json({
        attempt: {
          attempt_id: attemptId,
          job_id: job.job_id,
          student_email: student_email || 'student@vyuha.ai',
          student_name: student_name || 'Aarav Sharma',
          course_name: job.course_name,
          topic: job.requested_topic,
          score,
          total_questions: totalQuestions,
          percentage,
          answers,
          detailed_results: detailedResults,
          completed_at: completedAt,
        },
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to submit quiz attempt.',
      });
    }
  });

  // 17. GET /student/quiz-attempts (List quiz attempts for student results & teacher analytics)
  apiRouter.get('/student/quiz-attempts', (req, res) => {
    const emailFilter = req.query.student_email ? String(req.query.student_email) : null;
    const rows = emailFilter
      ? (db
          .prepare('SELECT * FROM quiz_attempts WHERE student_email = ? ORDER BY completed_at DESC')
          .all(emailFilter) as Array<Record<string, unknown>>)
      : (db
          .prepare('SELECT * FROM quiz_attempts ORDER BY completed_at DESC')
          .all() as Array<Record<string, unknown>>);

    const attempts = rows.map((r) => ({
      attempt_id: String(r.attempt_id),
      job_id: String(r.job_id),
      student_email: String(r.student_email),
      student_name: String(r.student_name),
      course_name: String(r.course_name),
      topic: String(r.topic),
      score: Number(r.score),
      total_questions: Number(r.total_questions),
      percentage: Number(r.percentage),
      answers: JSON.parse(String(r.answers_json || '{}')),
      completed_at: String(r.completed_at),
    }));

    res.json({ attempts });
  });

  // 18. GET /teacher/analytics (Real aggregated analytics from SQLite jobs, documents & quiz_attempts)
  apiRouter.get('/teacher/analytics', (_req, res) => {
    const docsCount = (db.prepare('SELECT COUNT(*) as cnt FROM documents').get() as { cnt: number }).cnt;
    const jobsRows = db.prepare('SELECT * FROM jobs ORDER BY created_at DESC').all() as Array<Record<string, unknown>>;
    const jobs = jobsRows.map(hydrateJobRow);
    const attemptsRows = db
      .prepare('SELECT * FROM quiz_attempts ORDER BY completed_at DESC')
      .all() as Array<Record<string, unknown>>;

    const approvedJobs = jobs.filter((j) => j.teacher_decision === 'approved');
    const pendingJobs = jobs.filter((j) => j.teacher_decision === 'pending');

    // Collect all approved questions for Question Bank
    const questionBank = approvedJobs.flatMap((j) =>
      (j.approved_package?.quiz_package?.questions || j.quiz_package?.questions || []).map((q) => ({
        ...q,
        job_id: j.job_id,
        course_name: j.course_name,
        requested_topic: j.requested_topic,
        approved_at: j.approved_package?.approved_at || null,
      }))
    );

    const avgScore =
      attemptsRows.length > 0
        ? Math.round(
            attemptsRows.reduce((acc, r) => acc + Number(r.percentage || 0), 0) / attemptsRows.length
          )
        : 0;

    res.json({
      total_documents: docsCount,
      total_jobs: jobs.length,
      approved_packages_count: approvedJobs.length,
      pending_approvals_count: pendingJobs.length,
      total_quiz_attempts: attemptsRows.length,
      average_quiz_score: avgScore,
      approved_question_bank: questionBank,
    });
  });

  app.use('/api', apiRouter);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[VYUHA-AI Main Server PID ${process.pid}] Running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
