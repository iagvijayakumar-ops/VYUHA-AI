export interface ChunkItem {
  chunk_id: string;
  page_number: number | null;
  section_title: string | null;
  citation_tag: string;
  preview_text: string;
  text: string;
}

export interface DocumentItem {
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
  chunks?: ChunkItem[];
}

export interface RetrievedPassage {
  chunk_id: string;
  document_id: string;
  filename: string;
  file_type: string;
  page_number: number | null;
  section_title: string | null;
  page_or_section: string;
  text: string;
  similarity: number;
  citation_tag: string;
}

export interface ContentAnalystOutput {
  course: string;
  requested_topic: string;
  topic_overview: string;
  topic_outline: Array<{
    heading: string;
    subtopics: string[];
    evidence_ids: string[];
  }>;
  learning_objectives: string[];
  notes: Array<{
    section_heading: string;
    explanation: string;
    step_by_step: string[];
    examples: string[];
    evidence_ids: string[];
    citations: string[];
  }>;
  key_terms: Array<{
    term: string;
    definition: string;
    evidence_id: string;
    citation: string;
  }>;
  key_revision_points: string[];
  coverage_gaps: string[];
}

export interface QuizQuestionItem {
  question_id: string;
  topic: string;
  question_type: 'mcq' | 'true_false' | 'short_answer';
  difficulty: 'easy' | 'medium' | 'hard';
  question: string;
  options: string[];
  correct_answer: string;
  explanation: string;
  evidence_ids: string[];
  citation_list: string[];
}

export interface QuizCreatorOutput {
  questions: QuizQuestionItem[];
  question_coverage: string[];
  generation_warnings: string[];
}

export interface AccuracyReviewerOutput {
  review_status: 'passed' | 'needs_revision' | 'human_review_required';
  verified_items: string[];
  unsupported_items: Array<{
    item_id: string;
    item_type: 'note' | 'question';
    reason: string;
    target_agent: string;
  }>;
  contradictions: Array<{
    topic_area: string;
    source_a: string;
    claim_a: string;
    source_b: string;
    claim_b: string;
  }>;
  corrections: Array<{
    item_id: string;
    target_agent: string;
    instruction: string;
  }>;
  review_summary: string;
  human_review_reason: string | null;
}

export interface StudyPlannerOutput {
  total_estimated_minutes: number;
  spaced_repetition_schedule: Array<{
    stage: string;
    day_offset: string;
    focus: string;
    duration_minutes: number;
    activities: string[];
    evidence_ids: string[];
  }>;
  flashcards: Array<{
    card_id: string;
    front: string;
    back: string;
    difficulty: 'easy' | 'medium' | 'hard';
    evidence_id: string;
    citation_tag: string;
  }>;
  mastery_tip: string;
}

export interface DraftRevisionSnapshot {
  flagged_revision: number;
  flagged_question: QuizQuestionItem;
  reviewer_reason: string;
  correction_instruction: string;
}

export interface A2ASpecialistAssessment {
  specialist_status: string;
  supports_topic: boolean;
  confidence_score: number;
  has_contradictions: boolean;
  contradiction_details: Array<{
    topic_area: string;
    source_a: string;
    claim_a: string;
    source_b: string;
    claim_b: string;
  }>;
  ambiguous_items: string[];
  verified_chunk_ids: string[];
  recommendation: string;
  summary: string;
  specialist_pid: number | null;
  main_app_pid: number;
  endpoint_url: string;
  timestamp: string;
  error?: string;
}

export interface StudyJob {
  job_id: string;
  request_id: string;
  course_name: string;
  requested_topic: string;
  generation_settings: {
    learning_level: string;
    summary_length: string;
    num_questions: number;
    question_types: string[];
    difficulty: string;
    teacher_instructions?: string;
    demo_mode?: string;
  };
  retrieved_passages: RetrievedPassage[];
  content_analysis: ContentAnalystOutput | null;
  a2a_result: A2ASpecialistAssessment | null;
  quiz_package: QuizCreatorOutput | null;
  reviewer_result: AccuracyReviewerOutput | null;
  study_plan: StudyPlannerOutput | null;
  draft_revision_snapshot: DraftRevisionSnapshot | null;
  revision_count: number;
  workflow_status: string;
  human_review_required: boolean;
  human_review_reason: string | null;
  teacher_decision: 'pending' | 'approved' | 'rejected' | 'revised';
  teacher_comment: string | null;
  approved_package: {
    content_analysis: ContentAnalystOutput | null;
    quiz_package: QuizCreatorOutput | null;
    reviewer_result: AccuracyReviewerOutput | null;
    approved_at?: string;
    approved_by?: string;
  } | null;
  revision_history: Array<{
    revision_number: number;
    timestamp: string;
    actor: string;
    action: string;
    details: string;
  }>;
  email_status: {
    status: 'not_sent' | 'blocked_unapproved' | 'sent' | 'received_verified' | 'failed';
    message_id?: string;
    recipient?: string;
    subject?: string;
    sent_at?: string;
    verified_at?: string;
    verification_method?: string;
    preview_body?: string;
    error?: string;
  };
  error: string | null;
}

export interface AgentLogRow {
  log_id: string;
  job_id: string;
  agent_name: string;
  role: string;
  task_name: string;
  input_summary: string;
  output_summary: string;
  start_time: string;
  end_time: string;
  status: string;
  revision_number: number;
}

export interface ServiceHealthResponse {
  backend: {
    status: string;
    pid: number;
    database: string;
  };
  a2a_specialist: {
    status: string;
    url: string;
    specialist_pid: number | null;
    main_app_pid: number;
    separate_process_verified: boolean;
    protocol: string;
    simulate_unavailable: boolean;
    error: string | null;
  };
  rag_vector_store: {
    status: string;
    engine: string;
    embedding_model: string;
    documents_count: number;
    chunks_count: number;
  };
  n8n_automation: {
    status: string;
    webhook_url: string;
    workflow_export_path: string;
    auth_header_required: string;
  };
  email_service: {
    status: string;
    recipient_inbox: string;
    note: string;
  };
  llm_provider: {
    status: string;
    model: string;
  };
}

export interface QuizAttemptDetail {
  question_id: string;
  question: string;
  difficulty: string;
  selected_answer: string;
  correct_answer: string;
  is_correct: boolean;
  explanation: string;
  citation_list: string[];
}

export interface QuizAttemptItem {
  attempt_id: string;
  job_id: string;
  student_email: string;
  student_name: string;
  course_name: string;
  topic: string;
  score: number;
  total_questions: number;
  percentage: number;
  answers: Record<string, string>;
  detailed_results?: QuizAttemptDetail[];
  completed_at: string;
}

export interface TeacherAnalyticsResponse {
  total_documents: number;
  total_jobs: number;
  approved_packages_count: number;
  pending_approvals_count: number;
  total_quiz_attempts: number;
  average_quiz_score: number;
  approved_question_bank: Array<
    QuizQuestionItem & {
      job_id: string;
      course_name: string;
      requested_topic: string;
      approved_at: string | null;
    }
  >;
}

export interface DemoUserSession {
  role: 'teacher' | 'student';
  email: string;
  name: string;
  department: string;
  loggedInAt: string;
}

