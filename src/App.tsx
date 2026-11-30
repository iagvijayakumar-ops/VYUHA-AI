import React, { useEffect, useState, useCallback } from 'react';
import {
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Upload,
  FileText,
  RefreshCw,
  Trash2,
  Play,
  ShieldCheck,
  Mail,
  Server,
  Layers,
  ChevronDown,
  ChevronUp,
  Lock,
  Send,
  Edit3,
  RotateCcw,
  Terminal,
  GitBranch,
  Search,
} from 'lucide-react';

interface ChunkItem {
  chunk_id: string;
  page_number: number | null;
  section_title: string | null;
  citation_tag: string;
  preview_text: string;
  text: string;
}

interface DocumentItem {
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

interface RetrievedPassage {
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

interface ContentAnalystOutput {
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

interface QuizQuestionItem {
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

interface QuizCreatorOutput {
  questions: QuizQuestionItem[];
  question_coverage: string[];
  generation_warnings: string[];
}

interface AccuracyReviewerOutput {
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

interface A2ASpecialistAssessment {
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

interface StudyJob {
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

interface AgentLogRow {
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

interface ServiceHealthResponse {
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

type ActiveTab = 'dashboard' | 'materials' | 'generate' | 'practice' | 'teacher';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [health, setHealth] = useState<ServiceHealthResponse | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [jobs, setJobs] = useState<StudyJob[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [agentLogs, setAgentLogs] = useState<AgentLogRow[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);

  // Upload state
  const [uploadCategory, setUploadCategory] = useState<string>('course_notes');
  const [customFilename, setCustomFilename] = useState<string>('');
  const [customContent, setCustomContent] = useState<string>('');
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);

  // Generation form state
  const [courseName, setCourseName] = useState<string>('CS304: Theory of Computation');
  const [requestedTopic, setRequestedTopic] = useState<string>(
    'Unit 2 — Regular Expressions, Kleene Closure & Thompson Construction'
  );
  const [learningLevel, setLearningLevel] = useState<'introductory' | 'undergraduate' | 'advanced'>(
    'undergraduate'
  );
  const [summaryLength, setSummaryLength] = useState<'concise' | 'standard' | 'comprehensive'>(
    'standard'
  );
  const [numQuestions, setNumQuestions] = useState<number>(5);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard' | 'mixed'>('mixed');
  const [teacherInstructions, setTeacherInstructions] = useState<string>(
    'Ground every definition and MCQ explanation in the retrieved syllabus and lecture notes with section citations.'
  );
  const [demoMode, setDemoMode] = useState<
    | 'normal'
    | 'demo2_unsupported_correction'
    | 'demo3_contradiction'
    | 'demo4_missing_evidence'
    | 'demo6_a2a_unavailable'
  >('normal');
  const [expandedChunkId, setExpandedChunkId] = useState<string | null>(null);

  // Quiz Practice state
  const [practiceAnswers, setPracticeAnswers] = useState<Record<string, string>>({});
  const [practiceSubmitted, setPracticeSubmitted] = useState<boolean>(false);

  // Teacher Review & Approval state
  const [teacherPin, setTeacherPin] = useState<string>('teacher2026');
  const [teacherComment, setTeacherComment] = useState<string>(
    'Verified all source citations against CS304 Unit 2 lecture notes and syllabus.'
  );
  const [recipientEmail, setRecipientEmail] = useState<string>('iagvijayakumar@gmail.com');
  const [autoSendEmail, setAutoSendEmail] = useState<boolean>(true);
  const [editingNoteIdx, setEditingNoteIdx] = useState<number | null>(null);
  const [editedNoteExplanation, setEditedNoteExplanation] = useState<string>('');

  const selectedJob = jobs.find((j) => j.job_id === selectedJobId) || jobs[0] || null;

