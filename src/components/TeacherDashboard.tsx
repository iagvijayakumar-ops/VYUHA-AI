import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  CheckCircle2,
  Cpu,
  FileText,
  FolderOpen,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api.ts';
import type {
  AgentLogRow,
  DemoUserSession,
  DocumentItem,
  QuizAttemptItem,
  ServiceHealthResponse,
  StudyJob,
  TeacherAnalyticsResponse,
} from '../types/study.ts';
import { AIProcessingCenter } from './AIProcessingCenter.tsx';

export type TeacherTab =
  | 'dashboard'
  | 'subjects'
  | 'upload'
  | 'generate'
  | 'ai_review'
  | 'ai_center'
  | 'question_bank'
  | 'analytics'
  | 'notifications'
  | 'settings';

interface TeacherDashboardProps {
  session: DemoUserSession;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onLogout: () => void;
  notify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  session,
  darkMode,
  onToggleDarkMode,
  onLogout,
  notify,
}) => {
  const [activeTab, setActiveTab] = useState<TeacherTab>('dashboard');
  const [loading, setLoading] = useState<boolean>(true);

  const [health, setHealth] = useState<ServiceHealthResponse | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [jobs, setJobs] = useState<StudyJob[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [agentLogs, setAgentLogs] = useState<AgentLogRow[]>([]);
  const [analytics, setAnalytics] = useState<TeacherAnalyticsResponse | null>(null);
  const [attempts, setAttempts] = useState<QuizAttemptItem[]>([]);

  // Upload state
  const [uploadCategory, setUploadCategory] = useState<string>('course_notes');
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [pasteFilename, setPasteFilename] = useState<string>('');
  const [pasteContent, setPasteContent] = useState<string>('');

  // Generate Quiz state
  const [courseName, setCourseName] = useState<string>('CS304: Theory of Computation');
  const [requestedTopic, setRequestedTopic] = useState<string>(
    'Unit 2 — Regular Expressions, Kleene Closure & Thompson Construction'
  );
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [numQuestions, setNumQuestions] = useState<number>(5);
  const [difficulty, setDifficulty] = useState<string>('mixed');
  const [learningLevel, setLearningLevel] = useState<string>('undergraduate');
  const [questionTypes, setQuestionTypes] = useState<string[]>(['mcq']);
  const [teacherInstructions, setTeacherInstructions] = useState<string>('');
  const [demoMode, setDemoMode] = useState<string>('normal');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  // AI Review / Approval Gate state
  const [teacherPin, setTeacherPin] = useState<string>('teacher2026');
  const [teacherComment, setTeacherComment] = useState<string>(
    'Verified all RAG citations and quiz answers for student release.'
  );
  const [recipientEmail, setRecipientEmail] = useState<string>('student@vyuha.ai');
  const [autoTriggerEmail, setAutoTriggerEmail] = useState<boolean>(true);
  const [isSubmittingDecision, setIsSubmittingDecision] = useState<boolean>(false);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [editedQuestionText, setEditedQuestionText] = useState<string>('');
  const [editedExplanationText, setEditedExplanationText] = useState<string>('');

  // Question Bank Filter state
  const [bankSearch, setBankSearch] = useState<string>('');
  const [bankDifficulty, setBankDifficulty] = useState<string>('all');

  const activeJob = jobs.find((j) => j.job_id === selectedJobId) || jobs[0] || null;

  const refreshAllData = useCallback(async () => {
    try {
      setLoading(true);
      const [healthRes, docsRes, jobsRes, analyticsRes, attemptsRes] = await Promise.all([
        api.getHealthServices(),
        api.getDocuments(),
        api.getJobs(),
        api.getTeacherAnalytics(),
        api.getStudentQuizAttempts(),
      ]);
      setHealth(healthRes);
      setDocuments(docsRes.documents);
      setJobs(jobsRes.jobs);
      setAnalytics(analyticsRes);
      setAttempts(attemptsRes.attempts);

      if (jobsRes.jobs.length > 0 && !selectedJobId) {
        setSelectedJobId(jobsRes.jobs[0].job_id);
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to load workspace data.');
    } finally {
      setLoading(false);
    }
  }, [selectedJobId, notify]);

  useEffect(() => {
    refreshAllData();
  }, [refreshAllData]);

  useEffect(() => {
    if (!activeJob?.job_id) return;
    api
      .getJobAgentLogs(activeJob.job_id)
      .then((res) => setAgentLogs(res.agent_logs))
      .catch(() => setAgentLogs([]));
  }, [activeJob?.job_id]);

  // Handlers
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    setUploadProgress(35);
    try {
      const interval = setInterval(() => {
        setUploadProgress((p) => (p < 85 ? p + 15 : p));
      }, 150);
      const res = await api.uploadDocumentFile(file, uploadCategory);
      clearInterval(interval);
      setUploadProgress(100);
      notify('success', res.message);
      await refreshAllData();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Document upload failed.');
    } finally {
      setTimeout(() => {
        setIsUploading(false);
        setUploadProgress(0);
      }, 400);
      e.target.value = '';
    }
  };

  const handlePasteUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteFilename.trim() || !pasteContent.trim()) {
      notify('error', 'Please enter both a filename (with extension) and document content.');
      return;
    }
    setIsUploading(true);
    try {
      const res = await api.uploadDocumentText(
        pasteFilename.trim(),
        uploadCategory,
        pasteContent
      );
      notify('success', res.message);
      setPasteFilename('');
      setPasteContent('');
      await refreshAllData();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to index text document.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteDocument = async (docId: string, filename: string) => {
    try {
      await api.deleteDocument(docId);
      notify('info', `Removed "${filename}" from active ChromaDB index.`);
      await refreshAllData();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleGeneratePackage = async (overrideMode?: string) => {
    const modeToRun = overrideMode || demoMode;
    setIsGenerating(true);
    try {
      let topic = requestedTopic;
      let docIds = selectedDocIds.length > 0 ? selectedDocIds : undefined;

      if (modeToRun === 'demo3_contradiction') {
        topic = 'CS304 Exam Policy: Late Submission Penalty & Midterm Calculator Rules';
        docIds = ['doc_conflict_policy_a', 'doc_conflict_policy_b'];
      } else if (modeToRun === 'demo4_missing_evidence') {
        topic = 'What is the exact internal assessment grace-mark policy?';
      }

      const res = await api.generateStudyPackage({
        course_name: courseName,
        requested_topic: topic,
        document_ids: docIds,
        generation_settings: {
          learning_level: learningLevel,
          summary_length: 'standard',
          num_questions: numQuestions,
          question_types: questionTypes,
          difficulty,
          teacher_instructions: teacherInstructions,
          demo_mode: modeToRun,
        },
      });

      await refreshAllData();
      setSelectedJobId(res.job.job_id);
      notify(
        'success',
        `Workflow completed for "${res.job.requested_topic}" (Status: ${res.job.workflow_status}).`
      );
      if (!overrideMode) {
        setActiveTab('ai_review');
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Generation workflow failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleTeacherDecision = async (decision: 'approved' | 'rejected' | 'revised') => {
    if (!activeJob) return;
    setIsSubmittingDecision(true);
    try {
      const res = await api.submitTeacherDecision(activeJob.job_id, {
        teacher_pin: teacherPin,
        decision,
        comment: teacherComment,
        edited_quiz_package: activeJob.quiz_package,
        auto_trigger_n8n_email: decision === 'approved' && autoTriggerEmail,
        recipient_email: recipientEmail,
      });
      await refreshAllData();
      setSelectedJobId(res.job.job_id);
      notify(
        decision === 'approved' ? 'success' : decision === 'rejected' ? 'info' : 'success',
        `Package ${res.job.job_id} marked as ${decision.toUpperCase()}.`
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Teacher decision failed.');
    } finally {
      setIsSubmittingDecision(false);
    }
  };

  const handleSaveQuestionEdit = async (questionId: string) => {
    if (!activeJob || !activeJob.quiz_package) return;
    const updatedQuestions = activeJob.quiz_package.questions.map((q) =>
      q.question_id === questionId
        ? { ...q, question: editedQuestionText, explanation: editedExplanationText }
        : q
    );
    const updatedQuizPackage = {
      ...activeJob.quiz_package,
      questions: updatedQuestions,
    };

    setIsSubmittingDecision(true);
    try {
      const res = await api.submitTeacherDecision(activeJob.job_id, {
        teacher_pin: teacherPin,
        decision: 'revised',
        comment: `Edited question ${questionId} prior to approval.`,
        edited_quiz_package: updatedQuizPackage,
      });
      setEditingQuestionId(null);
      await refreshAllData();
      setSelectedJobId(res.job.job_id);
      notify('success', `Saved inline edit to Question ${questionId}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to save question edit.');
    } finally {
      setIsSubmittingDecision(false);
    }
  };

  const handleVerifyEmailReceipt = async () => {
    if (!activeJob) return;
    try {
      await api.verifyEmailReceipt(
        activeJob.job_id,
        `Independently confirmed inbox delivery at ${recipientEmail}`
      );
      await refreshAllData();
      notify('success', 'Email status transitioned from sent → received_verified.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not verify inbox receipt.');
    }
  };

  // Distinct courses/subjects derived from jobs and documents
  const subjectList = Array.from(
    new Set([
      ...jobs.map((j) => j.course_name),
      'CS304: Theory of Computation',
      'CS401: Compiler Design & Automata',
    ])
  );

  const pendingJobs = jobs.filter((j) => j.teacher_decision === 'pending');
  const approvedJobs = jobs.filter((j) => j.teacher_decision === 'approved');

  const navItems: Array<{ id: TeacherTab; label: string; icon: React.ElementType; count?: number }> =
    [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'subjects', label: 'My Subjects', icon: BookOpen, count: subjectList.length },
      { id: 'upload', label: 'Upload Materials', icon: Upload, count: documents.length },
      { id: 'generate', label: 'Generate Quiz', icon: Sparkles },
      {
        id: 'ai_review',
        label: 'AI Review',
        icon: ShieldCheck,
        count: pendingJobs.length,
      },
      { id: 'ai_center', label: 'AI Processing Center', icon: Cpu },
      {
        id: 'question_bank',
        label: 'Question Bank',
        icon: HelpCircle,
        count: analytics?.approved_question_bank.length || 0,
      },
      { id: 'analytics', label: 'Student Analytics', icon: BarChart3 },
      { id: 'notifications', label: 'Notifications', icon: Bell, count: pendingJobs.length },
      { id: 'settings', label: 'Settings', icon: Settings },
    ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 flex">
      {/* Sidebar Navigation */}
      <aside className="w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-col justify-between">
        <div>
          <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <div className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                VYUHA-AI
              </div>
              <div className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                Faculty Assessment Studio
              </div>
            </div>
          </div>

          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const IconComp = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <IconComp className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {typeof item.count === 'number' && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        isActive ? 'text-indigo-100' : 'text-slate-400'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Profile & Logout */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="text-xs">
            <div className="font-semibold text-slate-900 dark:text-white truncate">
              {session.name}
            </div>
            <div className="text-slate-500 dark:text-slate-400 truncate">{session.email}</div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 hover:border-rose-300 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-20 bg-white/90 dark:bg-[#111827]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-900 dark:text-white">Teacher Portal</span>
            <span aria-hidden="true">/</span>
            <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
              {navItems.find((n) => n.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => refreshAllData()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-500 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Sync Data</span>
            </button>
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-500 transition-colors cursor-pointer"
              title="Toggle Theme"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="p-6 max-w-7xl w-full mx-auto space-y-6">
          {/* 1. DASHBOARD OVERVIEW */}
          {activeTab === 'dashboard' && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                    Faculty Assessment Overview
                  </h1>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Welcome back, {session.name} · {session.department}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('upload')}
                    className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:border-indigo-500 transition-colors cursor-pointer"
                  >
                    Upload Course Material
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('generate')}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer"
                  >
                    Generate New Assessment
                  </button>
                </div>
              </div>

              {/* 5 Overview KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  {
                    label: 'Total Subjects',
                    value: subjectList.length,
                    sub: 'Active curriculum courses',
                  },
                  {
                    label: 'Uploaded Documents',
                    value: documents.length,
                    sub: `${health?.rag_vector_store.chunks_count ?? 0} indexed RAG chunks`,
                  },
                  {
                    label: 'Generated Quizzes',
                    value: jobs.length,
                    sub: `${approvedJobs.length} approved for students`,
                  },
                  {
                    label: 'Pending Approvals',
                    value: pendingJobs.length,
                    sub: 'Awaiting teacher PIN gate',
                  },
                  {
                    label: 'Student Participation',
                    value: `${attempts.length} Attempts`,
                    sub: `Avg Score: ${analytics?.average_quiz_score ?? 0}%`,
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5"
                  >
                    <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                      {kpi.label}
                    </div>
                    <div className="font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                      {kpi.value}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      {kpi.sub}
                    </div>
                  </div>
                ))}
              </div>

              {/* Architecture & Service Status Strip */}
              {health && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Multi-Agent &amp; A2A Service Health Telemetry
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('ai_center')}
                      className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      Open AI Processing Center →
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <div className="text-slate-500">Main Orchestrator</div>
                      <div className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                        HEALTHY · PID {health.backend.pid}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {health.backend.database}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <div className="text-slate-500">Separate-Process A2A Specialist</div>
                      <div className="font-mono font-semibold text-indigo-600 dark:text-indigo-400 mt-0.5">
                        {health.a2a_specialist.status.toUpperCase()} · PID{' '}
                        {health.a2a_specialist.specialist_pid ?? 'Offline'}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {health.a2a_specialist.url}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <div className="text-slate-500">ChromaDB Vector RAG</div>
                      <div className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                        {health.rag_vector_store.documents_count} Docs ·{' '}
                        {health.rag_vector_store.chunks_count} Chunks
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Model: {health.rag_vector_store.embedding_model}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <div className="text-slate-500">n8n Automation &amp; Email Gate</div>
                      <div className="font-mono font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                        {health.email_service.status.toUpperCase()}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                        Inbox: {health.email_service.recipient_inbox}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Recent Assessment Packages Queue */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Recent AI-Generated Assessment Packages
                    </h2>
                    <p className="text-xs text-slate-500">
                      Select any package to review citations, edit questions, or authorize release.
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-2.5 pr-4 font-semibold">Job ID</th>
                        <th className="py-2.5 px-4 font-semibold">Subject &amp; Topic</th>
                        <th className="py-2.5 px-4 font-semibold">Workflow Status</th>
                        <th className="py-2.5 px-4 font-semibold">Teacher Gate</th>
                        <th className="py-2.5 pl-4 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                      {jobs.map((j) => (
                        <tr key={j.job_id} className="hover:bg-slate-50/80 dark:hover:bg-slate-900/50">
                          <td className="py-3 pr-4 font-mono text-slate-600 dark:text-slate-400">
                            {j.job_id}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {j.requested_topic}
                            </div>
                            <div className="text-[11px] text-slate-500">{j.course_name}</div>
                          </td>
                          <td className="py-3 px-4 font-mono">
                            {j.workflow_status}
                            {j.revision_count > 0 && ` (Rev #${j.revision_count})`}
                          </td>
                          <td className="py-3 px-4 font-mono font-semibold">
                            <span
                              className={
                                j.teacher_decision === 'approved'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : j.teacher_decision === 'rejected'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }
                            >
                              {j.teacher_decision.toUpperCase()}
                            </span>
                          </td>
                          <td className="py-3 pl-4 text-right space-x-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedJobId(j.job_id);
                                setActiveTab('ai_review');
                              }}
                              className="px-3 py-1.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-semibold hover:bg-indigo-100 transition-colors cursor-pointer"
                            >
                              Review Package
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* 2. MY SUBJECTS */}
          {activeTab === 'subjects' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  My Academic Subjects
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Manage curriculum courses, indexed syllabus files, and generated study modules.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {subjectList.map((subj) => {
                  const subjJobs = jobs.filter((j) => j.course_name === subj);
                  const subjApproved = subjJobs.filter((j) => j.teacher_decision === 'approved');
                  return (
                    <div
                      key={subj}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between"
                    >
                      <div>
                        <div className="text-xs font-mono text-indigo-600 dark:text-indigo-400 mb-1">
                          Active Course Workspace
                        </div>
                        <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-2">
                          {subj}
                        </h3>
                        <div className="flex items-center gap-3 text-xs text-slate-500 mb-4">
                          <span>{subjJobs.length} Generated Packages</span>
                          <span aria-hidden="true">·</span>
                          <span>{subjApproved.length} Approved for Students</span>
                          <span aria-hidden="true">·</span>
                          <span>{documents.length} Shared Course Documents</span>
                        </div>
                      </div>
                      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setCourseName(subj);
                            setActiveTab('generate');
                          }}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors cursor-pointer"
                        >
                          Generate Quiz for Subject
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('upload')}
                          className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-lg hover:border-indigo-500 transition-colors cursor-pointer"
                        >
                          Upload Syllabus / Notes
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. UPLOAD MATERIALS */}
          {activeTab === 'upload' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                    Upload &amp; Index Academic Materials
                  </h1>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Upload PDF, DOCX, TXT, or Markdown course documents into ChromaDB with preserved
                    page and section heading citations.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await api.resetSampleDocuments();
                    notify('info', res.message);
                    await refreshAllData();
                  }}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-500 transition-colors cursor-pointer"
                >
                  Restore Default Sample Documents
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* File Upload Dropzone */}
                <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-2">
                    Upload Document File (PDF, DOCX, TXT, MD)
                  </h2>
                  <p className="text-xs text-slate-500 mb-4">
                    Files are validated for readable text, split by page/section headings, and
                    embedded into ChromaDB.
                  </p>

                  <div className="mb-4">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Document Category
                    </label>
                    <select
                      value={uploadCategory}
                      onChange={(e) => setUploadCategory(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    >
                      <option value="course_notes">Lecture &amp; Course Notes</option>
                      <option value="syllabus">Course Syllabus</option>
                      <option value="policy">Examination / Department Policy</option>
                      <option value="reference">Reference Textbook Excerpt</option>
                    </select>
                  </div>

                  <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 rounded-xl p-8 text-center cursor-pointer transition-colors">
                    <Upload className="w-8 h-8 text-indigo-600 dark:text-indigo-400 mb-2" />
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      Click to select PDF, DOCX, TXT, or Markdown file
                    </span>
                    <span className="text-xs text-slate-500 mt-1">
                      Maximum file size: 15 MB · Automatic page &amp; section metadata extraction
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.docx,.txt,.md,.markdown"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>

                  {isUploading && (
                    <div className="mt-4">
                      <div className="flex justify-between text-xs font-mono mb-1">
                        <span>Extracting &amp; vectorizing chunks...</span>
                        <span>{uploadProgress}%</span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-600 transition-all duration-200"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Direct Markdown / Text Lecture Notes Creator */}
                <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-2">
                    Quick-Create or Paste Lecture Document
                  </h2>
                  <p className="text-xs text-slate-500 mb-4">
                    Use <code className="font-mono">## Section Title</code> or{' '}
                    <code className="font-mono">[Page N]</code> markers to test exact citation
                    grounding.
                  </p>

                  <form onSubmit={handlePasteUpload} className="space-y-3">
                    <input
                      type="text"
                      value={pasteFilename}
                      onChange={(e) => setPasteFilename(e.target.value)}
                      placeholder="e.g. Unit4_Turing_Machines.pdf or Lecture5_Notes.md"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    />
                    <textarea
                      rows={5}
                      value={pasteContent}
                      onChange={(e) => setPasteContent(e.target.value)}
                      placeholder="[Page 1]&#10;## Section: Turing Machine Formal Definition&#10;A Deterministic Turing Machine is a 7-tuple M = (Q, Σ, Γ, δ, q0, q_accept, q_reject)..."
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    />
                    <button
                      type="submit"
                      disabled={isUploading}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Index Document into ChromaDB</span>
                    </button>
                  </form>
                </div>
              </div>

              {/* Indexed Documents Table */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-4">
                  Indexed Repository Documents ({documents.length})
                </h2>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-2.5 pr-4 font-semibold">File Name</th>
                        <th className="py-2.5 px-4 font-semibold">Category</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Size</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Vector Chunks</th>
                        <th className="py-2.5 px-4 font-semibold">Processing Status</th>
                        <th className="py-2.5 pl-4 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                      {documents.map((doc) => (
                        <tr
                          key={doc.document_id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-900/50"
                        >
                          <td className="py-3 pr-4">
                            <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                              <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                              <span>{doc.filename}</span>
                            </div>
                            <div className="font-mono text-[11px] text-slate-400">
                              ID: {doc.document_id}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">
                            {doc.category}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {(doc.file_size / 1024).toFixed(1)} KB
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                            {doc.chunk_count}
                          </td>
                          <td className="py-3 px-4 font-mono text-emerald-600 dark:text-emerald-400">
                            {doc.status.toUpperCase()}
                          </td>
                          <td className="py-3 pl-4 text-right space-x-2">
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await api.reindexDocument(doc.document_id);
                                notify('success', res.message);
                                await refreshAllData();
                              }}
                              className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:border-indigo-500 text-slate-700 dark:text-slate-300 cursor-pointer"
                            >
                              Re-index
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDocument(doc.document_id, doc.filename)}
                              className="p-1.5 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                              title="Delete Document"
                            >
                              <Trash2 className="w-3.5 h-3.5 inline" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 4. GENERATE QUIZ */}
          {activeTab === 'generate' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Generate Multi-Agent Study Package &amp; Quiz
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Configure subject, source documents, question parameters, and execution mode.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Subject / Course Name
                    </label>
                    <input
                      type="text"
                      value={courseName}
                      onChange={(e) => setCourseName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Target Unit or Assessment Topic
                    </label>
                    <input
                      type="text"
                      value={requestedTopic}
                      onChange={(e) => setRequestedTopic(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>
                </div>

                {/* Select Uploaded PDF / Course Documents */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Select Source Documents (Leave all unchecked to search entire course collection)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {documents.map((doc) => {
                      const isChecked = selectedDocIds.includes(doc.document_id);
                      return (
                        <label
                          key={doc.document_id}
                          className={`flex items-center gap-2.5 p-3 rounded-lg border text-xs cursor-pointer transition-colors ${
                            isChecked
                              ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedDocIds((prev) => [...prev, doc.document_id]);
                              } else {
                                setSelectedDocIds((prev) =>
                                  prev.filter((id) => id !== doc.document_id)
                                );
                              }
                            }}
                          />
                          <div className="truncate">
                            <div className="font-semibold text-slate-900 dark:text-white truncate">
                              {doc.filename}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {doc.chunk_count} chunks · {doc.category}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Number of Questions ({numQuestions})
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      value={numQuestions}
                      onChange={(e) => setNumQuestions(Number(e.target.value))}
                      className="w-full"
                    />
                    <div className="flex justify-between text-[11px] font-mono text-slate-400">
                      <span>1 Question</span>
                      <span>3 Questions</span>
                      <span>5 Questions</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Difficulty Calibration
                    </label>
                    <select
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    >
                      <option value="mixed">Mixed (Easy, Medium &amp; Hard)</option>
                      <option value="easy">Easy (Foundational Recall)</option>
                      <option value="medium">Medium (Conceptual Application)</option>
                      <option value="hard">Hard (Formal Proofs &amp; Edge Cases)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Pipeline Execution Mode
                    </label>
                    <select
                      value={demoMode}
                      onChange={(e) => setDemoMode(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    >
                      <option value="normal">Standard Supported Generation</option>
                      <option value="demo2_unsupported_correction">
                        Test Accuracy Reviewer Self-Correction Loop
                      </option>
                      <option value="demo3_contradiction">
                        Test Conflicting Documents Escalation
                      </option>
                      <option value="demo4_missing_evidence">
                        Test Missing Evidence Zero-Fabrication Guard
                      </option>
                      <option value="demo6_a2a_unavailable">
                        Test Separate-Process A2A Offline Escalation
                      </option>
                    </select>
                  </div>
                </div>

                {/* Question types & instructions */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Question Types &amp; Learning Level
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      {[
                        { id: 'mcq', label: 'Multiple Choice (MCQ)' },
                        { id: 'true_false', label: 'True / False' },
                        { id: 'short_answer', label: 'Short Answer' },
                      ].map((qt) => (
                        <label key={qt.id} className="inline-flex items-center gap-1.5 text-xs">
                          <input
                            type="checkbox"
                            checked={questionTypes.includes(qt.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setQuestionTypes((prev) => [...prev, qt.id]);
                              } else if (questionTypes.length > 1) {
                                setQuestionTypes((prev) => prev.filter((t) => t !== qt.id));
                              }
                            }}
                          />
                          <span>{qt.label}</span>
                        </label>
                      ))}
                      <select
                        value={learningLevel}
                        onChange={(e) => setLearningLevel(e.target.value)}
                        className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                      >
                        <option value="introductory">Introductory</option>
                        <option value="undergraduate">Undergraduate</option>
                        <option value="advanced">Advanced / Honors</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Faculty Instructions for CrewAI Agents (Optional)
                    </label>
                    <input
                      type="text"
                      value={teacherInstructions}
                      onChange={(e) => setTeacherInstructions(e.target.value)}
                      placeholder="e.g. Emphasize formal proofs and exact page/section citations."
                      className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end">
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => handleGeneratePackage()}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                  >
                    {isGenerating ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Executing Multi-Agent LangGraph Pipeline...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Launch Multi-Agent Generation</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 5. AI REVIEW & HUMAN APPROVAL GATE */}
          {activeTab === 'ai_review' && (
            <div className="space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                    AI Review &amp; Faculty Approval Console
                  </h1>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Inspect Accuracy Reviewer findings, verify source citations, edit questions, and
                    approve or reject packages.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <select
                    value={activeJob?.job_id || ''}
                    onChange={(e) => setSelectedJobId(e.target.value)}
                    className="px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    {jobs.map((j) => (
                      <option key={j.job_id} value={j.job_id}>
                        {j.job_id} · {j.requested_topic.slice(0, 35)} ({j.teacher_decision})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => handleGeneratePackage(activeJob?.generation_settings.demo_mode)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-500 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
                    <span>Regenerate</span>
                  </button>
                </div>
              </div>

              {!activeJob ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-12 text-center text-sm text-slate-500">
                  No generated packages available for review.
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left 8 Cols: Reviewer Summary, Contradictions, Questions & Notes */}
                  <div className="lg:col-span-8 space-y-6">
                    {/* Reviewer & A2A Verification Card */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
                      <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-slate-800">
                        <div>
                          <div className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                            Job {activeJob.job_id} · Workflow Status: {activeJob.workflow_status}
                          </div>
                          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                            {activeJob.requested_topic}
                          </h2>
                        </div>
                        <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                          Reviewer: {activeJob.reviewer_result?.review_status || 'N/A'}
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed mb-4">
                        {activeJob.reviewer_result?.review_summary ||
                          activeJob.human_review_reason ||
                          'No reviewer report available.'}
                      </p>

                      {/* Cross-Document Contradictions Alert if present */}
                      {activeJob.a2a_result?.contradiction_details &&
                        activeJob.a2a_result.contradiction_details.length > 0 && (
                          <div className="p-4 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 space-y-2 mb-4">
                            <div className="text-xs font-bold text-rose-700 dark:text-rose-300">
                              A2A Specialist Contradiction Alert (Both Citations Preserved):
                            </div>
                            {activeJob.a2a_result.contradiction_details.map((c, idx) => (
                              <div key={idx} className="text-xs text-slate-700 dark:text-slate-300">
                                <strong>{c.topic_area}:</strong>
                                <div className="mt-1 pl-3 border-l border-rose-300">
                                  <div>
                                    • {c.source_a}: {c.claim_a}
                                  </div>
                                  <div>
                                    • {c.source_b}: {c.claim_b}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                      {/* Verified Items List */}
                      {activeJob.reviewer_result?.verified_items &&
                        activeJob.reviewer_result.verified_items.length > 0 && (
                          <div>
                            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                              Accuracy Reviewer Verified Claims (
                              {activeJob.reviewer_result.verified_items.length}):
                            </div>
                            <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400 font-mono">
                              {activeJob.reviewer_result.verified_items.map((item, idx) => (
                                <li key={idx} className="flex items-start gap-2">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                    </div>

                    {/* Generated Quiz Questions with Edit Capability */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                          Generated Quiz Questions (
                          {activeJob.quiz_package?.questions.length || 0})
                        </h3>
                        <span className="text-xs text-slate-500">
                          Click &ldquo;Edit Question&rdquo; on any item to modify text before approving
                        </span>
                      </div>

                      {!activeJob.quiz_package || activeJob.quiz_package.questions.length === 0 ? (
                        <p className="text-xs text-slate-500 py-4">
                          No quiz questions were generated for this package (e.g., halted by missing
                          evidence safety guard).
                        </p>
                      ) : (
                        <div className="space-y-4">
                          {activeJob.quiz_package.questions.map((q) => {
                            const isEditing = editingQuestionId === q.question_id;
                            return (
                              <div
                                key={q.question_id}
                                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-3"
                              >
                                <div className="flex items-center justify-between text-xs">
                                  <div className="flex items-center gap-2 font-mono">
                                    <span className="font-bold text-indigo-600 dark:text-indigo-400">
                                      {q.question_id}
                                    </span>
                                    <span>·</span>
                                    <span className="uppercase">{q.difficulty}</span>
                                    <span>·</span>
                                    <span>{q.citation_list.join(', ')}</span>
                                  </div>
                                  {!isEditing && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingQuestionId(q.question_id);
                                        setEditedQuestionText(q.question);
                                        setEditedExplanationText(q.explanation);
                                      }}
                                      className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                                    >
                                      Edit Question
                                    </button>
                                  )}
                                </div>

                                {isEditing ? (
                                  <div className="space-y-3">
                                    <div>
                                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                                        Question Stem
                                      </label>
                                      <textarea
                                        rows={2}
                                        value={editedQuestionText}
                                        onChange={(e) => setEditedQuestionText(e.target.value)}
                                        className="w-full px-3 py-2 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                                        Cited Explanation
                                      </label>
                                      <textarea
                                        rows={2}
                                        value={editedExplanationText}
                                        onChange={(e) => setEditedExplanationText(e.target.value)}
                                        className="w-full px-3 py-2 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                                      />
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        disabled={isSubmittingDecision}
                                        onClick={() => handleSaveQuestionEdit(q.question_id)}
                                        className="px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded hover:bg-indigo-500 cursor-pointer"
                                      >
                                        Save Revision
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingQuestionId(null)}
                                        className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                                      {q.question}
                                    </div>
                                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                      {q.options.map((opt, i) => {
                                        const isCorrect = opt === q.correct_answer;
                                        return (
                                          <li
                                            key={i}
                                            className={`p-2.5 rounded-lg border ${
                                              isCorrect
                                                ? 'border-emerald-500/60 bg-emerald-50/60 dark:bg-emerald-950/30 font-semibold text-emerald-900 dark:text-emerald-200'
                                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                                            }`}
                                          >
                                            {opt} {isCorrect && ' (Correct Answer)'}
                                          </li>
                                        );
                                      })}
                                    </ul>
                                    <div className="text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-200/70 dark:border-slate-800/70">
                                      <strong>Explanation:</strong> {q.explanation}
                                    </div>
                                  </>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right 4 Cols: PIN-Protected Teacher Decision Gate & n8n Email Tracker */}
                  <div className="lg:col-span-4 space-y-6 sticky top-20">
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
                      <div>
                        <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                          Human-in-the-Loop Gate
                        </div>
                        <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                          Faculty Approval Decision
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Approving releases this package to the Student Portal and optionally
                          dispatches the n8n verified email package.
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Teacher Review PIN (Default: <code className="font-mono">teacher2026</code>)
                        </label>
                        <input
                          type="password"
                          value={teacherPin}
                          onChange={(e) => setTeacherPin(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Reviewer Audit Comment
                        </label>
                        <textarea
                          rows={2}
                          value={teacherComment}
                          onChange={(e) => setTeacherComment(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                        />
                      </div>

                      <div>
                        <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 mb-2">
                          <input
                            type="checkbox"
                            checked={autoTriggerEmail}
                            onChange={(e) => setAutoTriggerEmail(e.target.checked)}
                          />
                          <span>Dispatch n8n email notification on approval</span>
                        </label>
                        {autoTriggerEmail && (
                          <input
                            type="email"
                            value={recipientEmail}
                            onChange={(e) => setRecipientEmail(e.target.value)}
                            placeholder="Recipient email"
                            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                          />
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-2">
                        <button
                          type="button"
                          disabled={isSubmittingDecision}
                          onClick={() => handleTeacherDecision('approved')}
                          className="flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Approve Package</span>
                        </button>
                        <button
                          type="button"
                          disabled={isSubmittingDecision}
                          onClick={() => handleTeacherDecision('rejected')}
                          className="flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg transition-colors cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>Reject Package</span>
                        </button>
                      </div>

                      {/* n8n Email Delivery vs Inbox Receipt Verification Status */}
                      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-xs space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">n8n Email Gate Status:</span>
                          <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                            {activeJob.email_status.status}
                          </span>
                        </div>
                        {activeJob.email_status.error && (
                          <p className="text-rose-600 dark:text-rose-400 text-[11px]">
                            {activeJob.email_status.error}
                          </p>
                        )}
                        {activeJob.email_status.status === 'sent' && (
                          <button
                            type="button"
                            onClick={handleVerifyEmailReceipt}
                            className="w-full py-2 px-3 text-xs font-semibold rounded-lg border border-emerald-500 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                          >
                            Verify Test Inbox Receipt (sent → received_verified)
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 6. AI PROCESSING CENTER */}
          {activeTab === 'ai_center' && (
            <AIProcessingCenter
              job={activeJob}
              jobs={jobs}
              agentLogs={agentLogs}
              health={health}
              onSelectJob={(id) => setSelectedJobId(id)}
              onTriggerScenario={async (mode) => {
                await handleGeneratePackage(mode);
              }}
              isGenerating={isGenerating}
            />
          )}

          {/* 7. QUESTION BANK */}
          {activeTab === 'question_bank' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                    Approved Question Bank
                  </h1>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Browse, search, and filter all faculty-approved questions and their verified
                    course citations.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={bankSearch}
                      onChange={(e) => setBankSearch(e.target.value)}
                      placeholder="Search questions or citations..."
                      className="pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <select
                    value={bankDifficulty}
                    onChange={(e) => setBankDifficulty(e.target.value)}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="all">All Difficulties</option>
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>

              <div className="space-y-4">
                {(analytics?.approved_question_bank || [])
                  .filter((q) => {
                    const matchesDiff =
                      bankDifficulty === 'all' || q.difficulty === bankDifficulty;
                    const matchesSearch =
                      !bankSearch.trim() ||
                      q.question.toLowerCase().includes(bankSearch.toLowerCase()) ||
                      q.requested_topic.toLowerCase().includes(bankSearch.toLowerCase()) ||
                      q.citation_list.some((c) =>
                        c.toLowerCase().includes(bankSearch.toLowerCase())
                      );
                    return matchesDiff && matchesSearch;
                  })
                  .map((q, idx) => (
                    <div
                      key={`${q.job_id}_${q.question_id}_${idx}`}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <div className="flex items-center gap-2 font-mono">
                          <span className="font-bold text-indigo-600 dark:text-indigo-400">
                            {q.question_id}
                          </span>
                          <span>·</span>
                          <span className="uppercase">{q.difficulty}</span>
                          <span>·</span>
                          <span>{q.course_name}</span>
                        </div>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400">
                          {q.citation_list.join(', ')}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {q.question}
                      </div>
                      <div className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                        Correct Answer: {q.correct_answer}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400">
                        Explanation: {q.explanation}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* 8. STUDENT ANALYTICS */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Student Performance Analytics
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Real SQLite quiz attempt records submitted from the Student Portal.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
                  <div className="text-xs text-slate-500">Total Quiz Submissions</div>
                  <div className="font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                    {attempts.length}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
                  <div className="text-xs text-slate-500">Average Assessment Score</div>
                  <div className="font-display text-2xl font-bold text-indigo-600 dark:text-indigo-400 tabular-nums mt-1">
                    {analytics?.average_quiz_score ?? 0}%
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
                  <div className="text-xs text-slate-500">Released Approved Quizzes</div>
                  <div className="font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
                    {approvedJobs.length}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-4">
                  Student Attempt History (Live Database Records)
                </h2>
                {attempts.length === 0 ? (
                  <p className="text-xs text-slate-500">No student quiz attempts recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                          <th className="py-2.5 pr-4 font-semibold">Student</th>
                          <th className="py-2.5 px-4 font-semibold">Subject &amp; Topic</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Score</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Percentage</th>
                          <th className="py-2.5 pl-4 font-semibold text-right">Completed At</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                        {attempts.map((att) => (
                          <tr key={att.attempt_id}>
                            <td className="py-3 pr-4">
                              <div className="font-semibold text-slate-900 dark:text-white">
                                {att.student_name}
                              </div>
                              <div className="text-[11px] text-slate-500">{att.student_email}</div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-medium text-slate-900 dark:text-white">
                                {att.topic}
                              </div>
                              <div className="text-[11px] text-slate-500">{att.course_name}</div>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {att.score} / {att.total_questions}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                              {att.percentage}%
                            </td>
                            <td className="py-3 pl-4 text-right font-mono text-slate-500">
                              {new Date(att.completed_at).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 9. NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Faculty Notifications &amp; Workflow Alerts
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Real-time alerts for pending approval gates, cross-document contradictions, and
                  n8n email deliveries.
                </p>
              </div>

              <div className="space-y-3">
                {jobs.map((j) => (
                  <div
                    key={j.job_id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                        Job {j.job_id} · {j.workflow_status}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {j.requested_topic}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {j.human_review_reason ||
                          `Teacher decision: ${j.teacher_decision} · Email status: ${j.email_status.status}`}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedJobId(j.job_id);
                        setActiveTab('ai_review');
                      }}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white transition-colors shrink-0 cursor-pointer"
                    >
                      Open in Review
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 10. SETTINGS */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Faculty Workspace Settings
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Configure RAG thresholds, separate-process A2A availability testing, and security
                  controls.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5">
                <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      Separate-Process A2A Specialist Simulation (Port 9000)
                    </div>
                    <p className="text-xs text-slate-500">
                      Toggle simulated A2A specialist outage to verify graceful escalation without
                      assuming approval.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const nextState = !health?.a2a_specialist.simulate_unavailable;
                      await api.toggleA2AAvailability(nextState);
                      await refreshAllData();
                      notify(
                        'info',
                        nextState
                          ? 'A2A Specialist set to simulated offline mode.'
                          : 'A2A Specialist restored to healthy online mode.'
                      );
                    }}
                    className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-indigo-500 cursor-pointer"
                  >
                    {health?.a2a_specialist.simulate_unavailable
                      ? 'Restore A2A Specialist Online'
                      : 'Simulate A2A Offline Outage'}
                  </button>
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                  <div>
                    <strong>Active Faculty Session:</strong> {session.name} ({session.email})
                  </div>
                  <div>
                    <strong>Configured Review PIN:</strong>{' '}
                    <code className="font-mono">teacher2026</code> (Set via{' '}
                    <code className="font-mono">TEACHER_REVIEW_PIN</code> in <code className="font-mono">.env</code>)
                  </div>
                  <div>
                    <strong>RAG Vector Similarity Threshold:</strong>{' '}
                    <code className="font-mono">0.35</code>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
