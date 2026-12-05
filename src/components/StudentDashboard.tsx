import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  CheckCircle2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Moon,
  Play,
  RefreshCw,
  Send,
  Sun,
  TrendingUp,
  User,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api.ts';
import type { DemoUserSession, QuizAttemptItem, StudyJob } from '../types/study.ts';

export type StudentTab =
  | 'dashboard'
  | 'subjects'
  | 'materials'
  | 'practice'
  | 'results'
  | 'progress'
  | 'notifications'
  | 'profile';

interface StudentDashboardProps {
  session: DemoUserSession;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onLogout: () => void;
  notify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  session,
  darkMode,
  onToggleDarkMode,
  onLogout,
  notify,
}) => {
  const [activeTab, setActiveTab] = useState<StudentTab>('dashboard');
  const [loading, setLoading] = useState<boolean>(true);

  const [approvedPackages, setApprovedPackages] = useState<StudyJob[]>([]);
  const [attempts, setAttempts] = useState<QuizAttemptItem[]>([]);
  const [selectedPackageId, setSelectedPackageId] = useState<string>('');

  // Practice Quiz active state
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [isSubmittingQuiz, setIsSubmittingQuiz] = useState<boolean>(false);
  const [latestResult, setLatestResult] = useState<QuizAttemptItem | null>(null);

  // Grounded Socratic Tutor inside Study Materials
  const [tutorQuestion, setTutorQuestion] = useState<string>('');
  const [isAskingTutor, setIsAskingTutor] = useState<boolean>(false);
  const [tutorResponse, setTutorResponse] = useState<{
    grounded: boolean;
    answer: string;
    citations: string[];
  } | null>(null);

  const activePackage =
    approvedPackages.find((p) => p.job_id === selectedPackageId) || approvedPackages[0] || null;

  const refreshStudentData = useCallback(async () => {
    try {
      setLoading(true);
      const [pkgsRes, attemptsRes] = await Promise.all([
        api.getStudentApprovedPackages(),
        api.getStudentQuizAttempts(session.email),
      ]);
      setApprovedPackages(pkgsRes.packages);
      setAttempts(attemptsRes.attempts);

      if (pkgsRes.packages.length > 0 && !selectedPackageId) {
        setSelectedPackageId(pkgsRes.packages[0].job_id);
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to load student materials.');
    } finally {
      setLoading(false);
    }
  }, [session.email, selectedPackageId, notify]);

  useEffect(() => {
    refreshStudentData();
  }, [refreshStudentData]);

  const handleStartQuiz = (jobId: string) => {
    setSelectedPackageId(jobId);
    setCurrentQuestionIndex(0);
    setSelectedAnswers({});
    setLatestResult(null);
    setActiveTab('practice');
  };

  const handleSubmitPracticeQuiz = async () => {
    if (!activePackage) return;
    const questions =
      activePackage.approved_package?.quiz_package?.questions ||
      activePackage.quiz_package?.questions ||
      [];
    if (questions.length === 0) return;

    const answeredCount = Object.keys(selectedAnswers).length;
    if (answeredCount < questions.length) {
      notify(
        'error',
        `Please answer all ${questions.length} questions before submitting (${answeredCount}/${questions.length} answered).`
      );
      return;
    }

    setIsSubmittingQuiz(true);
    try {
      const res = await api.submitStudentQuizAttempt({
        job_id: activePackage.job_id,
        student_email: session.email,
        student_name: session.name,
        answers: selectedAnswers,
      });
      setLatestResult(res.attempt);
      await refreshStudentData();
      notify(
        'success',
        `Quiz submitted! You scored ${res.attempt.score}/${res.attempt.total_questions} (${res.attempt.percentage}%).`
      );
      setActiveTab('results');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Quiz submission failed.');
    } finally {
      setIsSubmittingQuiz(false);
    }
  };

  const handleAskTutor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tutorQuestion.trim()) return;
    setIsAskingTutor(true);
    try {
      const res = await api.askConceptTutor(tutorQuestion.trim());
      setTutorResponse(res);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Concept tutor request failed.');
    } finally {
      setIsAskingTutor(false);
    }
  };

  const enrolledSubjects = Array.from(
    new Set([
      ...approvedPackages.map((p) => p.course_name),
      'CS304: Theory of Computation',
    ])
  );

  const averageScore =
    attempts.length > 0
      ? Math.round(attempts.reduce((acc, a) => acc + a.percentage, 0) / attempts.length)
      : 0;

  const navItems: Array<{ id: StudentTab; label: string; icon: React.ElementType; count?: number }> =
    [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'subjects', label: 'My Subjects', icon: BookOpen, count: enrolledSubjects.length },
      {
        id: 'materials',
        label: 'Study Materials',
        icon: FileText,
        count: approvedPackages.length,
      },
      {
        id: 'practice',
        label: 'Practice Quizzes',
        icon: Play,
        count: approvedPackages.length,
      },
      { id: 'results', label: 'My Results', icon: Award, count: attempts.length },
      { id: 'progress', label: 'Learning Progress', icon: TrendingUp },
      {
        id: 'notifications',
        label: 'Notifications',
        icon: Bell,
        count: approvedPackages.length,
      },
      { id: 'profile', label: 'Profile', icon: User },
    ];

  const questions =
    activePackage?.approved_package?.quiz_package?.questions ||
    activePackage?.quiz_package?.questions ||
    [];
  const currentQ = questions[currentQuestionIndex] || null;
  const studyNotes =
    activePackage?.approved_package?.content_analysis || activePackage?.content_analysis || null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 flex">
      {/* Student Sidebar */}
      <aside className="w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-col justify-between">
        <div>
          <div className="p-5 border-b border-slate-200 dark:border-slate-800">
            <div className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              VYUHA-AI
            </div>
            <div className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
              Student Learning Workspace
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

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/90 dark:bg-[#111827]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-900 dark:text-white">Student Portal</span>
            <span aria-hidden="true">/</span>
            <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
              {navItems.find((n) => n.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => refreshStudentData()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-500 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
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
          {/* 1. STUDENT DASHBOARD OVERVIEW */}
          {activeTab === 'dashboard' && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                    Student Learning Overview
                  </h1>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Welcome back, {session.name} · {session.department}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('materials')}
                    className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-500 transition-colors cursor-pointer"
                  >
                    Open Study Notes
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('practice')}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer"
                  >
                    Start Practice Quiz
                  </button>
                </div>
              </div>

              {/* 5 Overview KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  {
                    label: 'Enrolled Subjects',
                    value: enrolledSubjects.length,
                    sub: 'Active semester courses',
                  },
                  {
                    label: 'Available Quizzes',
                    value: approvedPackages.length,
                    sub: 'Faculty-approved releases',
                  },
                  {
                    label: 'Completed Quizzes',
                    value: attempts.length,
                    sub: 'Graded practice attempts',
                  },
                  {
                    label: 'Average Score',
                    value: `${averageScore}%`,
                    sub: 'Across all submissions',
                  },
                  {
                    label: 'Learning Progress',
                    value: approvedPackages.length > 0 ? 'On Track' : 'Pending',
                    sub: 'Verified citation mastery',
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

              {/* Released Approved Study Modules & Quizzes */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-1">
                  Faculty-Approved Study Modules &amp; Quizzes
                </h2>
                <p className="text-xs text-slate-500 mb-4">
                  Only study materials and quizzes explicitly approved by your instructor appear
                  here.
                </p>

                {approvedPackages.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6">
                    No approved study packages have been released yet. Ask your instructor to
                    approve a package in the Teacher Portal.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {approvedPackages.map((pkg) => {
                      const qCount =
                        pkg.approved_package?.quiz_package?.questions.length ||
                        pkg.quiz_package?.questions.length ||
                        0;
                      const nCount =
                        pkg.approved_package?.content_analysis?.notes.length ||
                        pkg.content_analysis?.notes.length ||
                        0;
                      return (
                        <div
                          key={pkg.job_id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-5 flex flex-col justify-between"
                        >
                          <div>
                            <div className="text-xs font-mono text-indigo-600 dark:text-indigo-400 mb-1">
                              {pkg.course_name}
                            </div>
                            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mb-2">
                              {pkg.requested_topic}
                            </h3>
                            <div className="flex items-center gap-2 text-xs text-slate-500 mb-4">
                              <span>{nCount} Cited Study Sections</span>
                              <span>·</span>
                              <span>{qCount} Practice Questions</span>
                              <span>·</span>
                              <span className="text-emerald-600 dark:text-emerald-400">
                                Instructor Verified
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedPackageId(pkg.job_id);
                                setActiveTab('materials');
                              }}
                              className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-500 cursor-pointer"
                            >
                              Read Study Notes
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStartQuiz(pkg.job_id)}
                              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                            >
                              Attempt Quiz →
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {/* 2. SUBJECT EXPLORER */}
          {activeTab === 'subjects' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Subject Explorer
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Browse enrolled academic courses and released faculty-approved modules.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {enrolledSubjects.map((subj) => {
                  const subjPkgs = approvedPackages.filter((p) => p.course_name === subj);
                  return (
                    <div
                      key={subj}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4"
                    >
                      <div>
                        <div className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                          Enrolled Course
                        </div>
                        <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                          {subj}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1">
                          {subjPkgs.length} approved learning module(s) available
                        </p>
                      </div>

                      <div className="space-y-2">
                        {subjPkgs.map((pkg) => (
                          <div
                            key={pkg.job_id}
                            className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between gap-3 text-xs"
                          >
                            <span className="font-semibold text-slate-900 dark:text-white truncate">
                              {pkg.requested_topic}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedPackageId(pkg.job_id);
                                setActiveTab('materials');
                              }}
                              className="text-indigo-600 dark:text-indigo-400 font-semibold shrink-0 hover:underline cursor-pointer"
                            >
                              Open Module →
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. STUDY MATERIALS */}
          {activeTab === 'materials' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                    Approved Study Materials &amp; Citations
                  </h1>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Every section and definition includes traceable page and section citations from
                    your course syllabus and lecture notes.
                  </p>
                </div>

                {approvedPackages.length > 0 && (
                  <select
                    value={activePackage?.job_id || ''}
                    onChange={(e) => setSelectedPackageId(e.target.value)}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    {approvedPackages.map((p) => (
                      <option key={p.job_id} value={p.job_id}>
                        {p.course_name} — {p.requested_topic}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {!studyNotes ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-12 text-center text-sm text-slate-500">
                  No approved study notes available yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left 8 Columns: Structured Notes & Glossary */}
                  <div className="lg:col-span-8 space-y-6">
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
                      <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400 mb-1">
                        Faculty Verified · {studyNotes.course}
                      </div>
                      <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mb-3">
                        {studyNotes.requested_topic}
                      </h2>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
                        {studyNotes.topic_overview}
                      </p>

                      {studyNotes.learning_objectives.length > 0 && (
                        <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                          <div className="text-xs font-bold text-slate-900 dark:text-white mb-2">
                            Learning Objectives
                          </div>
                          <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                            {studyNotes.learning_objectives.map((obj, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                                <span>{obj}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {/* Cited Note Sections */}
                    {studyNotes.notes.map((note, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                            {note.section_heading}
                          </h3>
                          <span className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                            {note.citations.join(', ')}
                          </span>
                        </div>

                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {note.explanation}
                        </p>

                        {note.step_by_step.length > 0 && (
                          <div>
                            <div className="text-xs font-semibold text-slate-900 dark:text-white mb-1.5">
                              Step-by-Step Procedure:
                            </div>
                            <ol className="list-decimal list-inside space-y-1 text-xs text-slate-600 dark:text-slate-400">
                              {note.step_by_step.map((step, sIdx) => (
                                <li key={sIdx}>{step}</li>
                              ))}
                            </ol>
                          </div>
                        )}

                        {note.examples.length > 0 && (
                          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              Worked Course Examples:
                            </div>
                            {note.examples.map((ex, eIdx) => (
                              <div
                                key={eIdx}
                                className="font-mono text-slate-700 dark:text-slate-300"
                              >
                                • {ex}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}

                    {/* Key Terms Glossary */}
                    {studyNotes.key_terms.length > 0 && (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
                        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mb-4">
                          Verified Key Terminology
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {studyNotes.key_terms.map((kt, idx) => (
                            <div
                              key={idx}
                              className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                            >
                              <div className="font-semibold text-sm text-slate-900 dark:text-white">
                                {kt.term}
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                                {kt.definition}
                              </p>
                              <div className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 mt-2">
                                {kt.citation}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right 4 Columns: Grounded Concept Tutor & Quick Quiz CTA */}
                  <div className="lg:col-span-4 space-y-6 sticky top-20">
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
                      <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                        <MessageSquare className="w-4 h-4" />
                        <span className="text-xs font-semibold">Grounded Concept Tutor</span>
                      </div>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        Ask a Course Question
                      </h3>
                      <p className="text-xs text-slate-500">
                        Answers strictly from indexed course passages and cites the exact section.
                      </p>

                      <form onSubmit={handleAskTutor} className="space-y-3">
                        <input
                          type="text"
                          value={tutorQuestion}
                          onChange={(e) => setTutorQuestion(e.target.value)}
                          placeholder="e.g. Explain Thompson's Construction bounds"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                        />
                        <button
                          type="submit"
                          disabled={isAskingTutor}
                          className="w-full py-2 px-3 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{isAskingTutor ? 'Retrieving Citations...' : 'Ask Tutor'}</span>
                        </button>
                      </form>

                      {tutorResponse && (
                        <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs space-y-2">
                          <div className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                            {tutorResponse.grounded
                              ? 'Grounded in Course Material'
                              : 'Zero-Evidence Refusal Guard'}
                          </div>
                          <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                            {tutorResponse.answer}
                          </p>
                        </div>
                      )}
                    </div>

                    {activePackage && (
                      <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/30 p-5">
                        <div className="font-display text-sm font-bold text-slate-900 dark:text-white mb-1">
                          Ready to Test Your Mastery?
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mb-3">
                          Take the {questions.length}-question practice quiz for this module.
                        </p>
                        <button
                          type="button"
                          onClick={() => handleStartQuiz(activePackage.job_id)}
                          className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg cursor-pointer"
                        >
                          Start Practice Quiz →
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4. PRACTICE QUIZZES */}
          {activeTab === 'practice' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                    Interactive Practice Quiz
                  </h1>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Answers and source explanations remain hidden until you submit your attempt.
                  </p>
                </div>

                {approvedPackages.length > 0 && (
                  <select
                    value={activePackage?.job_id || ''}
                    onChange={(e) => handleStartQuiz(e.target.value)}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    {approvedPackages.map((p) => (
                      <option key={p.job_id} value={p.job_id}>
                        {p.course_name} — {p.requested_topic}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {!currentQ ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-12 text-center text-sm text-slate-500">
                  No quiz questions available for this module.
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Question Card */}
                  <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-6">
                    <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 text-xs">
                      <div className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        Question {currentQuestionIndex + 1} of {questions.length} ({currentQ.question_id})
                      </div>
                      <span className="font-mono uppercase text-slate-500">
                        Difficulty: {currentQ.difficulty}
                      </span>
                    </div>

                    <div className="font-display text-lg font-bold text-slate-900 dark:text-white leading-snug">
                      {currentQ.question}
                    </div>

                    <div className="space-y-2.5">
                      {currentQ.options.map((opt, idx) => {
                        const isSelected = selectedAnswers[currentQ.question_id] === opt;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() =>
                              setSelectedAnswers((prev) => ({
                                ...prev,
                                [currentQ.question_id]: opt,
                              }))
                            }
                            className={`w-full text-left p-4 rounded-xl border text-sm transition-colors cursor-pointer flex items-center gap-3 ${
                              isSelected
                                ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/50 text-indigo-950 dark:text-white font-semibold'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <span className="w-6 h-6 rounded-full border border-current flex items-center justify-center text-xs font-mono shrink-0">
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Question Navigation Bar */}
                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <button
                        type="button"
                        disabled={currentQuestionIndex === 0}
                        onClick={() => setCurrentQuestionIndex((i) => Math.max(0, i - 1))}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Previous</span>
                      </button>

                      {currentQuestionIndex < questions.length - 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setCurrentQuestionIndex((i) => Math.min(questions.length - 1, i + 1))
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 cursor-pointer"
                        >
                          <span>Next Question</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isSubmittingQuiz}
                          onClick={handleSubmitPracticeQuiz}
                          className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            {isSubmittingQuiz ? 'Grading Quiz...' : 'Submit Quiz & View Results'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Right 4 Columns: Question Navigator Palette */}
                  <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Question Navigator ({Object.keys(selectedAnswers).length}/{questions.length}{' '}
                      Answered)
                    </h3>

                    <div className="grid grid-cols-5 gap-2">
                      {questions.map((q, idx) => {
                        const isAnswered = Boolean(selectedAnswers[q.question_id]);
                        const isCurrent = idx === currentQuestionIndex;
                        return (
                          <button
                            key={q.question_id}
                            type="button"
                            onClick={() => setCurrentQuestionIndex(idx)}
                            className={`py-2 rounded-lg font-mono text-xs font-semibold border transition-colors cursor-pointer ${
                              isCurrent
                                ? 'border-indigo-600 bg-indigo-600 text-white'
                                : isAnswered
                                ? 'border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {q.question_id}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={isSubmittingQuiz}
                      onClick={handleSubmitPracticeQuiz}
                      className="w-full py-2.5 px-4 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer"
                    >
                      Submit Assessment
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 5. MY RESULTS */}
          {activeTab === 'results' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Quiz Results &amp; Cited Explanations
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Review your score, correct and incorrect responses, and exact course citations.
                </p>
              </div>

              {latestResult && latestResult.detailed_results && (
                <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-white dark:bg-[#111827] p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        Latest Graded Attempt · {latestResult.course_name}
                      </div>
                      <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                        {latestResult.topic}
                      </h2>
                    </div>
                    <div className="text-right">
                      <div className="font-display text-3xl font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                        {latestResult.score} / {latestResult.total_questions} ({latestResult.percentage}%)
                      </div>
                      <div className="text-xs text-slate-500">
                        Submitted {new Date(latestResult.completed_at).toLocaleTimeString()}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {latestResult.detailed_results.map((item) => (
                      <div
                        key={item.question_id}
                        className={`p-4 rounded-xl border space-y-2 ${
                          item.is_correct
                            ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20'
                            : 'border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2 font-mono font-semibold">
                            {item.is_correct ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <XCircle className="w-4 h-4 text-rose-600" />
                            )}
                            <span>
                              {item.question_id} · {item.is_correct ? 'CORRECT' : 'INCORRECT'}
                            </span>
                          </div>
                          <span className="font-mono text-indigo-600 dark:text-indigo-400">
                            {item.citation_list.join(', ')}
                          </span>
                        </div>

                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          {item.question}
                        </div>

                        <div className="text-xs space-y-1">
                          <div>
                            <strong>Your Answer:</strong> {item.selected_answer}
                          </div>
                          {!item.is_correct && (
                            <div className="text-emerald-700 dark:text-emerald-300 font-semibold">
                              Correct Answer: {item.correct_answer}
                            </div>
                          )}
                          <div className="text-slate-600 dark:text-slate-300 pt-1">
                            <strong>Explanation:</strong> {item.explanation}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Previous Quiz Attempts Table */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-4">
                  All Completed Quiz Attempts ({attempts.length})
                </h2>

                {attempts.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    You have not completed any quizzes yet. Open Practice Quizzes to begin.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                          <th className="py-2.5 pr-4 font-semibold">Topic</th>
                          <th className="py-2.5 px-4 font-semibold">Subject</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Score</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Percentage</th>
                          <th className="py-2.5 pl-4 font-semibold text-right">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                        {attempts.map((att) => (
                          <tr key={att.attempt_id}>
                            <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-white">
                              {att.topic}
                            </td>
                            <td className="py-3 px-4 text-slate-500">{att.course_name}</td>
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

          {/* 6. LEARNING PROGRESS */}
          {activeTab === 'progress' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Academic Learning Progress
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Visualizing your quiz performance trends and spaced-repetition mastery schedule.
                </p>
              </div>

              {/* Performance Bar Visualization */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Quiz Score Progression
                </h2>

                {attempts.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Submit a practice quiz to generate your performance progression chart.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {attempts.map((att) => (
                      <div key={att.attempt_id} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-slate-900 dark:text-white">
                            {att.topic}
                          </span>
                          <span className="font-mono font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                            {att.percentage}% ({att.score}/{att.total_questions})
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-indigo-600 rounded-full transition-all"
                            style={{ width: `${att.percentage}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Spaced Repetition Plan from StudyPlannerAgent */}
              {activePackage?.study_plan && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
                  <div>
                    <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      AI Study Planner Agent Schedule
                    </div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Spaced-Repetition Mastery Roadmap (
                      {activePackage.study_plan.total_estimated_minutes} mins total)
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {activePackage.study_plan.spaced_repetition_schedule.map((phase) => (
                      <div
                        key={phase.stage}
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 space-y-2"
                      >
                        <div className="flex justify-between text-xs font-mono text-indigo-600 dark:text-indigo-400">
                          <span>{phase.stage}</span>
                          <span>{phase.day_offset}</span>
                        </div>
                        <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          {phase.focus}
                        </div>
                        <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                          {phase.activities.map((act, i) => (
                            <li key={i}>• {act}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 7. NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Student Notifications
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Announcements for newly released faculty-approved study packages and graded
                  quizzes.
                </p>
              </div>

              <div className="space-y-3">
                {approvedPackages.map((pkg) => (
                  <div
                    key={pkg.job_id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                        New Approved Module Released · {pkg.course_name}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {pkg.requested_topic}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Instructor Note:{' '}
                        {pkg.teacher_comment || 'Verified all citations for student practice.'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleStartQuiz(pkg.job_id)}
                      className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 shrink-0 cursor-pointer"
                    >
                      Attempt Quiz
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 8. PROFILE */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Student Academic Profile
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Your demo student account details and enrollment summary.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 max-w-xl space-y-4">
                <div className="flex items-center gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div className="w-12 h-12 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <GraduationCap className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {session.name}
                    </div>
                    <div className="text-xs text-slate-500">{session.email}</div>
                  </div>
                </div>

                <dl className="space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Role Permission:</dt>
                    <dd className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                      STUDENT (Approved Content Only)
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Program / Department:</dt>
                    <dd className="text-slate-900 dark:text-white">{session.department}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Completed Practice Quizzes:</dt>
                    <dd className="font-mono tabular-nums">{attempts.length}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Cumulative Average Score:</dt>
                    <dd className="font-mono font-bold tabular-nums">{averageScore}%</dd>
                  </div>
                </dl>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
