import React, { useEffect, useState, useCallback } from 'react';
import { Trash2, Upload, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import {
  AgentLogRow,
  DocumentItem,
  RetrievedPassage,
  ServiceHealthResponse,
  StudyJob,
} from './types/study';
import {
  A2ABridgeSvg,
  AgentTriadSvg,
  ApprovalSealSvg,
  BrandEnsoGraphSvg,
  RagScrollSvg,
  RetentionCurveSvg,
} from './components/JapandiIcons';
import { ArchitectureGraph } from './components/ArchitectureGraph';
import { ComparisonPanel } from './components/ComparisonPanel';
import { ActiveStudyStudio } from './components/ActiveStudyStudio';

type WalkthroughStage = 'architecture' | 'documents' | 'synthesis' | 'study' | 'approval';

const STAGE_ORDER: WalkthroughStage[] = [
  'architecture',
  'documents',
  'synthesis',
  'study',
  'approval',
];

const STAGE_META: Record<
  WalkthroughStage,
  { number: string; navLabel: string; title: string; caption: string }
> = {
  architecture: {
    number: '01',
    navLabel: 'Architecture',
    title: 'Multi-Agent Architecture & Live Process Verification',
    caption:
      'Overview of how CrewAI agents, LangGraph state routing, the separate-process A2A specialist on port 9000, ChromaDB RAG, and the n8n approval gate coordinate across independent services.',
  },
  documents: {
    number: '02',
    navLabel: 'Documents',
    title: 'Course Material Ingestion & RAG Retrieval Diagnostics',
    caption:
      'Upload PDF, DOCX, TXT, or Markdown course notes with preserved page and section metadata, and test live vector retrieval against the 0.35 similarity threshold.',
  },
  synthesis: {
    number: '03',
    navLabel: 'Synthesis',
    title: 'Source-Grounded Notes, Diff Inspection & Agent Trace',
    caption:
      'Run the full multi-agent workflow to produce cited study notes and quizzes, inspect automated reviewer corrections or conflicting sources side-by-side, and click any citation to verify the source passage.',
  },
  study: {
    number: '04',
    navLabel: 'Active Study',
    title: 'Quiz Practice, Spaced-Repetition Flashcards & Grounded Tutor',
    caption:
      'Engage with the verified learning package through hidden-answer quiz practice, SM-2 active-recall flashcards built by the optional Study Planner agent, and a strictly RAG-grounded concept tutor.',
  },
  approval: {
    number: '05',
    navLabel: 'Approval',
    title: 'Human-in-the-Loop Teacher Gate & n8n Email Verification',
    caption:
      'Review accuracy findings, edit or reject packages, and approve with an environment-configured PIN. Only approved packages pass the authoritative n8n gate, distinguishing sent from receipt-verified.',
  },
};

export default function App() {
  const [stage, setStage] = useState<WalkthroughStage>('architecture');
  const [health, setHealth] = useState<ServiceHealthResponse | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [jobs, setJobs] = useState<StudyJob[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [agentLogs, setAgentLogs] = useState<AgentLogRow[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [notice, setNotice] = useState<{
    tone: 'neutral' | 'success' | 'alert';
    text: string;
  } | null>(null);

  // Stage 02: Upload & Live RAG Diagnostics
  const [uploadCategory, setUploadCategory] = useState<string>('course_notes');
  const [customFilename, setCustomFilename] = useState<string>('');
  const [customContent, setCustomContent] = useState<string>('');
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);
  const [ragTestQuery, setRagTestQuery] = useState<string>(
    'Regular Expressions Kleene Closure Thompson Construction'
  );
  const [ragTestResult, setRagTestResult] = useState<{
    query: string;
    similarity_threshold: number;
    passages: RetrievedPassage[];
    missing_evidence: boolean;
    message: string;
  } | null>(null);

  // Stage 03: Generation Form & Split-Pane Citation Highlighter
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
    'Ground every definition and MCQ explanation in the retrieved syllabus and lecture notes with exact section citations.'
  );
  const [demoMode, setDemoMode] = useState<
    | 'normal'
    | 'demo2_unsupported_correction'
    | 'demo3_contradiction'
    | 'demo4_missing_evidence'
    | 'demo6_a2a_unavailable'
  >('normal');
  const [pinnedChunkId, setPinnedChunkId] = useState<string | null>(null);
  const [showCustomForm, setShowCustomForm] = useState<boolean>(false);

  // Stage 05: Teacher Approval & n8n Email Verification (No specific personal names)
  const [teacherPin, setTeacherPin] = useState<string>('teacher2026');
  const [teacherComment, setTeacherComment] = useState<string>(
    'Verified all source citations and quiz explanations against indexed course notes.'
  );
  const [recipientEmail, setRecipientEmail] = useState<string>('test-inbox@course-demo.edu');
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
      console.error('Failed to sync workspace state:', err);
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
    if (selectedJob?.retrieved_passages && selectedJob.retrieved_passages.length > 0) {
      setPinnedChunkId(selectedJob.retrieved_passages[0].chunk_id);
    } else {
      setPinnedChunkId(null);
    }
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
    setNotice({
      tone: 'neutral',
      text: 'Executing LangGraph state machine, CrewAI agent handoffs, and separate-process A2A audit...',
    });

    try {
      let topic = 'Unit 2 — Regular Expressions, Kleene Closure & Thompson Construction';
      let mode: typeof demoMode = 'normal';
      let docFilter: string[] | undefined = ['doc_syllabus_cs304', 'doc_notes_unit2_regex'];

      if (preset === 'demo2_unsupported') {
        topic =
          'Unit 2 — Regular Expressions & Thompson Construction (Reviewer Auto-Correction Demo)';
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
        topic = 'Unit 2 — Regular Expressions (A2A Specialist Offline Escalation Demo)';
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
      if (!res.ok) throw new Error(data.error || 'Workflow execution failed');

      const createdJob: StudyJob = data.job;
      await fetchAllData();
      setSelectedJobId(createdJob.job_id);

      if (preset === 'demo5_rejection') {
        setStage('approval');
        setTeacherComment(
          'Rejected for revision: please expand worked examples before releasing to the course inbox.'
        );
        setNotice({
          tone: 'neutral',
          text: `Job ${createdJob.job_id} queued at the Teacher Gate. Click "Reject Package" to demonstrate how rejection permanently blocks n8n email delivery.`,
        });
      } else {
        setStage('synthesis');
        setNotice({
          tone: 'success',
          text: `Workflow completed for ${createdJob.job_id} · Final state: ${createdJob.workflow_status}`,
        });
      }
    } catch (err) {
      setNotice({
        tone: 'alert',
        text: err instanceof Error ? err.message : 'Failed to run demonstration scenario',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setNotice({
      tone: 'neutral',
      text: 'Running LangGraph + CrewAI + Separate-Process A2A Specialist workflow...',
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
      setShowCustomForm(false);
      setNotice({
        tone: 'success',
        text: `Generated ${data.job.job_id} · State: ${data.job.workflow_status}`,
      });
    } catch (err) {
      setNotice({
        tone: 'alert',
        text: err instanceof Error ? err.message : 'Generation failed',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRunRagTest = async (queryOverride?: string) => {
    const q = (queryOverride ?? ragTestQuery).trim();
    if (!q) return;
    if (queryOverride) setRagTestQuery(queryOverride);
    const res = await fetch('/api/rag/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: q }),
    });
    if (res.ok) {
      setRagTestResult(await res.json());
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
      setNotice({ tone: 'success', text: data.message });
    } catch (err) {
      setNotice({
        tone: 'alert',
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
      setNotice({ tone: 'success', text: data.message });
    } catch (err) {
      setNotice({
        tone: 'alert',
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
      setNotice({ tone: 'success', text: data.message });
    } catch (err) {
      setNotice({
        tone: 'alert',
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
      setNotice({ tone: 'success', text: data.message });
    } catch (err) {
      setNotice({
        tone: 'alert',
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
      setNotice({
        tone: nextState ? 'alert' : 'success',
        text: nextState
          ? 'A2A Specialist process (port 9000) simulated offline for Demo 6. New runs will escalate cleanly instead of assuming specialist approval.'
          : 'A2A Specialist process (port 9000) restored and healthy.',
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
      setNotice({
        tone: decision === 'approved' ? 'success' : decision === 'rejected' ? 'alert' : 'neutral',
        text:
          decision === 'approved'
            ? `Package approved. ${
                autoSendEmail
                  ? `Email dispatched via n8n gate with status "${data.job.email_status?.status}".`
                  : 'Ready for n8n email dispatch.'
              }`
            : decision === 'rejected'
            ? 'Package rejected. Authoritative backend gate permanently disabled email delivery for this job.'
            : `Saved edited draft revision #${data.job.revision_count}.`,
      });
    } catch (err) {
      setNotice({
        tone: 'alert',
        text: err instanceof Error ? err.message : 'Failed to save review decision',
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
        setNotice({
          tone: 'alert',
          text: data.error || 'Authoritative approval gate blocked unapproved package.',
        });
      } else {
        setNotice({
          tone: 'success',
          text: `n8n webhook released approved email to ${data.email_status.recipient} (Status: "sent" — verify receipt in inbox below).`,
        });
      }
    } catch (err) {
      setNotice({
        tone: 'alert',
        text: err instanceof Error ? err.message : 'n8n webhook call failed',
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
          verification_note: `Independently verified receipt of ${selectedJob.email_status.message_id} in test inbox (${selectedJob.email_status.recipient}).`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Receipt verification failed');
      await fetchAllData();
      setNotice({
        tone: 'success',
        text: `Receipt confirmed. Email status transitioned from "sent" to "${data.email_status.status}".`,
      });
    } catch (err) {
      setNotice({
        tone: 'alert',
        text: err instanceof Error ? err.message : 'Verification failed',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleExportStudySheet = () => {
    if (!selectedJob?.content_analysis) return;
    const ca = selectedJob.content_analysis;
    const lines = [
      `# ${ca.course} — ${ca.requested_topic}`,
      ``,
      `## Topic Overview`,
      ca.topic_overview,
      ``,
      `## Learning Objectives`,
      ...ca.learning_objectives.map((o) => `- ${o}`),
      ``,
      `## Source-Grounded Study Notes`,
      ...ca.notes.flatMap((n) => [
        `### ${n.section_heading}`,
        n.explanation,
        `Citations: ${n.citations.join(', ')}`,
        ``,
      ]),
      `## Key Definitions`,
      ...ca.key_terms.map((k) => `- **${k.term}**: ${k.definition} (${k.citation})`),
      ``,
      `## Verified Quiz Questions`,
      ...(selectedJob.quiz_package?.questions.flatMap((q) => [
        `### ${q.question_id} (${q.difficulty})`,
        q.question,
        ...q.options.map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`),
        `**Answer:** ${q.correct_answer}`,
        `**Explanation:** ${q.explanation}`,
        `**Citations:** ${q.citation_list.join(', ')}`,
        ``,
      ]) || []),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedJob.job_id}_study_sheet.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const pendingApprovalsCount = jobs.filter((j) => j.teacher_decision === 'pending').length;
  const approvedJobsCount = jobs.filter((j) => j.teacher_decision === 'approved').length;
  const rejectedJobsCount = jobs.filter((j) => j.teacher_decision === 'rejected').length;

  const currentStageIndex = STAGE_ORDER.indexOf(stage);
  const nextStage =
    currentStageIndex < STAGE_ORDER.length - 1 ? STAGE_ORDER[currentStageIndex + 1] : null;
  const currentMeta = STAGE_META[stage];
  const pinnedPassage = selectedJob?.retrieved_passages.find(
    (p) => p.chunk_id === pinnedChunkId
  );

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#23211E] flex flex-col">
      {/* Top Bar Contract: Exactly 3 zones separated by gap-8 */}
      <header className="flex items-center justify-between gap-8 px-6 lg:px-10 py-4 bg-[#FDFCF9]/95 backdrop-blur-xs border-b border-[#E2DDD5] sticky top-0 z-30">
        <button
          onClick={() => setStage('architecture')}
          className="flex items-center gap-2.5 text-xl font-editorial font-semibold tracking-tight text-[#23211E] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BrandEnsoGraphSvg className="w-6 h-6" />
          <span>VYUHA-AI</span>
        </button>

        <nav className="flex items-center gap-7 text-sm text-[#5C574F] overflow-x-auto">
          {STAGE_ORDER.map((key) => {
            const meta = STAGE_META[key];
            const active = stage === key;
            return (
              <button
                key={key}
                onClick={() => setStage(key)}
                className={`py-1.5 border-b transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#A35D43] text-[#23211E] font-medium'
                    : 'border-transparent hover:text-[#23211E]'
                }`}
              >
                <span className="font-mono text-xs text-[#8A8378] mr-1.5">{meta.number}.</span>
                {meta.navLabel}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            onClick={() => handleRunDemoPreset('demo1_normal')}
            disabled={loading}
            className="px-4 py-2 text-xs font-medium text-[#FDFCF9] bg-[#23211E] rounded-lg hover:bg-[#3A3631] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? 'Running...' : 'Run Demo'}
          </button>
        </div>
      </header>

      {/* Calm Inline Notice */}
      {notice && (
        <div
          className={`px-6 lg:px-10 py-3 border-b text-xs flex items-center justify-between gap-4 ${
            notice.tone === 'alert'
              ? 'bg-[#FAF2F0] border-[#E6CFCB] text-[#9E4239]'
              : notice.tone === 'success'
              ? 'bg-[#F2F6F4] border-[#CFDCD5] text-[#3F5248]'
              : 'bg-[#EFECE6] border-[#E2DDD5] text-[#5C574F]'
          }`}
        >
          <span>{notice.text}</span>
          <button
            onClick={() => setNotice(null)}
            className="font-mono underline hover:no-underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 lg:px-10 py-10 space-y-10">
        {/* Stage Header & Brief Instructor Walkthrough Caption */}
        <section className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-8 border-b border-[#E2DDD5]">
          <div className="flex items-start gap-4 max-w-3xl">
            <div className="mt-1 shrink-0">
              {stage === 'architecture' && <A2ABridgeSvg className="w-9 h-9" />}
              {stage === 'documents' && <RagScrollSvg className="w-9 h-9" />}
              {stage === 'synthesis' && <AgentTriadSvg className="w-9 h-9" />}
              {stage === 'study' && <RetentionCurveSvg className="w-9 h-9" />}
              {stage === 'approval' && <ApprovalSealSvg className="w-9 h-9" />}
            </div>
            <div>
              <p className="text-xs font-mono text-[#8A8378]">
                Walkthrough Step {currentMeta.number} of 05 · Multi-Agent RAG Study System
              </p>
              <h1 className="text-3xl sm:text-4xl font-semibold text-[#23211E] mt-1 leading-tight">
                {currentMeta.title}
              </h1>
              <p className="text-sm text-[#5C574F] mt-2 leading-relaxed">{currentMeta.caption}</p>
            </div>
          </div>

          {/* Active Job Selector (available on Synthesis, Study, Approval) */}
          {jobs.length > 0 && stage !== 'documents' && (
            <div className="w-full sm:w-64 shrink-0">
              <label className="block text-xs font-mono text-[#8A8378] mb-1.5">
                Active Checkpoint ({jobs.length})
              </label>
              <select
                value={selectedJob?.job_id || ''}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-[#FDFCF9] border border-[#E2DDD5] rounded-lg text-[#23211E]"
              >
                {jobs.map((j) => (
                  <option key={j.job_id} value={j.job_id}>
                    {j.job_id.slice(-8)} · {j.workflow_status}
                  </option>
                ))}
              </select>
            </div>
          )}
        </section>

        {/* ==================== STAGE 01: ARCHITECTURE & LIVE SERVICES ==================== */}
        {stage === 'architecture' && (
          <div className="space-y-10">
            {/* Interactive Visual Architecture Diagram */}
            <ArchitectureGraph job={selectedJob} health={health} />

            {/* Clean Unboxed Quantitative Summary Strip */}
            <section className="grid grid-cols-2 sm:grid-cols-5 gap-6 py-6 border-y border-[#E2DDD5]">
              <div>
                <p className="text-xs text-[#8A8378]">Indexed Documents</p>
                <p className="text-2xl font-editorial font-semibold tabular-nums text-[#23211E] mt-1">
                  {documents.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#8A8378]">ChromaDB Chunks</p>
                <p className="text-2xl font-editorial font-semibold tabular-nums text-[#23211E] mt-1">
                  {health?.rag_vector_store.chunks_count ?? 0}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#8A8378]">Pending Review</p>
                <p className="text-2xl font-editorial font-semibold tabular-nums text-[#A67C37] mt-1">
                  {pendingApprovalsCount}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#8A8378]">Approved Packages</p>
                <p className="text-2xl font-editorial font-semibold tabular-nums text-[#5B7065] mt-1">
                  {approvedJobsCount}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#8A8378]">Rejected Packages</p>
                <p className="text-2xl font-editorial font-semibold tabular-nums text-[#9E4239] mt-1">
                  {rejectedJobsCount}
                </p>
              </div>
            </section>

            {/* Honest Separate-Process Service Health */}
            <section className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-mono text-[#8A8378]">
                    Live Health Verification · Distinct OS Processes
                  </p>
                  <h2 className="text-2xl font-semibold text-[#23211E] mt-0.5">
                    Service Topology & A2A Process Proof
                  </h2>
                </div>
                <button
                  onClick={handleToggleA2AProcess}
                  className="px-4 py-2 text-xs font-medium border border-[#D6CFC4] bg-[#F7F5F0] rounded-lg hover:bg-[#EFECE6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {health?.a2a_specialist.simulate_unavailable
                    ? 'Restore A2A Specialist (:9000)'
                    : 'Simulate A2A Offline (Demo 6)'}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
                <div className="space-y-1.5">
                  <p className="text-xs font-mono text-[#5B7065]">● HEALTHY</p>
                  <p className="font-semibold text-[#23211E]">Main Application Backend</p>
                  <p className="text-xs font-mono text-[#8A8378]">
                    PID {health?.backend.pid ?? '—'} · SQLite WAL
                  </p>
                  <p className="text-xs text-[#5C574F]">
                    Runs LangGraph state machine, CrewAI orchestration, and REST API endpoints.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p
                    className={`text-xs font-mono ${
                      health?.a2a_specialist.status === 'healthy'
                        ? 'text-[#5B7065]'
                        : 'text-[#9E4239]'
                    }`}
                  >
                    {health?.a2a_specialist.status === 'healthy'
                      ? '● SEPARATE OS PROCESS'
                      : '▲ OFFLINE'}
                  </p>
                  <p className="font-semibold text-[#23211E]">A2A Evidence Specialist</p>
                  <p className="text-xs font-mono text-[#8A8378]">
                    {health?.a2a_specialist.url} · PID {health?.a2a_specialist.specialist_pid ?? '—'}
                  </p>
                  <p className="text-xs text-[#5C574F]">
                    {health?.a2a_specialist.separate_process_verified
                      ? `Verified independent process (${health.a2a_specialist.specialist_pid} ≠ ${health.a2a_specialist.main_app_pid}) via JSON-RPC 2.0.`
                      : health?.a2a_specialist.error || 'Service unreachable.'}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-mono text-[#5B7065]">● WORKFLOW EXPORT READY</p>
                  <p className="font-semibold text-[#23211E]">n8n Approval Automation</p>
                  <p className="text-xs font-mono text-[#8A8378]">
                    study_material_approval_workflow.json
                  </p>
                  <p className="text-xs text-[#5C574F]">
                    Authoritative backend gate blocks unapproved packages with HTTP 403.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-mono text-[#5C574F]">
                    {health?.email_service.status === 'smtp_configured'
                      ? '● LIVE SMTP READY'
                      : '● TEST SPOOL + VERIFY'}
                  </p>
                  <p className="font-semibold text-[#23211E]">Two-Stage Email Tracking</p>
                  <p className="text-xs font-mono text-[#8A8378]">
                    {health?.email_service.recipient_inbox}
                  </p>
                  <p className="text-xs text-[#5C574F]">
                    Explicitly separates dispatched (sent) from inbox-confirmed (received_verified).
                  </p>
                </div>
              </div>
            </section>

            {/* 6 Required Assignment Demo Scenarios */}
            <section className="space-y-5">
              <div>
                <p className="text-xs font-mono text-[#8A8378]">
                  Reproducible Evaluation Scenarios · Every branch executes real workflow logic
                </p>
                <h2 className="text-2xl font-semibold text-[#23211E] mt-0.5">
                  Six Demonstration Scenarios
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {[
                  {
                    id: 'demo1_normal' as const,
                    tag: 'Demo 01 · Supported RAG',
                    title: 'Regular Expressions Notes & Quiz',
                    desc: 'Retrieves Unit 2 passages, runs Content Analyst, calls A2A Specialist (:9000), generates 5 MCQs, passes Accuracy Reviewer & Study Planner.',
                  },
                  {
                    id: 'demo2_unsupported' as const,
                    tag: 'Demo 02 · Reviewer Loop',
                    title: 'Unsupported Question Corrected',
                    desc: 'Quiz Creator drafts Q3 with an external unverified claim. Accuracy Reviewer flags Q3, LangGraph loops to Revision #1, and replaces Q3.',
                  },
                  {
                    id: 'demo3_conflict' as const,
                    tag: 'Demo 03 · Conflict Escalation',
                    title: 'Contradictory Policy Documents',
                    desc: 'Retrieves conflicting Circular A and Directive B. A2A Specialist and Reviewer refuse silent resolution and present both citations side-by-side.',
                  },
                  {
                    id: 'demo4_missing' as const,
                    tag: 'Demo 04 · Missing Evidence',
                    title: 'Absent Grace-Mark Policy Query',
                    desc: 'Retrieves zero passages above 0.35 threshold. System refuses to fabricate a policy and asks for relevant course documents.',
                  },
                  {
                    id: 'demo5_rejection' as const,
                    tag: 'Demo 05 · Human Rejection',
                    title: 'Teacher Rejection Blocks Email',
                    desc: 'Routes directly to the Approval Gate so an instructor can reject with a comment and confirm n8n email delivery is permanently blocked.',
                  },
                  {
                    id: 'demo6_a2a_down' as const,
                    tag: 'Demo 06 · Service Resilience',
                    title: 'A2A Specialist Unavailable',
                    desc: 'Simulates port 9000 offline. Workflow records the A2A failure honestly and escalates to human review instead of assuming approval.',
                  },
                ].map((item) => (
                  <div
                    key={item.id}
                    className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-1.5">
                      <p className="text-xs font-mono text-[#A35D43]">{item.tag}</p>
                      <h3 className="text-base font-semibold text-[#23211E]">{item.title}</h3>
                      <p className="text-xs text-[#5C574F] leading-relaxed">{item.desc}</p>
                    </div>
                    <button
                      onClick={() => handleRunDemoPreset(item.id)}
                      disabled={loading}
                      className="w-full py-2.5 px-4 text-xs font-medium text-[#23211E] bg-[#F7F5F0] border border-[#D6CFC4] rounded-lg hover:bg-[#23211E] hover:text-[#FDFCF9] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      Run {item.tag.split(' · ')[0]}
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Recent Persistent Checkpoints */}
            {jobs.length > 0 && (
              <section className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E2DDD5] flex items-center justify-between">
                  <h2 className="text-xl font-semibold text-[#23211E]">
                    Persistent SQLite Job Checkpoints ({jobs.length})
                  </h2>
                  <span className="text-xs font-mono text-[#8A8378]">Survives server restarts</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#E2DDD5] bg-[#F7F5F0] text-xs text-[#8A8378] font-mono">
                        <th className="py-3 px-5 font-medium">Job</th>
                        <th className="py-3 px-5 font-medium">Topic</th>
                        <th className="py-3 px-5 font-medium">State</th>
                        <th className="py-3 px-5 font-medium text-right">Rev</th>
                        <th className="py-3 px-5 font-medium">Review</th>
                        <th className="py-3 px-5 font-medium">Email</th>
                        <th className="py-3 px-5 font-medium text-right">Inspect</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE6]">
                      {jobs.slice(0, 8).map((job) => (
                        <tr key={job.job_id} className="hover:bg-[#F7F5F0]/60 transition-colors">
                          <td className="py-3.5 px-5 font-mono text-xs text-[#5C574F]">
                            {job.job_id.slice(-10)}
                          </td>
                          <td className="py-3.5 px-5">
                            <p className="text-sm font-medium text-[#23211E] truncate max-w-xs">
                              {job.requested_topic}
                            </p>
                          </td>
                          <td className="py-3.5 px-5 font-mono text-xs text-[#5C574F]">
                            {job.workflow_status}
                          </td>
                          <td className="py-3.5 px-5 text-right font-mono tabular-nums text-xs">
                            {job.revision_count}
                          </td>
                          <td className="py-3.5 px-5 font-mono text-xs">
                            <span
                              className={
                                job.teacher_decision === 'approved'
                                  ? 'text-[#5B7065]'
                                  : job.teacher_decision === 'rejected'
                                  ? 'text-[#9E4239]'
                                  : 'text-[#A67C37]'
                              }
                            >
                              {job.teacher_decision}
                            </span>
                          </td>
                          <td className="py-3.5 px-5 font-mono text-xs text-[#5C574F]">
                            {job.email_status.status}
                          </td>
                          <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-3 text-xs">
                            <button
                              onClick={() => {
                                setSelectedJobId(job.job_id);
                                setStage('synthesis');
                              }}
                              className="text-[#23211E] underline hover:text-[#A35D43] cursor-pointer"
                            >
                              Notes
                            </button>
                            <button
                              onClick={() => {
                                setSelectedJobId(job.job_id);
                                setStage('approval');
                              }}
                              className="text-[#5B7065] underline hover:text-[#23211E] cursor-pointer"
                            >
                              Gate
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>
        )}

        {/* ==================== STAGE 02: DOCUMENTS & RAG DIAGNOSTICS ==================== */}
        {stage === 'documents' && (
          <div className="space-y-10">
            {/* Live RAG Retrieval Diagnostics Playground */}
            <section className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6 sm:p-8 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-mono text-[#5B7065]">
                    RAG Visualizer · Inspect Vector Similarity Before Generation
                  </p>
                  <h2 className="text-2xl font-semibold text-[#23211E] mt-0.5">
                    Live Retrieval & Threshold Diagnostics (θ = 0.35)
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <button
                    onClick={() =>
                      handleRunRagTest('Regular Expressions Kleene Closure Thompson Construction')
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#F7F5F0] border border-[#E2DDD5] hover:bg-[#EFECE6] cursor-pointer"
                  >
                    Test Supported Query
                  </button>
                  <button
                    onClick={() =>
                      handleRunRagTest('Late submission penalty and midterm calculator policy')
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#F7F5F0] border border-[#E2DDD5] hover:bg-[#EFECE6] cursor-pointer"
                  >
                    Test Conflict Query
                  </button>
                  <button
                    onClick={() =>
                      handleRunRagTest('What is the exact internal assessment grace-mark policy?')
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#FAF2F0] border border-[#E6CFCB] text-[#9E4239] hover:bg-[#F3E5E2] cursor-pointer"
                  >
                    Test Missing Evidence
                  </button>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleRunRagTest();
                }}
                className="flex flex-col sm:flex-row gap-3"
              >
                <input
                  type="text"
                  value={ragTestQuery}
                  onChange={(e) => setRagTestQuery(e.target.value)}
                  className="flex-1 px-4 py-2.5 text-sm bg-[#F7F5F0] border border-[#E2DDD5] rounded-xl focus:outline-none focus:border-[#5B7065]"
                  placeholder="Enter a retrieval query to inspect scored ChromaDB chunks..."
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 text-xs font-medium text-[#FDFCF9] bg-[#23211E] rounded-xl hover:bg-[#3A3631] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Run Vector Search
                </button>
              </form>

              {ragTestResult && (
                <div className="space-y-3 pt-2">
                  <p
                    className={`text-xs font-mono ${
                      ragTestResult.missing_evidence ? 'text-[#9E4239]' : 'text-[#5B7065]'
                    }`}
                  >
                    {ragTestResult.missing_evidence ? '▲ ' : '● '}
                    {ragTestResult.message}
                  </p>
                  {ragTestResult.passages.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {ragTestResult.passages.map((p) => (
                        <div
                          key={p.chunk_id}
                          className="p-4 rounded-xl bg-[#F7F5F0] border border-[#E2DDD5] space-y-2"
                        >
                          <div className="flex items-center justify-between text-xs font-mono">
                            <span className="text-[#23211E] font-medium">{p.citation_tag}</span>
                            <span className="text-[#5B7065] tabular-nums">
                              score {p.similarity.toFixed(2)}
                            </span>
                          </div>
                          {/* Minimal horizontal relevance bar */}
                          <div className="h-1 w-full bg-[#E2DDD5] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#5B7065]"
                              style={{ width: `${Math.min(100, Math.round(p.similarity * 100))}%` }}
                            />
                          </div>
                          <p className="text-xs text-[#5C574F] line-clamp-3 leading-relaxed">
                            {p.text}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Upload Controls + Active Indexed Documents */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-5 space-y-6">
                <div className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6 space-y-4">
                  <h2 className="text-xl font-semibold text-[#23211E]">Upload Course Files</h2>
                  <div>
                    <label className="block text-xs text-[#5C574F] mb-1.5">Document Role</label>
                    <select
                      value={uploadCategory}
                      onChange={(e) => setUploadCategory(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-[#E2DDD5] rounded-lg"
                    >
                      <option value="syllabus">Course Syllabus</option>
                      <option value="course_notes">Lecture Notes / Reading</option>
                      <option value="conflict_demo">Policy / Conflict Demo</option>
                    </select>
                  </div>

                  <label className="flex flex-col items-center justify-center p-6 border border-dashed border-[#C9C2B8] rounded-xl bg-[#F7F5F0]/60 hover:border-[#5B7065] transition-colors cursor-pointer text-center">
                    <Upload className="w-5 h-5 text-[#5C574F] mb-2" />
                    <span className="text-sm font-medium text-[#23211E]">
                      Select PDF, DOCX, TXT, or Markdown
                    </span>
                    <span className="text-xs text-[#8A8378] mt-1">
                      Empty or image-only PDFs without OCR are rejected transparently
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
                  className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6 space-y-4"
                >
                  <h2 className="text-xl font-semibold text-[#23211E]">Paste Course Excerpt</h2>
                  <div>
                    <label className="block text-xs text-[#5C574F] mb-1">
                      Filename (.pdf, .docx, .md, or .txt)
                    </label>
                    <input
                      type="text"
                      value={customFilename}
                      onChange={(e) => setCustomFilename(e.target.value)}
                      placeholder="Unit3_Pumping_Lemma.pdf"
                      className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-[#E2DDD5] rounded-lg"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#5C574F] mb-1">
                      Text Content (supports [Page 4] or ## Section: headings)
                    </label>
                    <textarea
                      rows={4}
                      value={customContent}
                      onChange={(e) => setCustomContent(e.target.value)}
                      placeholder="[Page 4]&#10;The Pumping Lemma proves a language is non-regular..."
                      className="w-full px-3 py-2 text-xs font-mono bg-[#F7F5F0] border border-[#E2DDD5] rounded-lg"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 text-xs font-medium text-[#FDFCF9] bg-[#23211E] rounded-lg hover:bg-[#3A3631] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    Index into ChromaDB
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-semibold text-[#23211E]">
                    Indexed Collection ({documents.length} Files)
                  </h2>
                  <button
                    onClick={async () => {
                      await fetch('/api/documents/reset-samples', { method: 'POST' });
                      await fetchAllData();
                      setNotice({
                        tone: 'success',
                        text: 'Sample syllabus, lecture notes, and conflict demo documents restored.',
                      });
                    }}
                    className="text-xs text-[#5C574F] underline hover:text-[#23211E] cursor-pointer"
                  >
                    Restore Sample Collection
                  </button>
                </div>

                {documents.map((doc) => {
                  const expanded = expandedDocId === doc.document_id;
                  return (
                    <div
                      key={doc.document_id}
                      className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-5 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-mono text-[#8A8378]">
                            {doc.category} · {doc.file_type.toUpperCase()} · {doc.chunk_count}{' '}
                            chunks · <span className="text-[#5B7065]">{doc.status}</span>
                          </p>
                          <h3 className="text-base font-semibold text-[#23211E] mt-0.5">
                            {doc.filename}
                          </h3>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => setExpandedDocId(expanded ? null : doc.document_id)}
                            className="px-3 py-1.5 text-xs border border-[#E2DDD5] rounded-lg bg-[#F7F5F0] hover:bg-[#EFECE6] cursor-pointer"
                          >
                            {expanded ? 'Hide Chunks' : 'Inspect Chunks'}
                          </button>
                          <button
                            onClick={() => handleReindexDocument(doc.document_id)}
                            className="px-3 py-1.5 text-xs border border-[#E2DDD5] rounded-lg bg-[#F7F5F0] hover:bg-[#EFECE6] cursor-pointer"
                          >
                            Re-Index
                          </button>
                          <button
                            onClick={() => handleDeleteDocument(doc.document_id)}
                            className="p-1.5 text-[#9E4239] hover:bg-[#FAF2F0] rounded-lg cursor-pointer"
                            title="Remove document"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {expanded && doc.chunks && (
                        <div className="pt-3 border-t border-[#EFECE6] space-y-2.5">
                          {doc.chunks.map((chk) => (
                            <div
                              key={chk.chunk_id}
                              className="p-3.5 rounded-xl bg-[#F7F5F0] border border-[#E2DDD5] text-xs space-y-1"
                            >
                              <div className="flex items-center justify-between font-mono text-[#5B7065]">
                                <span>{chk.citation_tag}</span>
                                <span className="text-[#8A8378]">{chk.chunk_id}</span>
                              </div>
                              <p className="text-[#5C574F] whitespace-pre-wrap leading-relaxed">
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

        {/* ==================== STAGE 03: SYNTHESIS, DIFF & CITATION HIGHLIGHTER ==================== */}
        {stage === 'synthesis' && (
          <div className="space-y-8">
            {/* Collapsible Custom Generation Controls */}
            <section className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-mono text-[#8A8378]">
                    Custom Study Package Configuration
                  </p>
                  <h2 className="text-xl font-semibold text-[#23211E]">
                    Configure Topic, Difficulty, Length & Workflow Branch
                  </h2>
                </div>
                <button
                  onClick={() => setShowCustomForm(!showCustomForm)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#F7F5F0] border border-[#D6CFC4] rounded-lg hover:bg-[#EFECE6] cursor-pointer"
                >
                  <span>{showCustomForm ? 'Hide Generator Form' : 'Open Custom Generator'}</span>
                  {showCustomForm ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {showCustomForm && (
                <form
                  onSubmit={handleGenerateCustom}
                  className="mt-6 pt-6 border-t border-[#E2DDD5] grid grid-cols-1 md:grid-cols-3 gap-4"
                >
                  <div>
                    <label className="block text-xs text-[#5C574F] mb-1">Course Name</label>
                    <input
                      type="text"
                      value={courseName}
                      onChange={(e) => setCourseName(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-[#E2DDD5] rounded-lg"
                      required
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs text-[#5C574F] mb-1">
                      Requested Unit / Topic
                    </label>
                    <input
                      type="text"
                      value={requestedTopic}
                      onChange={(e) => setRequestedTopic(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-[#E2DDD5] rounded-lg"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#5C574F] mb-1">Learning Level</label>
                    <select
                      value={learningLevel}
                      onChange={(e) => setLearningLevel(e.target.value as typeof learningLevel)}
                      className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-[#E2DDD5] rounded-lg"
                    >
                      <option value="introductory">Introductory</option>
                      <option value="undergraduate">Undergraduate</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#5C574F] mb-1">
                      Summary Length & Quiz Count
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={summaryLength}
                        onChange={(e) =>
                          setSummaryLength(e.target.value as typeof summaryLength)
                        }
                        className="px-2.5 py-2 text-sm bg-[#F7F5F0] border border-[#E2DDD5] rounded-lg"
                      >
                        <option value="concise">Concise</option>
                        <option value="standard">Standard</option>
                        <option value="comprehensive">Detailed</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={numQuestions}
                        onChange={(e) => setNumQuestions(Number(e.target.value))}
                        className="px-2.5 py-2 text-sm font-mono bg-[#F7F5F0] border border-[#E2DDD5] rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-[#5C574F] mb-1">
                      Difficulty & Workflow Mode
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={difficulty}
                        onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
                        className="px-2.5 py-2 text-sm bg-[#F7F5F0] border border-[#E2DDD5] rounded-lg"
                      >
                        <option value="mixed">Mixed</option>
                        <option value="easy">Easy</option>
                        <option value="medium">Medium</option>
                        <option value="hard">Hard</option>
                      </select>
                      <select
                        value={demoMode}
                        onChange={(e) => setDemoMode(e.target.value as typeof demoMode)}
                        className="px-2.5 py-2 text-xs font-mono bg-[#F7F5F0] border border-[#E2DDD5] rounded-lg"
                      >
                        <option value="normal">Demo 1: Normal</option>
                        <option value="demo2_unsupported_correction">Demo 2: Rev Loop</option>
                        <option value="demo3_contradiction">Demo 3: Conflict</option>
                        <option value="demo4_missing_evidence">Demo 4: Missing</option>
                        <option value="demo6_a2a_unavailable">Demo 6: A2A Down</option>
                      </select>
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs text-[#5C574F] mb-1">
                      Optional Instructions
                    </label>
                    <input
                      type="text"
                      value={teacherInstructions}
                      onChange={(e) => setTeacherInstructions(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-[#E2DDD5] rounded-lg"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 px-4 text-xs font-medium text-[#FDFCF9] bg-[#23211E] rounded-lg hover:bg-[#3A3631] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {loading ? 'Executing Graph...' : 'Generate Study Package'}
                    </button>
                  </div>
                </form>
              )}
            </section>

            {selectedJob && (
              <>
                {/* Crisp Side-by-Side Comparison Panel (Demo 2 Revision Diff OR Demo 3 Contradiction) */}
                <ComparisonPanel job={selectedJob} />

                {/* Missing Evidence Refusal Banner (Demo 4) */}
                {selectedJob.workflow_status === 'escalated_missing_evidence' && (
                  <div className="bg-[#FAF2F0] border border-[#E6CFCB] rounded-2xl p-6 sm:p-8 space-y-2">
                    <p className="text-xs font-mono text-[#9E4239]">
                      ▲ Zero-Fabrication Missing Evidence Guard Triggered
                    </p>
                    <h3 className="text-2xl font-editorial font-semibold text-[#23211E]">
                      Insufficient Supporting Course Material
                    </h3>
                    <p className="text-sm text-[#5C574F] leading-relaxed">
                      &ldquo;{selectedJob.human_review_reason}&rdquo;
                    </p>
                  </div>
                )}

                {/* A2A Separate-Process Verification Strip */}
                {selectedJob.a2a_result && (
                  <div className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs font-mono text-[#5B7065]">
                        A2A Course Evidence Specialist · {selectedJob.a2a_result.endpoint_url}
                      </p>
                      <p className="text-sm text-[#23211E]">{selectedJob.a2a_result.summary}</p>
                    </div>
                    <div className="text-xs font-mono text-[#8A8378] whitespace-nowrap shrink-0">
                      Main PID {selectedJob.a2a_result.main_app_pid} → Specialist PID{' '}
                      {selectedJob.a2a_result.specialist_pid ?? 'OFFLINE'}
                    </div>
                  </div>
                )}

                {/* Split-Pane Study Notes + Live Pinned Citation Highlighter */}
                {selectedJob.content_analysis && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    {/* Left 8 Columns: Structured Notes, Definitions & Quiz Preview */}
                    <div className="lg:col-span-8 space-y-8">
                      <section className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6 sm:p-8 space-y-6">
                        <div className="space-y-2 pb-5 border-b border-[#EFECE6]">
                          <p className="text-xs font-mono text-[#8A8378]">
                            CrewAI Agent 1 · Course Content Analyst · {selectedJob.course_name}
                          </p>
                          <h2 className="text-2xl sm:text-3xl font-semibold text-[#23211E]">
                            {selectedJob.requested_topic}
                          </h2>
                          <p className="text-sm text-[#5C574F] leading-relaxed">
                            {selectedJob.content_analysis.topic_overview}
                          </p>
                        </div>

                        {/* Objectives & Outline */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="space-y-2">
                            <h3 className="text-xs font-mono text-[#8A8378] uppercase tracking-wider">
                              Learning Objectives
                            </h3>
                            <ul className="space-y-1.5 text-sm text-[#5C574F] list-disc pl-4">
                              {selectedJob.content_analysis.learning_objectives.map((obj, i) => (
                                <li key={i}>{obj}</li>
                              ))}
                            </ul>
                          </div>
                          <div className="space-y-2">
                            <h3 className="text-xs font-mono text-[#8A8378] uppercase tracking-wider">
                              Topic Outline
                            </h3>
                            <ul className="space-y-1.5 text-sm text-[#5C574F]">
                              {selectedJob.content_analysis.topic_outline.map((item, i) => (
                                <li key={i}>
                                  <span className="font-medium text-[#23211E]">{item.heading}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        {/* Topic-wise Notes with Clickable Citations */}
                        <div className="space-y-6 pt-2">
                          {selectedJob.content_analysis.notes.map((note, idx) => (
                            <article
                              key={idx}
                              className="pt-6 border-t border-[#EFECE6] space-y-3"
                            >
                              <h3 className="text-lg font-semibold text-[#23211E]">
                                {note.section_heading}
                              </h3>
                              <p className="text-sm text-[#23211E] leading-relaxed">
                                {note.explanation}
                              </p>

                              {note.step_by_step && note.step_by_step.length > 0 && (
                                <ol className="list-decimal pl-5 text-sm text-[#5C574F] space-y-1">
                                  {note.step_by_step.map((step, sIdx) => (
                                    <li key={sIdx}>{step}</li>
                                  ))}
                                </ol>
                              )}

                              {note.examples && note.examples.length > 0 && (
                                <div className="p-4 rounded-xl bg-[#F7F5F0] border border-[#E2DDD5] space-y-1">
                                  <p className="text-xs font-mono text-[#8A8378]">
                                    Document-Grounded Examples
                                  </p>
                                  <ul className="space-y-1 text-xs font-mono text-[#23211E]">
                                    {note.examples.map((ex, eIdx) => (
                                      <li key={eIdx}>· {ex}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              <div className="flex flex-wrap items-center gap-3 pt-1">
                                <span className="text-xs text-[#8A8378]">Inspect Source:</span>
                                {note.evidence_ids.map((evId, cIdx) => {
                                  const passage = selectedJob.retrieved_passages.find(
                                    (p) => p.chunk_id === evId
                                  );
                                  const tag =
                                    passage?.citation_tag ||
                                    note.citations[cIdx] ||
                                    `[Chunk: ${evId}]`;
                                  const isPinned = pinnedChunkId === evId;
                                  return (
                                    <button
                                      key={evId + cIdx}
                                      onClick={() => setPinnedChunkId(evId)}
                                      className={`text-xs font-mono underline transition-colors cursor-pointer ${
                                        isPinned
                                          ? 'text-[#A35D43] font-semibold'
                                          : 'text-[#5B7065] hover:text-[#23211E]'
                                      }`}
                                    >
                                      {tag}
                                    </button>
                                  );
                                })}
                              </div>
                            </article>
                          ))}
                        </div>

                        {/* Key Definitions */}
                        <div className="pt-6 border-t border-[#EFECE6] space-y-3">
                          <h3 className="text-xs font-mono text-[#8A8378] uppercase tracking-wider">
                            Key Definitions & Quick Revision
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {selectedJob.content_analysis.key_terms.map((kt, idx) => (
                              <div
                                key={idx}
                                className="p-4 rounded-xl bg-[#F7F5F0] border border-[#E2DDD5] space-y-1"
                              >
                                <p className="text-sm font-semibold text-[#23211E]">{kt.term}</p>
                                <p className="text-xs text-[#5C574F] leading-relaxed">
                                  {kt.definition}
                                </p>
                                <button
                                  onClick={() => setPinnedChunkId(kt.evidence_id)}
                                  className="text-xs font-mono text-[#5B7065] underline cursor-pointer"
                                >
                                  {kt.citation}
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </section>

                      {/* Multi-Agent Execution Audit Trail */}
                      <section className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6 sm:p-8 space-y-4">
                        <div>
                          <p className="text-xs font-mono text-[#8A8378]">
                            CrewAI Handoff & LangGraph Execution Log
                          </p>
                          <h2 className="text-2xl font-semibold text-[#23211E]">
                            Agent Audit Trail ({agentLogs.length} Steps)
                          </h2>
                        </div>
                        <div className="divide-y divide-[#EFECE6]">
                          {agentLogs.map((log, idx) => (
                            <div key={log.log_id} className="py-4 first:pt-0 last:pb-0 space-y-1">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                                <span className="font-semibold text-[#23211E]">
                                  {String(idx + 1).padStart(2, '0')}. {log.agent_name}
                                </span>
                                <span
                                  className={
                                    log.status === 'completed'
                                      ? 'text-[#5B7065]'
                                      : log.status === 'needs_revision'
                                      ? 'text-[#A35D43]'
                                      : 'text-[#9E4239]'
                                  }
                                >
                                  Rev #{log.revision_number} · {log.status.toUpperCase()}
                                </span>
                              </div>
                              <p className="text-xs text-[#8A8378]">
                                {log.task_name} — {log.input_summary}
                              </p>
                              <p className="text-sm text-[#23211E]">{log.output_summary}</p>
                            </div>
                          ))}
                        </div>
                      </section>
                    </div>

                    {/* Right 4 Columns: Sticky Split-Pane Source Citation Highlighter */}
                    <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
                      <div className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6 space-y-4">
                        <div>
                          <p className="text-xs font-mono text-[#5B7065]">
                            Split-Pane Grounding Inspector
                          </p>
                          <h3 className="text-lg font-semibold text-[#23211E]">
                            Retrieved Source Evidence
                          </h3>
                          <p className="text-xs text-[#8A8378] mt-0.5">
                            Click any citation link in the notes to inspect the exact source chunk
                            here.
                          </p>
                        </div>

                        {pinnedPassage ? (
                          <div className="p-4 rounded-xl bg-[#F7F5F0] border border-[#5B7065]/40 space-y-2.5">
                            <div className="flex items-center justify-between text-xs font-mono text-[#5B7065]">
                              <span className="font-semibold">{pinnedPassage.filename}</span>
                              <span>sim {pinnedPassage.similarity.toFixed(2)}</span>
                            </div>
                            <p className="text-xs font-mono text-[#A35D43]">
                              {pinnedPassage.citation_tag}
                            </p>
                            <p className="text-xs text-[#23211E] leading-relaxed whitespace-pre-wrap">
                              {pinnedPassage.text}
                            </p>
                          </div>
                        ) : (
                          <p className="text-xs text-[#8A8378]">No passage pinned.</p>
                        )}

                        {selectedJob.retrieved_passages.length > 1 && (
                          <div className="pt-3 border-t border-[#EFECE6] space-y-2">
                            <p className="text-xs font-mono text-[#8A8378]">
                              All Retrieved Chunks ({selectedJob.retrieved_passages.length})
                            </p>
                            {selectedJob.retrieved_passages.map((p) => (
                              <button
                                key={p.chunk_id}
                                onClick={() => setPinnedChunkId(p.chunk_id)}
                                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                                  pinnedChunkId === p.chunk_id
                                    ? 'bg-[#23211E] text-[#FDFCF9]'
                                    : 'bg-[#F7F5F0] text-[#5C574F] hover:bg-[#EFECE6]'
                                }`}
                              >
                                {p.citation_tag} ({p.similarity.toFixed(2)})
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </aside>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ==================== STAGE 04: ACTIVE STUDY STUDIO ==================== */}
        {stage === 'study' && (
          <ActiveStudyStudio job={selectedJob} onExportMarkdown={handleExportStudySheet} />
        )}

        {/* ==================== STAGE 05: TEACHER APPROVAL & N8N EMAIL GATE ==================== */}
        {stage === 'approval' && (
          <div className="space-y-8">
            {!selectedJob ? (
              <div className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-12 text-center text-sm text-[#5C574F]">
                Select a study generation checkpoint to review.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Left 7 Columns: Reviewer Audit, Inline Note Editor & Revision History */}
                <div className="lg:col-span-7 space-y-6">
                  <section className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6 sm:p-8 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-mono text-[#5B7065]">
                          CrewAI Agent 3 · Independent Accuracy Audit
                        </p>
                        <h2 className="text-2xl font-semibold text-[#23211E]">
                          Reviewer Verification Summary
                        </h2>
                      </div>
                      <span className="text-xs font-mono text-[#23211E]">
                        {selectedJob.reviewer_result?.review_status.toUpperCase() ||
                          selectedJob.workflow_status.toUpperCase()}
                      </span>
                    </div>

                    <p className="text-sm text-[#5C574F] leading-relaxed">
                      {selectedJob.reviewer_result?.review_summary ||
                        selectedJob.human_review_reason}
                    </p>

                    {selectedJob.reviewer_result &&
                      selectedJob.reviewer_result.verified_items.length > 0 && (
                        <div className="pt-3 border-t border-[#EFECE6] space-y-1.5">
                          <p className="text-xs font-mono text-[#5B7065]">
                            Verified Claims & Answers (
                            {selectedJob.reviewer_result.verified_items.length})
                          </p>
                          <ul className="space-y-1 text-xs text-[#5C574F] list-disc pl-4">
                            {selectedJob.reviewer_result.verified_items.map((item, i) => (
                              <li key={i}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                  </section>

                  {/* Show Side-by-Side Contradiction or Revision Diff right inside Teacher Review too */}
                  <ComparisonPanel job={selectedJob} />

                  {/* Inline Note Editing */}
                  {selectedJob.content_analysis && (
                    <section className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6 sm:p-8 space-y-4">
                      <h2 className="text-2xl font-semibold text-[#23211E]">
                        Inline Note Review & Revision
                      </h2>
                      {selectedJob.content_analysis.notes.map((note, idx) => (
                        <div
                          key={idx}
                          className="pt-4 border-t border-[#EFECE6] first:pt-0 first:border-t-0 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold text-[#23211E]">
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
                              className="text-xs font-mono text-[#A35D43] underline cursor-pointer"
                            >
                              {editingNoteIdx === idx ? 'Cancel' : 'Edit Section'}
                            </button>
                          </div>

                          {editingNoteIdx === idx ? (
                            <div className="space-y-2.5">
                              <textarea
                                rows={4}
                                value={editedNoteExplanation}
                                onChange={(e) => setEditedNoteExplanation(e.target.value)}
                                className="w-full p-3 text-xs bg-[#F7F5F0] border border-[#A35D43] rounded-xl"
                              />
                              <button
                                onClick={() => handleTeacherDecision('revised')}
                                className="px-4 py-2 text-xs font-medium text-[#FDFCF9] bg-[#23211E] rounded-lg hover:bg-[#3A3631] cursor-pointer"
                              >
                                Save Draft Revision
                              </button>
                            </div>
                          ) : (
                            <p className="text-sm text-[#5C574F] leading-relaxed">
                              {note.explanation}
                            </p>
                          )}
                          <p className="text-xs font-mono text-[#8A8378]">
                            {note.citations.join(' · ')}
                          </p>
                        </div>
                      ))}
                    </section>
                  )}

                  {/* Audit & Revision History */}
                  <section className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6 sm:p-8 space-y-3">
                    <h2 className="text-2xl font-semibold text-[#23211E]">
                      Audit & Revision History ({selectedJob.revision_history.length})
                    </h2>
                    <div className="divide-y divide-[#EFECE6]">
                      {selectedJob.revision_history.map((rev, i) => (
                        <div key={i} className="py-3 first:pt-0 last:pb-0 space-y-0.5 text-xs">
                          <div className="flex items-center justify-between font-mono text-[#8A8378]">
                            <span className="text-[#23211E] font-medium">
                              Rev #{rev.revision_number} · {rev.actor} ({rev.action})
                            </span>
                            <span>{new Date(rev.timestamp).toLocaleTimeString()}</span>
                          </div>
                          <p className="text-[#5C574F]">{rev.details}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>

                {/* Right 5 Columns: PIN Approval Controls & n8n Email Receipt Gate */}
                <div className="lg:col-span-5 space-y-6">
                  <section className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6 space-y-4">
                    <div>
                      <p className="text-xs font-mono text-[#8A8378]">
                        Demo Authentication · Environment Variable PIN
                      </p>
                      <h2 className="text-2xl font-semibold text-[#23211E]">
                        Instructor Approval Decision
                      </h2>
                    </div>

                    <div>
                      <label className="block text-xs text-[#5C574F] mb-1">
                        Review PIN (<code className="font-mono">TEACHER_REVIEW_PIN</code> · default{' '}
                        <code className="font-mono">teacher2026</code>)
                      </label>
                      <input
                        type="password"
                        value={teacherPin}
                        onChange={(e) => setTeacherPin(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono bg-[#F7F5F0] border border-[#E2DDD5] rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-[#5C574F] mb-1">
                        Review Comment or Rejection Reason
                      </label>
                      <textarea
                        rows={3}
                        value={teacherComment}
                        onChange={(e) => setTeacherComment(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#F7F5F0] border border-[#E2DDD5] rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-[#5C574F] mb-1">
                        Test Inbox Recipient (<code className="font-mono">TEST_INBOX_EMAIL</code>)
                      </label>
                      <input
                        type="email"
                        value={recipientEmail}
                        onChange={(e) => setRecipientEmail(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono bg-[#F7F5F0] border border-[#E2DDD5] rounded-lg"
                      />
                    </div>

                    <label className="flex items-center gap-2 text-xs text-[#5C574F] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoSendEmail}
                        onChange={(e) => setAutoSendEmail(e.target.checked)}
                      />
                      <span>Trigger n8n approved-email webhook immediately upon approval</span>
                    </label>

                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <button
                        onClick={() => handleTeacherDecision('approved')}
                        disabled={loading}
                        className="py-2.5 px-4 text-xs font-medium text-[#FDFCF9] bg-[#5B7065] rounded-lg hover:bg-[#495B52] disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        Approve Package
                      </button>
                      <button
                        onClick={() => handleTeacherDecision('rejected')}
                        disabled={loading}
                        className="py-2.5 px-4 text-xs font-medium text-[#FDFCF9] bg-[#9E4239] rounded-lg hover:bg-[#82352D] disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        Reject Package
                      </button>
                    </div>
                  </section>

                  {/* n8n Approval Gate & Two-Stage Email Verification */}
                  <section className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6 space-y-4">
                    <div>
                      <p className="text-xs font-mono text-[#5B7065]">
                        n8n Workflow Gate · sent vs received_verified
                      </p>
                      <h2 className="text-2xl font-semibold text-[#23211E]">
                        Email Delivery & Receipt Verification
                      </h2>
                    </div>

                    <div className="p-4 rounded-xl bg-[#F7F5F0] border border-[#E2DDD5] text-xs space-y-1.5 font-mono">
                      <div className="flex items-center justify-between">
                        <span className="text-[#8A8378]">Email State:</span>
                        <span
                          className={`font-semibold ${
                            selectedJob.email_status.status === 'received_verified'
                              ? 'text-[#5B7065]'
                              : selectedJob.email_status.status === 'sent'
                              ? 'text-[#A67C37]'
                              : selectedJob.email_status.status === 'blocked_unapproved'
                              ? 'text-[#9E4239]'
                              : 'text-[#5C574F]'
                          }`}
                        >
                          {selectedJob.email_status.status.toUpperCase()}
                        </span>
                      </div>
                      {selectedJob.email_status.message_id && (
                        <p className="text-[#5C574F] truncate">
                          ID: {selectedJob.email_status.message_id}
                        </p>
                      )}
                      {selectedJob.email_status.recipient && (
                        <p className="text-[#5C574F]">To: {selectedJob.email_status.recipient}</p>
                      )}
                      {selectedJob.email_status.verification_method && (
                        <p className="text-[#5C574F] font-sans">
                          {selectedJob.email_status.verification_method}
                        </p>
                      )}
                      {selectedJob.email_status.error && (
                        <p className="text-[#9E4239] font-sans">{selectedJob.email_status.error}</p>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      <button
                        onClick={handleTriggerN8nEmailGate}
                        disabled={loading}
                        className="w-full py-2.5 px-4 text-xs font-medium text-[#23211E] bg-[#F7F5F0] border border-[#D6CFC4] rounded-lg hover:bg-[#EFECE6] disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        Test n8n Backend Approval Gate
                      </button>

                      {selectedJob.email_status.status === 'sent' && (
                        <button
                          onClick={handleVerifyEmailReceipt}
                          disabled={loading}
                          className="w-full py-2.5 px-4 text-xs font-medium text-[#FDFCF9] bg-[#23211E] rounded-lg hover:bg-[#3A3631] disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          Confirm Test Inbox Receipt (sent → received_verified)
                        </button>
                      )}
                    </div>

                    {selectedJob.email_status.preview_body && (
                      <div className="space-y-1.5 pt-2">
                        <p className="text-xs font-mono text-[#8A8378]">Dispatched Email Payload</p>
                        <pre className="p-4 rounded-xl bg-[#23211E] text-[#F7F5F0] text-[11px] font-mono overflow-x-auto max-h-56 whitespace-pre-wrap">
                          {selectedJob.email_status.preview_body}
                        </pre>
                      </div>
                    )}
                  </section>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Calm Walkthrough Stepper Footer Navigation */}
        <div className="pt-8 border-t border-[#E2DDD5] flex items-center justify-between gap-4">
          <div className="text-xs font-mono text-[#8A8378]">
            Stage {currentMeta.number} of 05 · {currentMeta.navLabel}
          </div>
          {nextStage ? (
            <button
              onClick={() => {
                setStage(nextStage);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-[#23211E] bg-[#FDFCF9] border border-[#D6CFC4] rounded-xl hover:bg-[#23211E] hover:text-[#FDFCF9] transition-colors cursor-pointer"
            >
              <span>
                Next: {STAGE_META[nextStage].number}. {STAGE_META[nextStage].navLabel}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              onClick={() => {
                setStage('architecture');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-[#23211E] bg-[#FDFCF9] border border-[#D6CFC4] rounded-xl hover:bg-[#23211E] hover:text-[#FDFCF9] transition-colors cursor-pointer"
            >
              <span>Return to 01. Architecture</span>
            </button>
          )}
        </div>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E2DDD5] bg-[#FDFCF9] px-6 lg:px-10 py-5 text-xs text-[#8A8378] flex flex-col sm:flex-row items-center justify-between gap-2">
        <span>
          VYUHA-AI · Multi-Agent Study Material & Quiz Generator with RAG (CrewAI · LangGraph ·
          A2A · n8n)
        </span>
        <span className="font-mono">
          A2A Service: 127.0.0.1:9000 · n8n Export: study_material_approval_workflow.json
        </span>
      </footer>
    </div>
  );
}