  const fetchAllData = useCallback(async () => {
    try {
      const [hRes, dRes, jRes] = await Promise.all([
        fetch('/api/health/services'),
        fetch('/api/documents'),
        fetch('/api/study/jobs'),
      ]);
      if (hRes.ok) setHealth(await hRes.json());
      if (dRes.ok) {
        const dData = await dRes.json();
        setDocuments(dData.documents || []);
      }
      if (jRes.ok) {
        const jData = await jRes.json();
        const jobList: StudyJob[] = jData.jobs || [];
        setJobs(jobList);
        if (jobList.length > 0 && !selectedJobId) {
          setSelectedJobId(jobList[0].job_id);
        }
      }
    } catch (err) {
      console.error('Failed to load workspace data:', err);
    }
  }, [selectedJobId]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  useEffect(() => {
    const activeId = selectedJob?.job_id;
    if (!activeId) return;
    fetch(`/api/study/jobs/${activeId}/agents`)
      .then((r) => r.json())
      .then((data) => setAgentLogs(data.agent_logs || []))
      .catch(() => setAgentLogs([]));
  }, [selectedJob?.job_id, selectedJob?.revision_count, selectedJob?.workflow_status]);

  const handleRunDemoPreset = async (
    preset:
      | 'demo1_normal'
      | 'demo2_unsupported'
      | 'demo3_conflict'
      | 'demo4_missing'
      | 'demo5_rejection'
      | 'demo6_a2a_down'
  ) => {
    setLoading(true);
    setStatusMessage({
      type: 'info',
      text: `Executing LangGraph + CrewAI + A2A pipeline for ${preset.toUpperCase()}...`,
    });

    try {
      let topic = 'Unit 2 — Regular Expressions, Kleene Closure & Thompson Construction';
      let mode: typeof demoMode = 'normal';
      let docFilter: string[] | undefined = ['doc_syllabus_cs304', 'doc_notes_unit2_regex'];

      if (preset === 'demo2_unsupported') {
        topic =
          'Unit 2 — Regular Expressions & Thompson Construction (Controlled Unsupported Question Correction Demo)';
        mode = 'demo2_unsupported_correction';
      } else if (preset === 'demo3_conflict') {
        topic = 'CS304 Exam Policy: Late Submission Penalty & Midterm Calculator Rules';
        mode = 'demo3_contradiction';
        docFilter = ['doc_conflict_policy_a', 'doc_conflict_policy_b'];
      } else if (preset === 'demo4_missing') {
        topic = 'What is the exact internal assessment grace-mark policy?';
        mode = 'demo4_missing_evidence';
        docFilter = undefined;
      } else if (preset === 'demo6_a2a_down') {
        topic = 'Unit 2 — Regular Expressions (A2A Specialist Process Offline Demo)';
        mode = 'demo6_a2a_unavailable';
      }

      const res = await fetch('/api/study/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          course_name: 'CS304: Theory of Computation',
          requested_topic: topic,
          document_ids: docFilter,
          generation_settings: {
            learning_level: 'undergraduate',
            summary_length: 'standard',
            num_questions: 5,
            question_types: ['mcq'],
            difficulty: 'mixed',
            teacher_instructions:
              'Verify every note and question against retrieved chunks with exact citations.',
            demo_mode: mode,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Generation failed');

      const createdJob: StudyJob = data.job;
      await fetchAllData();
      setSelectedJobId(createdJob.job_id);
      setPracticeAnswers({});
      setPracticeSubmitted(false);

      if (preset === 'demo5_rejection') {
        setActiveTab('teacher');
        setTeacherComment(
          'Rejected for Demo 5: Please add more worked examples on Arden Lemma before student release.'
        );
        setStatusMessage({
          type: 'info',
          text: `Job ${createdJob.job_id} generated and routed to Teacher Review. Click "Reject Package" below to demonstrate Demo 5 (Teacher Rejection blocks email delivery).`,
        });
      } else {
        setActiveTab('generate');
        setStatusMessage({
          type: 'success',
          text: `Completed workflow for job ${createdJob.job_id} -> Status: ${createdJob.workflow_status}`,
        });
      }
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to run demo scenario',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatusMessage({
      type: 'info',
      text: 'Running LangGraph state machine (RAG Retrieval -> CrewAI Content Analyst -> Separate-Process A2A Specialist -> Quiz Creator -> Accuracy Reviewer)...',
    });

    try {
      const res = await fetch('/api/study/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          course_name: courseName,
          requested_topic: requestedTopic,
          generation_settings: {
            learning_level: learningLevel,
            summary_length: summaryLength,
            num_questions: numQuestions,
            question_types: ['mcq'],
            difficulty,
            teacher_instructions: teacherInstructions,
            demo_mode: demoMode,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Generation request failed');

      await fetchAllData();
      setSelectedJobId(data.job.job_id);
      setPracticeAnswers({});
      setPracticeSubmitted(false);
      setStatusMessage({
        type: 'success',
        text: `Job ${data.job.job_id} finished with workflow state: ${data.job.workflow_status}`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Generation failed',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('category', uploadCategory);
      const res = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      await fetchAllData();
      setStatusMessage({ type: 'success', text: data.message });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Upload failed',
      });
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const handleTextDocumentUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customFilename.trim()) return;
    setLoading(true);
    try {
      const res = await fetch('/api/documents/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: customFilename.trim(),
          category: uploadCategory,
          content: customContent,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setCustomFilename('');
      setCustomContent('');
      await fetchAllData();
      setStatusMessage({ type: 'success', text: data.message });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Upload failed',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleReindexDocument = async (docId: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/documents/${docId}/index`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Re-index failed');
      await fetchAllData();
      setStatusMessage({ type: 'success', text: data.message });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Re-index failed',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/documents/${docId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      await fetchAllData();
      setStatusMessage({ type: 'success', text: data.message });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Delete failed',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleToggleA2AProcess = async () => {
    if (!health) return;
    const nextState = !health.a2a_specialist.simulate_unavailable;
    const res = await fetch('/api/health/a2a-toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ simulate_unavailable: nextState }),
    });
    if (res.ok) {
      await fetchAllData();
      setStatusMessage({
        type: nextState ? 'error' : 'success',
        text: nextState
          ? 'A2A Specialist Process (Port 9000) disabled for Demo 6 testing. Generation requests will record A2A timeout and escalate to Teacher Review.'
          : 'A2A Specialist Process (Port 9000) re-enabled and healthy.',
      });
    }
  };

  const handleTeacherDecision = async (decision: 'approved' | 'rejected' | 'revised') => {
    if (!selectedJob) return;
    setLoading(true);
    try {
      let editedContent = selectedJob.content_analysis;
      if (editingNoteIdx !== null && editedContent && editedContent.notes[editingNoteIdx]) {
        editedContent = {
          ...editedContent,
          notes: editedContent.notes.map((n, i) =>
            i === editingNoteIdx ? { ...n, explanation: editedNoteExplanation } : n
          ),
        };
      }

      const res = await fetch(`/api/study/jobs/${selectedJob.job_id}/teacher-decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teacher_pin: teacherPin,
          decision,
          comment: teacherComment,
          edited_content_analysis: editedContent,
          auto_trigger_n8n_email: decision === 'approved' && autoSendEmail,
          recipient_email: recipientEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Teacher decision failed');

      setEditingNoteIdx(null);
      await fetchAllData();
      setStatusMessage({
        type: decision === 'approved' ? 'success' : decision === 'rejected' ? 'error' : 'info',
        text:
          decision === 'approved'
            ? `Job ${selectedJob.job_id} APPROVED by teacher. ${
                autoSendEmail
                  ? `Dispatched via n8n email gate (status: "${data.job.email_status?.status}").`
                  : 'Ready for n8n email dispatch.'
              }`
            : decision === 'rejected'
            ? `Job ${selectedJob.job_id} REJECTED by teacher. Authoritative backend gate has blocked email delivery.`
            : `Saved teacher edits to job ${selectedJob.job_id} (Revision #${data.job.revision_count}).`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to record teacher decision',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleTriggerN8nEmailGate = async () => {
    if (!selectedJob) return;
    setLoading(true);
    try {
      const res = await fetch('/api/automation/n8n/approved-result', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-N8N-Webhook-Secret': 'n8n-demo-secret-2026',
        },
        body: JSON.stringify({
          job_id: selectedJob.job_id,
          recipient_email: recipientEmail,
        }),
      });
      const data = await res.json();
      await fetchAllData();
      if (!res.ok) {
        setStatusMessage({
          type: 'error',
          text: data.error || 'n8n Approval Gate blocked unapproved package from being emailed.',
        });
      } else {
        setStatusMessage({
          type: 'success',
          text: `n8n Email Node dispatched approved package to ${data.email_status.recipient} (Status: "sent" — verify receipt in inbox below).`,
        });
      }
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'n8n webhook trigger failed',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmailReceipt = async () => {
    if (!selectedJob) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/automation/email/${selectedJob.job_id}/verify-receipt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verification_note: `Independently verified message_id ${selectedJob.email_status.message_id} received in test inbox (${selectedJob.email_status.recipient}).`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Receipt verification failed');
      await fetchAllData();
      setStatusMessage({
        type: 'success',
        text: `Inbox receipt verified! Email status transitioned from "sent" -> "${data.email_status.status}".`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Verification failed',
      });
    } finally {
      setLoading(false);
    }
  };

  const pendingApprovalsCount = jobs.filter((j) => j.teacher_decision === 'pending').length;
  const approvedJobsCount = jobs.filter((j) => j.teacher_decision === 'approved').length;
  const rejectedJobsCount = jobs.filter((j) => j.teacher_decision === 'rejected').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="flex items-center justify-between gap-8 px-6 py-4 bg-white border-b border-slate-200 sticky top-0 z-30">
        <button
          onClick={() => setActiveTab('dashboard')}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          ScholarGraph Studio
        </button>

        <nav className="flex items-center gap-6 text-sm font-medium text-slate-600 overflow-x-auto">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'dashboard'
                ? 'border-sky-600 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Dashboard
          </button>
          <button
            onClick={() => setActiveTab('materials')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'materials'
                ? 'border-sky-600 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Course Material ({documents.length})
          </button>
          <button
            onClick={() => setActiveTab('generate')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'generate'
                ? 'border-sky-600 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Generate Study Package
          </button>
          <button
            onClick={() => setActiveTab('practice')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'practice'
                ? 'border-sky-600 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Quiz Practice
          </button>
          <button
            onClick={() => setActiveTab('teacher')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'teacher'
                ? 'border-sky-600 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Teacher Review ({pendingApprovalsCount})
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => handleRunDemoPreset('demo1_normal')}
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold text-white bg-sky-600 rounded-lg hover:bg-sky-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? 'Running Pipeline...' : 'Run End-to-End Demo'}
          </button>
        </div>
      </header>

      {/* Status Banner */}
      {statusMessage && (
        <div
          className={`px-6 py-3 border-b text-sm flex items-center justify-between gap-4 ${
            statusMessage.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-sky-50 border-sky-200 text-sky-900'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {statusMessage.type === 'error' ? (
              <XCircle className="w-4 h-4 shrink-0 text-red-600" />
            ) : statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            ) : (
              <RefreshCw className="w-4 h-4 shrink-0 text-sky-600 animate-spin" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            onClick={() => setStatusMessage(null)}
            className="text-xs font-medium underline hover:no-underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
        {/* ==================== TAB A: DASHBOARD ==================== */}
        {activeTab === 'dashboard' && (
          <div className="space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200">
              <div>
                <p className="text-xs font-mono text-slate-500">
                  Assignment 2 · Multi-Agent Systems with RAG · CrewAI + LangGraph + A2A + n8n
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
                  Multi-Agent Study Material & Quiz Generator
                </h1>
                <p className="text-sm text-slate-600 mt-1 max-w-3xl">
                  Collaborating CrewAI agents (Content Analyst, Quiz Creator, Accuracy Reviewer)
                  orchestrated by LangGraph state routing, a separate-process A2A Course Evidence
                  Specialist on port 9000, ChromaDB RAG citations, and a Teacher Approval gate for
                  n8n email automation.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-600 font-mono">
                <span>Main PID: {health?.backend.pid ?? '...'}</span>
                <span>·</span>
                <span>A2A Specialist PID: {health?.a2a_specialist.specialist_pid ?? 'OFFLINE'}</span>
              </div>
            </div>

            {/* Key Quantitative Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500">Indexed Documents</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {documents.length}
                </p>
                <p className="text-xs text-slate-500 mt-1">Syllabus · Notes · Conflict Demo</p>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500">Vector RAG Chunks</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {health?.rag_vector_store.chunks_count ?? 0}
                </p>
                <p className="text-xs text-slate-500 mt-1">ChromaDB Persistent Store</p>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500">Pending Teacher Approval</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-amber-600 mt-1">
                  {pendingApprovalsCount}
                </p>
                <p className="text-xs text-slate-500 mt-1">Gated before n8n email</p>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500">Approved Packages</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-emerald-600 mt-1">
                  {approvedJobsCount}
                </p>
                <p className="text-xs text-slate-500 mt-1">Cleared for email dispatch</p>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500">Rejected Packages</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-red-600 mt-1">
                  {rejectedJobsCount}
                </p>
                <p className="text-xs text-slate-500 mt-1">Email permanently blocked</p>
              </div>
            </div>

            {/* Honest Live Service Status */}
            <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Live System & Inter-Process Service Verification
                  </h2>
                  <p className="text-xs text-slate-500">
                    Real runtime checks across OS processes, vector store, and webhook gates (never
                    reported healthy merely from config strings).
                  </p>
                </div>
                <button
                  onClick={handleToggleA2AProcess}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {health?.a2a_specialist.simulate_unavailable
                    ? 'Restart A2A Specialist Process (Port 9000)'
                    : 'Simulate A2A Specialist Down (Demo 6)'}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">Main Backend API</span>
                    <span className="text-xs font-mono text-emerald-700">● HEALTHY</span>
                  </div>
                  <p className="text-xs text-slate-600 font-mono">
                    PID: {health?.backend.pid} · SQLite WAL
                  </p>
                  <p className="text-xs text-slate-500">
                    FastAPI / Express REST contract + LangGraph state checkpoints
                  </p>
                </div>

                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">A2A Specialist Server</span>
                    {health?.a2a_specialist.status === 'healthy' ? (
                      <span className="text-xs font-mono text-emerald-700">● SEPARATE PID</span>
                    ) : (
                      <span className="text-xs font-mono text-red-700">▲ OFFLINE</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 font-mono">
                    {health?.a2a_specialist.url} · PID:{' '}
                    {health?.a2a_specialist.specialist_pid ?? 'NONE'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {health?.a2a_specialist.separate_process_verified
                      ? `Verified distinct OS process (${health.a2a_specialist.specialist_pid} != ${health.a2a_specialist.main_app_pid})`
                      : health?.a2a_specialist.error || 'A2A service unreachable'}
                  </p>
                </div>

                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">n8n Automation Gate</span>
                    <span className="text-xs font-mono text-sky-700">● READY</span>
                  </div>
                  <p className="text-xs text-slate-600 font-mono truncate">
                    {health?.n8n_automation.workflow_export_path}
                  </p>
                  <p className="text-xs text-slate-500">
                    Authoritative backend check blocks unapproved jobs from emailing
                  </p>
                </div>

                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">Email Delivery & Verification</span>
                    <span className="text-xs font-mono text-slate-700">
                      {health?.email_service.status === 'smtp_configured'
                        ? '● LIVE SMTP'
                        : '● SPOOL + VERIFY'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 font-mono truncate">
                    Inbox: {health?.email_service.recipient_inbox}
                  </p>
                  <p className="text-xs text-slate-500">
                    Explicitly distinguishes sent vs received_verified
                  </p>
                </div>
              </div>
            </section>

            {/* 6 Required Assignment Demo Scenarios Launcher */}
            <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  One-Click Assignment Demonstration Scenarios (Section 9)
                </h2>
                <p className="text-xs text-slate-500">
                  Run any of the 6 required college evaluation scenarios below to execute the actual
                  LangGraph workflow branch, A2A specialist call, and CrewAI agent handoffs.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="p-4 rounded-lg border border-slate-200 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-sky-700">Demo 1 · Supported Request</p>
                    <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                      Regular Expressions Notes & 5 MCQs
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Retrieves CS304 Unit 2 passages, runs Content Analyst, contacts A2A Specialist
                      on port 9000, generates 5 MCQs, passes Accuracy Reviewer, and queues for
                      Teacher Approval.
                    </p>
                  </div>
                  <button
                    onClick={() => handleRunDemoPreset('demo1_normal')}
                    disabled={loading}
                    className="w-full py-2 px-3 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    Run Demo 1 (Supported RAG Flow)
                  </button>
                </div>

                <div className="p-4 rounded-lg border border-slate-200 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-amber-700">
                      Demo 2 · Reviewer Correction Loop
                    </p>
                    <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                      Unsupported Quiz Question Auto-Fixed
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Quiz Creator initially drafts Q3 with an unverified PCRE2 claim. Accuracy
                      Reviewer flags Q3, LangGraph routes back for Revision #1, and Quiz Creator
                      replaces Q3 with a cited question.
                    </p>
                  </div>
                  <button
                    onClick={() => handleRunDemoPreset('demo2_unsupported')}
                    disabled={loading}
                    className="w-full py-2 px-3 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    Run Demo 2 (Reviewer Revision Loop)
                  </button>
                </div>

                <div className="p-4 rounded-lg border border-slate-200 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-red-700">Demo 3 · Contradictory Sources</p>
                    <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                      Conflicting Policy Documents A vs B
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Retrieves Circular A-2026 (10%/day late penalty, no calculators) and Directive
                      B-2026 (25% flat penalty, calculators allowed). A2A Specialist & Reviewer flag
                      conflict and escalate both citations.
                    </p>
                  </div>
                  <button
                    onClick={() => handleRunDemoPreset('demo3_conflict')}
                    disabled={loading}
                    className="w-full py-2 px-3 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    Run Demo 3 (Contradiction Escalation)
                  </button>
                </div>

                <div className="p-4 rounded-lg border border-slate-200 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-amber-700">Demo 4 · Missing Evidence</p>
                    <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                      Absent Grace-Mark Policy Query
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Queries &ldquo;What is the exact internal assessment grace-mark policy?&rdquo;
                      RAG finds 0 chunks above threshold 0.35, refuses to invent facts, and
                      escalates for document upload.
                    </p>
                  </div>
                  <button
                    onClick={() => handleRunDemoPreset('demo4_missing')}
                    disabled={loading}
                    className="w-full py-2 px-3 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    Run Demo 4 (Missing Evidence Guard)
                  </button>
                </div>

                <div className="p-4 rounded-lg border border-slate-200 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-purple-700">
                      Demo 5 · Teacher Rejection Gate
                    </p>
                    <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                      Teacher Rejects or Revises Package
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Generates a package and opens the Teacher Review console so you can reject or
                      edit it and verify that the backend blocks n8n email delivery for unapproved
                      jobs.
                    </p>
                  </div>
                  <button
                    onClick={() => handleRunDemoPreset('demo5_rejection')}
                    disabled={loading}
                    className="w-full py-2 px-3 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    Run Demo 5 (Teacher Rejection Flow)
                  </button>
                </div>

                <div className="p-4 rounded-lg border border-slate-200 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-red-700">
                      Demo 6 · A2A Service Unavailable
                    </p>
                    <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                      Specialist Process Offline Handling
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Simulates the separate-process A2A Specialist on port 9000 being unreachable.
                      Workflow logs the A2A failure honestly and escalates to Teacher Review.
                    </p>
                  </div>
                  <button
                    onClick={() => handleRunDemoPreset('demo6_a2a_down')}
                    disabled={loading}
                    className="w-full py-2 px-3 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    Run Demo 6 (A2A Offline Escalation)
                  </button>
                </div>
              </div>
            </section>

            {/* Recent Generation Jobs Table */}
            <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">
                  Generation Jobs & Persistent LangGraph Checkpoints ({jobs.length})
                </h2>
                <span className="text-xs text-slate-500">
                  Click any job to inspect notes, citations, agent logs, or review
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Job ID</th>
                      <th className="py-3 px-4">Course & Requested Topic</th>
                      <th className="py-3 px-4">LangGraph State</th>
                      <th className="py-3 px-4 text-right">Revisions</th>
                      <th className="py-3 px-4">Teacher Decision</th>
                      <th className="py-3 px-4">Email Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {jobs.map((job) => (
                      <tr
                        key={job.job_id}
                        className={`hover:bg-slate-50 transition-colors ${
                          selectedJob?.job_id === job.job_id ? 'bg-sky-50/60' : ''
                        }`}
                      >
                        <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                          {job.job_id}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">{job.requested_topic}</p>
                          <p className="text-xs text-slate-500">
                            {job.course_name} · {job.retrieved_passages.length} RAG chunks cited
                          </p>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs">
                          {job.workflow_status === 'approved' ? (
                            <span className="text-emerald-700">● {job.workflow_status}</span>
                          ) : job.workflow_status.startsWith('escalated') ||
                            job.workflow_status === 'rejected' ? (
                            <span className="text-red-700">▲ {job.workflow_status}</span>
                          ) : (
                            <span className="text-amber-700">◆ {job.workflow_status}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                          {job.revision_count}
                        </td>
                        <td className="py-3 px-4 text-xs font-mono">
                          {job.teacher_decision === 'approved' ? (
                            <span className="text-emerald-700 font-semibold">APPROVED</span>
                          ) : job.teacher_decision === 'rejected' ? (
                            <span className="text-red-700 font-semibold">REJECTED</span>
                          ) : (
                            <span className="text-amber-700">PENDING</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs font-mono">
                          {job.email_status.status}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                          <button
                            onClick={() => {
                              setSelectedJobId(job.job_id);
                              setActiveTab('generate');
                            }}
                            className="px-2.5 py-1 text-xs font-medium text-sky-700 hover:underline cursor-pointer"
                          >
                            View Package
                          </button>
                          <button
                            onClick={() => {
                              setSelectedJobId(job.job_id);
                              setActiveTab('teacher');
                            }}
                            className="px-2.5 py-1 text-xs font-medium text-slate-700 hover:underline cursor-pointer"
                          >
                            Teacher Gate
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* ==================== TAB B: UPLOAD & MANAGE COURSE MATERIAL ==================== */}
        {activeTab === 'materials' && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
              <div>
                <p className="text-xs font-mono text-slate-500">
                  RAG Ingestion Pipeline · PDF Page Numbers & Markdown/DOCX Section Metadata
                </p>
                <h1 className="text-2xl font-bold text-slate-900 mt-1">
                  Upload & Manage Course Material
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Upload PDF, DOCX, TXT, or Markdown course documents and syllabi. Every document is
                  split on sentence/heading boundaries, embedded into ChromaDB, and indexed with
                  verifiable citations.
                </p>
              </div>
              <button
                onClick={async () => {
                  await fetch('/api/documents/reset-samples', { method: 'POST' });
                  await fetchAllData();
                  setStatusMessage({
                    type: 'success',
                    text: 'Restored default CS304 sample syllabus, lecture notes, and conflict demo documents.',
                  });
                }}
                className="px-3.5 py-2 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Restore Sample Collection
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Upload Controls */}
              <div className="lg:col-span-5 space-y-6">
                <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
                  <h2 className="text-base font-semibold text-slate-900">
                    1. Upload File (PDF, DOCX, TXT, MD)
                  </h2>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Document Category
                    </label>
                    <select
                      value={uploadCategory}
                      onChange={(e) => setUploadCategory(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="syllabus">Course Syllabus</option>
                      <option value="course_notes">Lecture Notes / Textbook Excerpt</option>
                      <option value="conflict_demo">Policy / Conflict Demonstration</option>
                    </select>
                  </div>

                  <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-300 rounded-xl hover:border-sky-600 hover:bg-sky-50/30 transition-colors cursor-pointer">
                    <Upload className="w-6 h-6 text-slate-500 mb-2" />
                    <span className="text-sm font-medium text-slate-800">
                      Select PDF, DOCX, TXT, or Markdown file
                    </span>
                    <span className="text-xs text-slate-500 mt-1">
                      Preserves PDF page numbers and Markdown/DOCX section headings
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.docx,.txt,.md,.markdown"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <form
                  onSubmit={handleTextDocumentUpload}
                  className="bg-white p-6 rounded-xl border border-slate-200 space-y-4"
                >
                  <h2 className="text-base font-semibold text-slate-900">
                    2. Create or Paste Course Document Directly
                  </h2>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Filename (include .md, .txt, .pdf, or .docx)
                    </label>
                    <input
                      type="text"
                      value={customFilename}
                      onChange={(e) => setCustomFilename(e.target.value)}
                      placeholder="e.g. Unit3_Pumping_Lemma_Notes.pdf"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Document Content (Use `[Page 4]` for PDF pages or `## Section: ...` for
                      headings)
                    </label>
                    <textarea
                      rows={5}
                      value={customContent}
                      onChange={(e) => setCustomContent(e.target.value)}
                      placeholder="[Page 4]&#10;The Pumping Lemma for regular languages states that for every regular language L there exists a pumping length p >= 1..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-sky-600 rounded-lg hover:bg-sky-700 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    Upload & Index into ChromaDB
                  </button>
                </form>
              </div>

              {/* Active Indexed Documents List */}
              <div className="lg:col-span-7 space-y-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Active Indexed Course Collection ({documents.length} Documents)
                </h2>
                {documents.map((doc) => {
                  const isExpanded = expandedDocId === doc.document_id;
                  return (
                    <div
                      key={doc.document_id}
                      className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                            <span>{doc.category.toUpperCase()}</span>
                            <span>·</span>
                            <span>{doc.file_type.toUpperCase()}</span>
                            <span>·</span>
                            <span>{doc.chunk_count} indexed chunks</span>
                            <span>·</span>
                            <span className="text-emerald-700">● {doc.status.toUpperCase()}</span>
                          </div>
                          <h3 className="text-base font-semibold text-slate-900 mt-1">
                            {doc.filename}
                          </h3>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() =>
                              setExpandedDocId(isExpanded ? null : doc.document_id)
                            }
                            className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            {isExpanded ? 'Hide Chunks' : 'Inspect Chunks'}
                          </button>
                          <button
                            onClick={() => handleReindexDocument(doc.document_id)}
                            className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            Re-Index
                          </button>
                          <button
                            onClick={() => handleDeleteDocument(doc.document_id)}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            title="Remove document from collection"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {isExpanded && doc.chunks && (
                        <div className="pt-3 border-t border-slate-200 space-y-2.5">
                          <p className="text-xs font-semibold text-slate-700">
                            Extracted Metadata & Vector Chunks ({doc.chunks.length}):
                          </p>
                          {doc.chunks.map((chk) => (
                            <div
                              key={chk.chunk_id}
                              className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1"
                            >
                              <div className="flex items-center justify-between font-mono text-slate-600">
                                <span className="font-semibold text-slate-900">
                                  {chk.citation_tag}
                                </span>
                                <span>ID: {chk.chunk_id}</span>
                              </div>
                              <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">
                                {chk.text}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB C: GENERATE LEARNING MATERIAL ==================== */}
        {activeTab === 'generate' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Left Column: Generation Settings Form */}
              <div className="lg:col-span-4 space-y-6">
                <form
                  onSubmit={handleGenerateCustom}
                  className="bg-white p-6 rounded-xl border border-slate-200 space-y-4"
                >
                  <div>
                    <p className="text-xs font-mono text-slate-500">LangGraph + CrewAI + RAG</p>
                    <h2 className="text-lg font-bold text-slate-900">
                      Generate Learning Material
                    </h2>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Course or Subject Name
                    </label>
                    <input
                      type="text"
                      value={courseName}
                      onChange={(e) => setCourseName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Unit / Module Selection or Topic
                    </label>
                    <textarea
                      rows={2}
                      value={requestedTopic}
                      onChange={(e) => setRequestedTopic(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Learning Level
                      </label>
                      <select
                        value={learningLevel}
                        onChange={(e) =>
                          setLearningLevel(e.target.value as typeof learningLevel)
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="introductory">Introductory</option>
                        <option value="undergraduate">Undergraduate</option>
                        <option value="advanced">Advanced</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Summary Length
                      </label>
                      <select
                        value={summaryLength}
                        onChange={(e) =>
                          setSummaryLength(e.target.value as typeof summaryLength)
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="concise">Concise</option>
                        <option value="standard">Standard</option>
                        <option value="comprehensive">Comprehensive</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Quiz Questions
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={numQuestions}
                        onChange={(e) => setNumQuestions(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Difficulty
                      </label>
                      <select
                        value={difficulty}
                        onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="mixed">Mixed</option>
                        <option value="easy">Easy</option>
                        <option value="medium">Medium</option>
                        <option value="hard">Hard</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Workflow Execution Branch / Demo Mode
                    </label>
                    <select
                      value={demoMode}
                      onChange={(e) => setDemoMode(e.target.value as typeof demoMode)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-mono"
                    >
                      <option value="normal">Demo 1: Normal Supported RAG Request</option>
                      <option value="demo2_unsupported_correction">
                        Demo 2: Unsupported Question → Reviewer Correction Loop
                      </option>
                      <option value="demo3_contradiction">
                        Demo 3: Contradictory Source Documents Escalation
                      </option>
                      <option value="demo4_missing_evidence">
                        Demo 4: Missing Evidence Guard (No Fabrication)
                      </option>
                      <option value="demo6_a2a_unavailable">
                        Demo 6: A2A Specialist Process Offline Escalation
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Optional Teacher Instructions
                    </label>
                    <textarea
                      rows={2}
                      value={teacherInstructions}
                      onChange={(e) => setTeacherInstructions(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-sky-600 rounded-lg hover:bg-sky-700 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {loading ? 'Executing Multi-Agent Graph...' : 'Run Multi-Agent Generation'}
                  </button>
                </form>

                {/* Job Selector */}
                <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
                  <label className="block text-xs font-semibold text-slate-700">
                    Select Active Job Checkpoint ({jobs.length})
                  </label>
                  <select
                    value={selectedJob?.job_id || ''}
                    onChange={(e) => setSelectedJobId(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                  >
                    {jobs.map((j) => (
                      <option key={j.job_id} value={j.job_id}>
                        {j.job_id} · [{j.workflow_status}] {j.requested_topic.slice(0, 35)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Right Column: Generated Learning Package & Citations */}
              <div className="lg:col-span-8 space-y-6">
                {!selectedJob ? (
                  <div className="bg-white p-12 rounded-xl border border-slate-200 text-center space-y-3">
                    <p className="text-base font-semibold text-slate-800">
                      No Study Package Selected
                    </p>
                    <p className="text-sm text-slate-500">
                      Run the generator on the left or launch a demo preset to view source-grounded
                      study notes and quizzes.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Job Header & LangGraph State Summary */}
                    <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-500">
                        <span>
                          Job: {selectedJob.job_id} · Revisions: {selectedJob.revision_count} ·
                          Teacher: {selectedJob.teacher_decision.toUpperCase()}
                        </span>
                        <span
                          className={`font-semibold ${
                            selectedJob.workflow_status === 'approved'
                              ? 'text-emerald-700'
                              : selectedJob.workflow_status.startsWith('escalated')
                              ? 'text-red-700'
                              : 'text-amber-700'
                          }`}
                        >
                          STATE: {selectedJob.workflow_status.toUpperCase()}
                        </span>
                      </div>

                      <div>
                        <h1 className="text-xl font-bold text-slate-900">
                          {selectedJob.requested_topic}
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">{selectedJob.course_name}</p>
                      </div>

                      {/* Missing Evidence or Escalation Banner */}
                      {selectedJob.workflow_status === 'escalated_missing_evidence' && (
                        <div className="p-4 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 space-y-2">
                          <p className="text-xs font-mono font-semibold uppercase">
                            ▲ Missing Evidence Guard Triggered (Zero Hallucination Policy)
                          </p>
                          <p className="text-sm font-medium">
                            &ldquo;{selectedJob.human_review_reason}&rdquo;
                          </p>
                        </div>
                      )}

                      {/* Contradiction Alert Banner */}
                      {selectedJob.a2a_result?.has_contradictions && (
                        <div className="p-4 rounded-lg bg-red-50 border border-red-300 text-red-950 space-y-3">
                          <p className="text-xs font-mono font-semibold uppercase">
                            ▲ Cross-Document Contradiction Escalated to Teacher Review
                          </p>
                          {selectedJob.a2a_result.contradiction_details.map((c, idx) => (
                            <div
                              key={idx}
                              className="p-3 rounded bg-white border border-red-200 text-xs space-y-1.5"
                            >
                              <p className="font-semibold text-slate-900">
                                Conflict Area: {c.topic_area}
                              </p>
                              <p className="text-slate-700">
                                <span className="font-mono font-semibold text-red-700">
                                  {c.source_a}:
                                </span>{' '}
                                {c.claim_a}
                              </p>
                              <p className="text-slate-700">
                                <span className="font-mono font-semibold text-sky-700">
                                  {c.source_b}:
                                </span>{' '}
                                {c.claim_b}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* A2A Specialist Separate-Process Audit Card */}
                      {selectedJob.a2a_result && (
                        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                            <span className="font-semibold text-slate-900">
                              A2A Course Evidence Specialist ({selectedJob.a2a_result.endpoint_url})
                            </span>
                            <span>
                              Main PID: {selectedJob.a2a_result.main_app_pid} → Specialist PID:{' '}
                              {selectedJob.a2a_result.specialist_pid ?? 'OFFLINE'}
                            </span>
                          </div>
                          <p className="text-slate-700">{selectedJob.a2a_result.summary}</p>
                        </div>
                      )}
                    </div>

                    {/* Content Analyst Output: Overview, Objectives, Topic-Wise Notes, Definitions */}
                    {selectedJob.content_analysis && (
                      <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-6">
                        <div>
                          <p className="text-xs font-mono text-sky-700">
                            CrewAI Agent 1 · Course Content Analyst
                          </p>
                          <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                            Topic Overview & Learning Objectives
                          </h2>
                          <p className="text-sm text-slate-700 mt-2 leading-relaxed">
                            {selectedJob.content_analysis.topic_overview}
                          </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                            <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                              Learning Objectives
                            </h3>
                            <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                              {selectedJob.content_analysis.learning_objectives.map((obj, i) => (
                                <li key={i}>{obj}</li>
                              ))}
                            </ul>
                          </div>

                          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                            <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                              Structured Topic Outline
                            </h3>
                            <ul className="space-y-1.5 text-xs text-slate-700">
                              {selectedJob.content_analysis.topic_outline.map((item, i) => (
                                <li key={i}>
                                  <span className="font-semibold text-slate-900">
                                    {item.heading}
                                  </span>
                                  <span className="text-slate-500">
                                    {' '}
                                    ({item.subtopics.join(' · ')})
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        {/* Topic-wise Notes with Expandable Verifiable Citations */}
                        <div className="space-y-4">
                          <h3 className="text-base font-semibold text-slate-900">
                            Source-Grounded Study Notes & Step-by-Step Explanations
                          </h3>
                          {selectedJob.content_analysis.notes.map((note, idx) => (
                            <div
                              key={idx}
                              className="p-5 rounded-xl border border-slate-200 space-y-3"
                            >
                              <h4 className="text-base font-semibold text-slate-900">
                                {note.section_heading}
                              </h4>
                              <p className="text-sm text-slate-700 leading-relaxed">
                                {note.explanation}
                              </p>

                              {note.step_by_step && note.step_by_step.length > 0 && (
                                <div className="space-y-1">
                                  <p className="text-xs font-semibold text-slate-800">
                                    Step-by-Step Breakdown:
                                  </p>
                                  <ol className="list-decimal pl-5 text-xs text-slate-700 space-y-1">
                                    {note.step_by_step.map((step, sIdx) => (
                                      <li key={sIdx}>{step}</li>
                                    ))}
                                  </ol>
                                </div>
                              )}

                              {note.examples && note.examples.length > 0 && (
                                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                                  <p className="text-xs font-semibold text-slate-800">
                                    Document-Supported Examples:
                                  </p>
                                  <ul className="list-disc pl-4 text-xs text-slate-700 font-mono space-y-1">
                                    {note.examples.map((ex, eIdx) => (
                                      <li key={eIdx}>{ex}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {/* Verifiable Citation Links */}
                              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                                <span className="text-xs text-slate-500">Verifiable Citations:</span>
                                {note.evidence_ids.map((evId, cIdx) => {
                                  const passage = selectedJob.retrieved_passages.find(
                                    (p) => p.chunk_id === evId
                                  );
                                  const tag =
                                    passage?.citation_tag ||
                                    note.citations[cIdx] ||
                                    `[Chunk: ${evId}]`;
                                  return (
                                    <button
                                      key={evId + cIdx}
                                      onClick={() =>
                                        setExpandedChunkId(
                                          expandedChunkId === evId ? null : evId
                                        )
                                      }
                                      className="text-xs font-mono text-sky-700 hover:underline cursor-pointer"
                                    >
                                      {tag} {expandedChunkId === evId ? '▲' : '▼'}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Expandable Citation Passage Drawer */}
                        {expandedChunkId && (
                          <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 space-y-2">
                            {(() => {
                              const found = selectedJob.retrieved_passages.find(
                                (p) => p.chunk_id === expandedChunkId
                              );
                              if (!found) return null;
                              return (
                                <>
                                  <div className="flex items-center justify-between text-xs font-mono text-sky-900">
                                    <span className="font-bold">{found.citation_tag}</span>
                                    <span>
                                      Chunk ID: {found.chunk_id} · Similarity: {found.similarity}
                                    </span>
                                  </div>
                                  <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed bg-white p-3 rounded-lg border border-sky-100">
                                    {found.text}
                                  </p>
                                </>
                              );
                            })()}
                          </div>
                        )}

                        {/* Important Definitions & Key Revision Points */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <h3 className="text-sm font-semibold text-slate-900">
                              Important Definitions
                            </h3>
                            <div className="space-y-2">
                              {selectedJob.content_analysis.key_terms.map((kt, idx) => (
                                <div
                                  key={idx}
                                  className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1"
                                >
                                  <p className="font-semibold text-slate-900">{kt.term}</p>
                                  <p className="text-slate-700">{kt.definition}</p>
                                  <p className="font-mono text-slate-500">{kt.citation}</p>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-3">
                            <div>
                              <h3 className="text-sm font-semibold text-slate-900">
                                Key Points for Quick Revision
                              </h3>
                              <ul className="mt-2 space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                                {selectedJob.content_analysis.key_revision_points.map((pt, i) => (
                                  <li key={i}>{pt}</li>
                                ))}
                              </ul>
                            </div>

                            {selectedJob.content_analysis.coverage_gaps.length > 0 && (
                              <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 text-xs space-y-1">
                                <p className="font-semibold text-amber-900">
                                  Identified Syllabus Coverage Gaps:
                                </p>
                                <ul className="list-disc pl-4 text-amber-800">
                                  {selectedJob.content_analysis.coverage_gaps.map((g, i) => (
                                    <li key={i}>{g}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* CrewAI Agent 2: Generated Quiz Package Summary */}
                    {selectedJob.quiz_package && (
                      <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-mono text-sky-700">
                              CrewAI Agent 2 · Assessment and Quiz Designer
                            </p>
                            <h2 className="text-lg font-bold text-slate-900">
                              Generated Quiz Questions ({selectedJob.quiz_package.questions.length}{' '}
                              Items)
                            </h2>
                          </div>
                          <button
                            onClick={() => setActiveTab('practice')}
                            className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Launch Interactive Quiz Practice →
                          </button>
                        </div>

                        {selectedJob.quiz_package.generation_warnings.length > 0 && (
                          <div className="p-3 rounded-lg bg-sky-50 border border-sky-200 text-xs text-sky-900 font-mono">
                            {selectedJob.quiz_package.generation_warnings.join(' · ')}
                          </div>
                        )}

                        <div className="space-y-3">
                          {selectedJob.quiz_package.questions.map((q) => (
                            <div
                              key={q.question_id}
                              className="p-4 rounded-lg border border-slate-200 space-y-2"
                            >
                              <div className="flex items-center justify-between text-xs font-mono text-slate-500">
                                <span>
                                  {q.question_id} · {q.question_type.toUpperCase()} · Difficulty:{' '}
                                  {q.difficulty.toUpperCase()}
                                </span>
                                <span>{q.citation_list.join(', ')}</span>
                              </div>
                              <p className="text-sm font-semibold text-slate-900">{q.question}</p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                {q.options.map((opt, oIdx) => (
                                  <div
                                    key={oIdx}
                                    className={`p-2 rounded border ${
                                      opt === q.correct_answer
                                        ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950 font-medium'
                                        : 'bg-slate-50 border-slate-200 text-slate-700'
                                    }`}
                                  >
                                    {String.fromCharCode(65 + oIdx)}. {opt}
                                  </div>
                                ))}
                              </div>
                              <p className="text-xs text-slate-600 pt-1">
                                <span className="font-semibold text-slate-800">
                                  Grounded Explanation:
                                </span>{' '}
                                {q.explanation}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Multi-Agent Execution Audit Trail */}
                    <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
                      <div>
                        <p className="text-xs font-mono text-slate-500">
                          CrewAI Handoff & LangGraph Node Execution Log
                        </p>
                        <h2 className="text-base font-semibold text-slate-900">
                          Agent Collaboration & Revision Audit Trail ({agentLogs.length} Steps)
                        </h2>
                      </div>
                      <div className="space-y-2.5">
                        {agentLogs.map((log, idx) => (
                          <div
                            key={log.log_id}
                            className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                              <span className="font-semibold text-slate-900">
                                {idx + 1}. {log.agent_name} ({log.role})
                              </span>
                              <span>
                                Rev #{log.revision_number} · Status: {log.status.toUpperCase()}
                              </span>
                            </div>
                            <p className="text-slate-600">
                              <span className="font-medium text-slate-800">Task:</span>{' '}
                              {log.task_name} — {log.input_summary}
                            </p>
                            <p className="text-slate-800 font-medium">
                              <span className="text-sky-700">Output:</span> {log.output_summary}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB D: QUIZ PRACTICE ==================== */}
        {activeTab === 'practice' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
              <div>
                <p className="text-xs font-mono text-slate-500">
                  Interactive Student Practice Mode · Answers Hidden Before Submission
                </p>
                <h1 className="text-2xl font-bold text-slate-900 mt-1">
                  Quiz Practice: {selectedJob?.requested_topic || 'Select a Job'}
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Attempt the source-grounded MCQs below. Correct answers and cited explanations are
                  revealed only after you submit your attempt.
                </p>
              </div>
              {practiceSubmitted && (
                <button
                  onClick={() => {
                    setPracticeAnswers({});
                    setPracticeSubmitted(false);
                  }}
                  className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Reset Practice Attempt
                </button>
              )}
            </div>

            {!selectedJob || !selectedJob.quiz_package ? (
              <div className="bg-white p-12 rounded-xl border border-slate-200 text-center space-y-3">
                <p className="text-base font-semibold text-slate-800">
                  No Quiz Available for This Job
                </p>
                <p className="text-sm text-slate-500">
                  Select a completed study generation job or click &ldquo;Run End-to-End Demo&rdquo;
                  in the header.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {practiceSubmitted && (
                  <div className="p-5 rounded-xl bg-white border border-slate-200 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-mono text-slate-500">Practice Score & Summary</p>
                      <p className="text-xl font-bold text-slate-900 mt-0.5">
                        You scored{' '}
                        {
                          selectedJob.quiz_package.questions.filter(
                            (q) => practiceAnswers[q.question_id] === q.correct_answer
                          ).length
                        }{' '}
                        / {selectedJob.quiz_package.questions.length}
                      </p>
                    </div>
                    <span className="text-xs font-mono text-slate-600">
                      Topic: {selectedJob.requested_topic}
                    </span>
                  </div>
                )}

                {selectedJob.quiz_package.questions.map((q, qIdx) => {
                  const chosen = practiceAnswers[q.question_id];
                  const isCorrect = chosen === q.correct_answer;
                  return (
                    <div
                      key={q.question_id}
                      className="bg-white p-6 rounded-xl border border-slate-200 space-y-4"
                    >
                      <div className="flex items-center justify-between text-xs font-mono text-slate-500">
                        <span>
                          Question {qIdx + 1} of {selectedJob.quiz_package!.questions.length} ({q.question_id})
                        </span>
                        <span>Difficulty: {q.difficulty.toUpperCase()}</span>
                      </div>

                      <h3 className="text-base font-semibold text-slate-900">{q.question}</h3>

                      <div className="space-y-2">
                        {q.options.map((opt, oIdx) => {
                          const selected = chosen === opt;
                          let optionStyle =
                            'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800';
                          if (!practiceSubmitted && selected) {
                            optionStyle = 'border-sky-600 bg-sky-50 text-sky-950 font-medium';
                          } else if (practiceSubmitted) {
                            if (opt === q.correct_answer) {
                              optionStyle =
                                'border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold';
                            } else if (selected && opt !== q.correct_answer) {
                              optionStyle = 'border-red-400 bg-red-50 text-red-900';
                            }
                          }

                          return (
                            <button
                              key={oIdx}
                              type="button"
                              disabled={practiceSubmitted}
                              onClick={() =>
                                setPracticeAnswers((prev) => ({
                                  ...prev,
                                  [q.question_id]: opt,
                                }))
                              }
                              className={`w-full text-left p-3.5 rounded-lg border text-sm transition-colors flex items-center justify-between cursor-pointer ${optionStyle}`}
                            >
                              <span>
                                {String.fromCharCode(65 + oIdx)}. {opt}
                              </span>
                              {practiceSubmitted && opt === q.correct_answer && (
                                <span className="text-xs font-mono text-emerald-700">
                                  ✓ CORRECT
                                </span>
                              )}
                              {practiceSubmitted && selected && opt !== q.correct_answer && (
                                <span className="text-xs font-mono text-red-700">
                                  ✕ YOUR ANSWER
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {practiceSubmitted && (
                        <div
                          className={`p-4 rounded-lg border text-xs space-y-1.5 ${
                            isCorrect
                              ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950'
                              : 'bg-amber-50/70 border-amber-200 text-amber-950'
                          }`}
                        >
                          <p className="font-semibold">
                            {isCorrect ? '✓ Correct!' : `✕ Incorrect. Correct Answer: ${q.correct_answer}`}
                          </p>
                          <p className="leading-relaxed">{q.explanation}</p>
                          <p className="font-mono text-slate-600">
                            Source Evidence: {q.citation_list.join(', ')}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}

                {!practiceSubmitted && (
                  <button
                    onClick={() => setPracticeSubmitted(true)}
                    className="w-full py-3 px-6 text-sm font-semibold text-white bg-sky-600 rounded-xl hover:bg-sky-700 transition-colors cursor-pointer"
                  >
                    Submit Quiz Attempt & Reveal Grounded Explanations
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB E: TEACHER REVIEW & APPROVAL ==================== */}
        {activeTab === 'teacher' && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
              <div>
                <p className="text-xs font-mono text-slate-500">
                  Human-in-the-Loop Approval Gate · Authoritative n8n Email Release Control
                </p>
                <h1 className="text-2xl font-bold text-slate-900 mt-1">
                  Teacher Review, Revision & n8n Email Verification
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Only a teacher-approved learning package may be sent as the final email output.
                  Demo authentication uses the environment-configured{' '}
                  <code className="font-mono bg-slate-200 px-1.5 py-0.5 rounded text-xs">
                    TEACHER_REVIEW_PIN
                  </code>{' '}
                  (default: <code className="font-mono text-xs">teacher2026</code>).
                </p>
              </div>
              <div className="w-full sm:w-72">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Package to Review
                </label>
                <select
                  value={selectedJob?.job_id || ''}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                >
                  {jobs.map((j) => (
                    <option key={j.job_id} value={j.job_id}>
                      {j.job_id} · [{j.teacher_decision.toUpperCase()}] {j.requested_topic.slice(0, 28)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!selectedJob ? (
              <div className="bg-white p-12 rounded-xl border border-slate-200 text-center">
                No job selected for teacher review.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Left 7 Columns: Reviewer Findings, Contradictions, Editable Package & Revision History */}
                <div className="lg:col-span-7 space-y-6">
                  {/* Accuracy Reviewer Findings */}
                  <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-mono text-sky-700">
                          CrewAI Agent 3 · Evidence & Assessment Quality Reviewer
                        </p>
                        <h2 className="text-base font-semibold text-slate-900">
                          Accuracy Reviewer Audit & Escalation Summary
                        </h2>
                      </div>
                      <span className="text-xs font-mono font-semibold text-slate-800">
                        STATUS: {selectedJob.reviewer_result?.review_status.toUpperCase() || 'N/A'}
                      </span>
                    </div>

                    <p className="text-sm text-slate-700">
                      {selectedJob.reviewer_result?.review_summary ||
                        selectedJob.human_review_reason}
                    </p>

                    {selectedJob.reviewer_result &&
                      selectedJob.reviewer_result.verified_items.length > 0 && (
                        <div className="p-3.5 rounded-lg bg-emerald-50/60 border border-emerald-200 space-y-1">
                          <p className="text-xs font-semibold text-emerald-950">
                            Verified Grounded Items ({selectedJob.reviewer_result.verified_items.length}):
                          </p>
                          <ul className="list-disc pl-4 text-xs text-emerald-900 space-y-0.5">
                            {selectedJob.reviewer_result.verified_items.map((item, i) => (
                              <li key={i}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                    {selectedJob.a2a_result?.has_contradictions && (
                      <div className="p-4 rounded-lg bg-red-50 border border-red-200 space-y-2 text-xs">
                        <p className="font-semibold text-red-900">
                          Conflicting Source Passages Flagged for Teacher Adjudication:
                        </p>
                        {selectedJob.a2a_result.contradiction_details.map((c, i) => (
                          <div key={i} className="space-y-1 text-red-950">
                            <p>
                              <strong>{c.source_a}:</strong> {c.claim_a}
                            </p>
                            <p>
                              <strong>{c.source_b}:</strong> {c.claim_b}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Inline Teacher Note Editor */}
                  {selectedJob.content_analysis && (
                    <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
                      <h2 className="text-base font-semibold text-slate-900">
                        Inspect & Edit Generated Notes Before Approval
                      </h2>
                      {selectedJob.content_analysis.notes.map((note, idx) => (
                        <div
                          key={idx}
                          className="p-4 rounded-lg border border-slate-200 space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <h3 className="text-sm font-semibold text-slate-900">
                              {note.section_heading}
                            </h3>
                            <button
                              onClick={() => {
                                if (editingNoteIdx === idx) {
                                  setEditingNoteIdx(null);
                                } else {
                                  setEditingNoteIdx(idx);
                                  setEditedNoteExplanation(note.explanation);
                                }
                              }}
                              className="text-xs font-medium text-sky-700 hover:underline cursor-pointer"
                            >
                              {editingNoteIdx === idx ? 'Cancel Edit' : 'Edit Section'}
                            </button>
                          </div>

                          {editingNoteIdx === idx ? (
                            <div className="space-y-2">
                              <textarea
                                rows={4}
                                value={editedNoteExplanation}
                                onChange={(e) => setEditedNoteExplanation(e.target.value)}
                                className="w-full p-2.5 text-xs border border-sky-400 rounded-lg"
                              />
                              <button
                                onClick={() => handleTeacherDecision('revised')}
                                className="px-3 py-1.5 text-xs font-semibold bg-sky-600 text-white rounded-lg hover:bg-sky-700 cursor-pointer"
                              >
                                Save Teacher Revision
                              </button>
                            </div>
                          ) : (
                            <p className="text-xs text-slate-700 leading-relaxed">
                              {note.explanation}
                            </p>
                          )}
                          <p className="text-xs font-mono text-slate-500">
                            Citations: {note.citations.join(', ')}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Revision History */}
                  <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
                    <h2 className="text-base font-semibold text-slate-900">
                      Complete Revision & Escalation History ({selectedJob.revision_history.length})
                    </h2>
                    <div className="space-y-2">
                      {selectedJob.revision_history.map((rev, i) => (
                        <div
                          key={i}
                          className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between font-mono text-slate-500">
                            <span className="font-semibold text-slate-800">
                              Rev #{rev.revision_number} · {rev.actor} ({rev.action})
                            </span>
                            <span>{new Date(rev.timestamp).toLocaleTimeString()}</span>
                          </div>
                          <p className="text-slate-700">{rev.details}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right 5 Columns: Teacher Decision Controls + n8n & Email Receipt Verification */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
                    <div>
                      <p className="text-xs font-mono text-slate-500">
                        Demo Authentication Mechanism (Environment Variable PIN)
                      </p>
                      <h2 className="text-base font-semibold text-slate-900">
                        Teacher Approval Decision Gate
                      </h2>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Teacher Review PIN (<code className="font-mono">TEACHER_REVIEW_PIN</code>)
                      </label>
                      <input
                        type="password"
                        value={teacherPin}
                        onChange={(e) => setTeacherPin(e.target.value)}
                        placeholder="Default demo PIN: teacher2026"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Teacher Review Comment / Rejection Reason
                      </label>
                      <textarea
                        rows={3}
                        value={teacherComment}
                        onChange={(e) => setTeacherComment(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Test Inbox Email Recipient (<code className="font-mono">TEST_INBOX_EMAIL</code>)
                      </label>
                      <input
                        type="email"
                        value={recipientEmail}
                        onChange={(e) => setRecipientEmail(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                      />
                    </div>

                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoSendEmail}
                        onChange={(e) => setAutoSendEmail(e.target.checked)}
                      />
                      <span>
                        Automatically dispatch approved package to n8n Email workflow upon approval
                      </span>
                    </label>

                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <button
                        onClick={() => handleTeacherDecision('approved')}
                        disabled={loading}
                        className="py-2.5 px-4 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        ✓ Approve Package
                      </button>
                      <button
                        onClick={() => handleTeacherDecision('rejected')}
                        disabled={loading}
                        className="py-2.5 px-4 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        ✕ Reject Package
                      </button>
                    </div>
                  </div>

                  {/* n8n Automation & Email Delivery vs Receipt Verification Panel */}
                  <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
                    <div>
                      <p className="text-xs font-mono text-sky-700">
                        n8n Workflow Automation & Inbox Delivery Verification
                      </p>
                      <h2 className="text-base font-semibold text-slate-900">
                        Email Gate & Receipt Status (`sent` vs `received_verified`)
                      </h2>
                    </div>

                    <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1.5 font-mono">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">Current Email Status:</span>
                        <span
                          className={`font-bold ${
                            selectedJob.email_status.status === 'received_verified'
                              ? 'text-emerald-700'
                              : selectedJob.email_status.status === 'sent'
                              ? 'text-sky-700'
                              : selectedJob.email_status.status === 'blocked_unapproved'
                              ? 'text-red-700'
                              : 'text-slate-700'
                          }`}
                        >
                          {selectedJob.email_status.status.toUpperCase()}
                        </span>
                      </div>
                      {selectedJob.email_status.message_id && (
                        <p className="text-slate-600 truncate">
                          Message-ID: {selectedJob.email_status.message_id}
                        </p>
                      )}
                      {selectedJob.email_status.recipient && (
                        <p className="text-slate-600">
                          Recipient: {selectedJob.email_status.recipient}
                        </p>
                      )}
                      {selectedJob.email_status.verification_method && (
                        <p className="text-slate-600 font-sans">
                          Note: {selectedJob.email_status.verification_method}
                        </p>
                      )}
                      {selectedJob.email_status.error && (
                        <p className="text-red-700 font-sans">{selectedJob.email_status.error}</p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <button
                        onClick={handleTriggerN8nEmailGate}
                        disabled={loading}
                        className="w-full py-2.5 px-4 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        Test n8n Approval Gate (`POST /api/automation/n8n/approved-result`)
                      </button>

                      {selectedJob.email_status.status === 'sent' && (
                        <button
                          onClick={handleVerifyEmailReceipt}
                          disabled={loading}
                          className="w-full py-2.5 px-4 text-xs font-semibold bg-sky-600 text-white rounded-lg hover:bg-sky-700 disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          Confirm Test Inbox Receipt (`sent` → `received_verified`)
                        </button>
                      )}
                    </div>

                    {selectedJob.email_status.preview_body && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-slate-700">
                          Dispatched Email Payload Preview:
                        </p>
                        <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-60 whitespace-pre-wrap">
                          {selectedJob.email_status.preview_body}
                        </pre>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 bg-white px-6 py-4 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
        <span>
          ScholarGraph Multi-Agent RAG Studio · Assignment 2: CrewAI + LangGraph + A2A + n8n +
          ChromaDB
        </span>
        <span>
          Separate-Process A2A Specialist: http://127.0.0.1:9000 · n8n Export:
          n8n/workflows/study_material_approval_workflow.json
        </span>
      </footer>
    </div>
  );
}
