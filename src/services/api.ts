import type {
  AgentLogRow,
  DocumentItem,
  QuizAttemptItem,
  RetrievedPassage,
  ServiceHealthResponse,
  StudyJob,
  TeacherAnalyticsResponse,
} from '../types/study.ts';

const API_BASE = '/api';

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export const api = {
  getHealthServices: () => requestJson<ServiceHealthResponse>('/health/services'),

  toggleA2AAvailability: (simulate_unavailable: boolean) =>
    requestJson<{ simulate_unavailable: boolean }>('/health/a2a-toggle', {
      method: 'POST',
      body: JSON.stringify({ simulate_unavailable }),
    }),

  getDocuments: () => requestJson<{ documents: DocumentItem[] }>('/documents'),

  uploadDocumentFile: (file: File, category: string) => {
    const form = new FormData();
    form.append('file', file);
    form.append('category', category);
    return requestJson<{ message: string; document: DocumentItem }>('/documents/upload', {
      method: 'POST',
      body: form,
    });
  },

  uploadDocumentText: (filename: string, category: string, content: string) =>
    requestJson<{ message: string; document: DocumentItem }>('/documents/upload', {
      method: 'POST',
      body: JSON.stringify({ filename, category, content }),
    }),

  reindexDocument: (document_id: string) =>
    requestJson<{ message: string; chunk_count: number }>(`/documents/${document_id}/index`, {
      method: 'POST',
    }),

  deleteDocument: (document_id: string) =>
    requestJson<{ message: string }>(`/documents/${document_id}`, {
      method: 'DELETE',
    }),

  resetSampleDocuments: () =>
    requestJson<{ message: string; documents: DocumentItem[] }>('/documents/reset-samples', {
      method: 'POST',
    }),

  getJobs: () => requestJson<{ jobs: StudyJob[] }>('/study/jobs'),

  getJobById: (job_id: string) => requestJson<{ job: StudyJob }>(`/study/jobs/${job_id}`),

  getJobAgentLogs: (job_id: string) =>
    requestJson<{ job_id: string; agent_logs: AgentLogRow[] }>(`/study/jobs/${job_id}/agents`),

  generateStudyPackage: (payload: {
    course_name: string;
    requested_topic: string;
    document_ids?: string[];
    generation_settings: {
      learning_level: string;
      summary_length: string;
      num_questions: number;
      question_types: string[];
      difficulty: string;
      teacher_instructions?: string;
      demo_mode?: string;
    };
  }) =>
    requestJson<{ job: StudyJob }>('/study/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitTeacherDecision: (
    job_id: string,
    payload: {
      teacher_pin: string;
      decision: 'approved' | 'rejected' | 'revised';
      comment?: string;
      edited_content_analysis?: StudyJob['content_analysis'];
      edited_quiz_package?: StudyJob['quiz_package'];
      auto_trigger_n8n_email?: boolean;
      recipient_email?: string;
    }
  ) =>
    requestJson<{ job: StudyJob }>(`/study/jobs/${job_id}/teacher-decision`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  triggerN8nApprovedResult: (job_id: string, recipient_email?: string) =>
    requestJson<{
      approved: boolean;
      job_id: string;
      email_status: StudyJob['email_status'];
      error?: string;
    }>('/automation/n8n/approved-result', {
      method: 'POST',
      headers: {
        'X-N8N-Webhook-Secret': 'n8n-demo-secret-2026',
      },
      body: JSON.stringify({ job_id, recipient_email }),
    }),

  verifyEmailReceipt: (job_id: string, verification_note?: string) =>
    requestJson<{ email_status: StudyJob['email_status'] }>(
      `/automation/email/${job_id}/verify-receipt`,
      {
        method: 'POST',
        body: JSON.stringify({ verification_note }),
      }
    ),

  queryRagPlayground: (query: string, top_k = 5, similarity_threshold = 0.35) =>
    requestJson<{
      query: string;
      similarity_threshold: number;
      passages: RetrievedPassage[];
      missing_evidence: boolean;
      message: string;
    }>('/rag/query', {
      method: 'POST',
      body: JSON.stringify({ query, top_k, similarity_threshold }),
    }),

  askConceptTutor: (question: string, document_ids?: string[]) =>
    requestJson<{
      grounded: boolean;
      answer: string;
      citations: string[];
      retrieved_passages: RetrievedPassage[];
      model_used: string;
    }>('/study/ask', {
      method: 'POST',
      body: JSON.stringify({ question, document_ids }),
    }),

  getTeacherAnalytics: () => requestJson<TeacherAnalyticsResponse>('/teacher/analytics'),

  getStudentApprovedPackages: () =>
    requestJson<{ packages: StudyJob[] }>('/student/approved-packages'),

  getStudentQuizAttempts: (student_email?: string) =>
    requestJson<{ attempts: QuizAttemptItem[] }>(
      `/student/quiz-attempts${student_email ? `?student_email=${encodeURIComponent(student_email)}` : ''}`
    ),

  submitStudentQuizAttempt: (payload: {
    job_id: string;
    student_email: string;
    student_name: string;
    answers: Record<string, string>;
  }) =>
    requestJson<{ attempt: QuizAttemptItem }>('/student/quiz-attempts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
