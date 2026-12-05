import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');
const CHROMA_DIR = path.resolve(DATA_DIR, 'chroma');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
if (!fs.existsSync(CHROMA_DIR)) fs.mkdirSync(CHROMA_DIR, { recursive: true });

const DB_PATH = path.resolve(DATA_DIR, 'app.db');
export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS documents (
    document_id TEXT PRIMARY KEY,
    filename TEXT NOT NULL,
    file_type TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'course_notes',
    file_size INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'uploaded',
    extracted_text TEXT NOT NULL DEFAULT '',
    chunk_count INTEGER NOT NULL DEFAULT 0,
    error_message TEXT,
    upload_timestamp TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS chunks (
    chunk_id TEXT PRIMARY KEY,
    document_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    file_type TEXT NOT NULL,
    page_number INTEGER,
    section_title TEXT,
    text TEXT NOT NULL,
    embedding_json TEXT NOT NULL,
    citation_tag TEXT NOT NULL,
    upload_timestamp TEXT NOT NULL,
    FOREIGN KEY(document_id) REFERENCES documents(document_id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS jobs (
    job_id TEXT PRIMARY KEY,
    request_id TEXT NOT NULL,
    course_name TEXT NOT NULL,
    requested_topic TEXT NOT NULL,
    generation_settings_json TEXT NOT NULL,
    workflow_status TEXT NOT NULL,
    revision_count INTEGER NOT NULL DEFAULT 0,
    human_review_required INTEGER NOT NULL DEFAULT 1,
    human_review_reason TEXT,
    teacher_decision TEXT NOT NULL DEFAULT 'pending',
    teacher_comment TEXT,
    retrieved_passages_json TEXT NOT NULL DEFAULT '[]',
    content_analysis_json TEXT,
    a2a_result_json TEXT,
    quiz_package_json TEXT,
    reviewer_result_json TEXT,
    approved_package_json TEXT,
    revision_history_json TEXT NOT NULL DEFAULT '[]',
    email_status_json TEXT NOT NULL DEFAULT '{}',
    error_message TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS agent_logs (
    log_id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL,
    agent_name TEXT NOT NULL,
    role TEXT NOT NULL,
    task_name TEXT NOT NULL,
    input_summary TEXT NOT NULL,
    output_summary TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    status TEXT NOT NULL,
    revision_number INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS n8n_logs (
    event_id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    status TEXT NOT NULL,
    summary TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    timestamp TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS quiz_attempts (
    attempt_id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL,
    student_email TEXT NOT NULL,
    student_name TEXT NOT NULL,
    course_name TEXT NOT NULL,
    topic TEXT NOT NULL,
    score INTEGER NOT NULL,
    total_questions INTEGER NOT NULL,
    percentage INTEGER NOT NULL,
    answers_json TEXT NOT NULL,
    completed_at TEXT NOT NULL
  );
`);

// Lightweight schema migration for existing SQLite databases
const jobColumns = db.prepare('PRAGMA table_info(jobs)').all() as Array<{ name: string }>;
const jobColNames = new Set(jobColumns.map((c) => c.name));
if (!jobColNames.has('study_plan_json')) {
  db.exec('ALTER TABLE jobs ADD COLUMN study_plan_json TEXT');
}
if (!jobColNames.has('draft_revision_snapshot_json')) {
  db.exec('ALTER TABLE jobs ADD COLUMN draft_revision_snapshot_json TEXT');
}

export interface QuizAttemptRow {
  attempt_id: string;
  job_id: string;
  student_email: string;
  student_name: string;
  course_name: string;
  topic: string;
  score: number;
  total_questions: number;
  percentage: number;
  answers_json: string;
  completed_at: string;
}


export interface DocumentRow {
  document_id: string;
  filename: string;
  file_type: string;
  category: string;
  file_size: number;
  status: string;
  extracted_text: string;
  chunk_count: number;
  error_message: string | null;
  upload_timestamp: string;
}

export interface ChunkRow {
  chunk_id: string;
  document_id: string;
  filename: string;
  file_type: string;
  page_number: number | null;
  section_title: string | null;
  text: string;
  embedding_json: string;
  citation_tag: string;
  upload_timestamp: string;
}
