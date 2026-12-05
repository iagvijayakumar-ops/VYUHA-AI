import React from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cpu,
  FileSearch,
  GraduationCap,
  Layers,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  Users,
  Workflow,
} from 'lucide-react';

interface LandingPageProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenLogin: (preselectedRole?: 'teacher' | 'student') => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  darkMode,
  onToggleDarkMode,
  onOpenLogin,
}) => {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 transition-colors">
      {/* A. Navigation Bar — Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-[#0B0F19]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            VYUHA-AI
          </a>

          {/* Zone 2: 4–5 clean single-line text navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#features"
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#technology"
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors whitespace-nowrap shrink-0"
            >
              Technology
            </a>
            <a
              href="#about"
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors whitespace-nowrap shrink-0"
            >
              About
            </a>
            <button
              type="button"
              onClick={() => onOpenLogin()}
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Login
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenLogin('teacher')}
              className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      {/* B. Hero Section */}
      <section id="top" className="relative pt-14 pb-20 px-6 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto">
          {/* Sub-navigation utility strip for theme switch & tagline */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-10 pb-4 border-b border-slate-200/80 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                Smarter Learning. Intelligent Assessment. Better Outcomes.
              </span>
              <span aria-hidden="true">·</span>
              <span>Multi-Agent Academic Platform</span>
            </div>
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-indigo-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? 'Light Theme' : 'Dark Theme'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <h1
                className="font-display font-bold tracking-tight text-slate-900 dark:text-white mb-6"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)', lineHeight: 1.12 }}
              >
                Transform the Way You Teach and Learn.
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 mb-8 max-w-xl leading-relaxed">
                An intelligent academic platform that combines multi-agent AI, evidence-based
                content generation and personalized learning. Built for faculty who demand zero
                hallucinations and students who want verifiable mastery.
              </p>

              <div className="flex flex-wrap items-center gap-4 mb-10">
                <button
                  type="button"
                  onClick={() => onOpenLogin('teacher')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#features"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-indigo-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Explore Features</span>
                </a>
                <button
                  type="button"
                  onClick={() => onOpenLogin('student')}
                  className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Student Demo Portal →</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <div>
                  <div className="font-display text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                    3 + 1
                  </div>
                  <div>Collaborating AI Agents &amp; A2A Specialist</div>
                </div>
                <div>
                  <div className="font-display text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                    100%
                  </div>
                  <div>Page &amp; Section Citation Verification</div>
                </div>
                <div>
                  <div className="font-display text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                    12-Node
                  </div>
                  <div>LangGraph State Machine Pipeline</div>
                </div>
              </div>
            </div>

            {/* Interactive Product Visualization Card */}
            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-sm p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <div className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                        Live Multi-Agent Pipeline Preview
                      </div>
                      <div className="font-display text-base font-bold text-slate-900 dark:text-white">
                        CS304: Theory of Computation · Unit 2 Assessment
                      </div>
                    </div>
                    <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                      Verified · 5 Questions
                    </span>
                  </div>

                  {/* Pipeline stages preview */}
                  <div className="space-y-3 mb-6">
                    <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          01. ChromaDB RAG &amp; Content Analyst Agent
                        </span>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400">
                          [Source: Unit2_Notes.md, section: Kleene Closure]
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Extracted formal definitions, operator precedence (* &gt; · &gt; +), and
                        Thompson&apos;s Construction bounds from uploaded syllabus and lecture PDFs.
                      </p>
                    </div>

                    <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          02. Separate-Process A2A Course Evidence Specialist
                        </span>
                        <span className="font-mono text-indigo-600 dark:text-indigo-400">
                          JSON-RPC 2.0 · Port 9000
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Cross-checked every factual claim for syllabus alignment and cross-document
                        contradictions before quiz generation.
                      </p>
                    </div>

                    <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          03. Quiz Creator &amp; Accuracy Reviewer Loop
                        </span>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400">
                          Passed · Ready for Teacher Gate
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Generated 5 calibrated MCQs with distractor rationales. All citations
                        verified against retrieved vector chunks.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Human-in-the-loop faculty approval required prior to student release
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenLogin('teacher')}
                    className="px-3.5 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open Teacher Console →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* C. Problem and Solution Section */}
      <section id="about" className="py-20 px-6 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-3xl mb-12">
            <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-2">
              Why Academic Institutions Choose VYUHA-AI
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mb-4">
              Closing the Trust Gap in AI-Assisted Education
            </h2>
            <p className="text-slate-600 dark:text-slate-300 text-base">
              Standard single-prompt chatbots invent citations, drift outside the course syllabus,
              and bypass faculty oversight. VYUHA-AI replaces fragile prompting with an audited,
              evidence-gated multi-agent architecture.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* The Challenges */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-7">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-5">
                Traditional Academic Bottlenecks
              </h3>
              <ul className="space-y-4 text-sm text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-rose-600 dark:text-rose-400 mt-0.5">
                    01
                  </span>
                  <div>
                    <strong className="text-slate-900 dark:text-white">
                      Time-Consuming Question Paper Preparation:
                    </strong>{' '}
                    Faculty spend hours drafting balanced assessments, distractors, and step-by-step
                    answer keys from dense lecture notes.
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-rose-600 dark:text-rose-400 mt-0.5">
                    02
                  </span>
                  <div>
                    <strong className="text-slate-900 dark:text-white">
                      Unverified AI Inaccuracies &amp; Hallucinations:
                    </strong>{' '}
                    Off-the-shelf LLMs blend external unverified claims into course quizzes and
                    fabricate page numbers when evidence is missing.
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-rose-600 dark:text-rose-400 mt-0.5">
                    03
                  </span>
                  <div>
                    <strong className="text-slate-900 dark:text-white">
                      Lack of Faculty Control Over Released Content:
                    </strong>{' '}
                    Automated tools often publish directly to students without a structured teacher
                    review, edit, and approval gate.
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-rose-600 dark:text-rose-400 mt-0.5">
                    04
                  </span>
                  <div>
                    <strong className="text-slate-900 dark:text-white">
                      Fragmented Student Practice Feedback:
                    </strong>{' '}
                    Students receive raw scores without source-linked explanations showing the exact
                    page or section in their course material.
                  </div>
                </li>
              </ul>
            </div>

            {/* The VYUHA-AI Solution */}
            <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-white dark:bg-[#111827] p-7">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-5">
                How VYUHA-AI Solves It
              </h3>
              <ul className="space-y-4 text-sm text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                    01
                  </span>
                  <div>
                    <strong className="text-slate-900 dark:text-white">
                      Strict Source-Grounded RAG:
                    </strong>{' '}
                    Every note and quiz item is synthesized strictly from indexed PDF, DOCX, TXT, or
                    Markdown chunks above a calibrated similarity threshold.
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                    02
                  </span>
                  <div>
                    <strong className="text-slate-900 dark:text-white">
                      Independent Accuracy Reviewer &amp; Self-Correction Loop:
                    </strong>{' '}
                    The Accuracy Reviewer agent audits every question against retrieved chunk IDs
                    and automatically routes unsupported claims back for revision.
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                    03
                  </span>
                  <div>
                    <strong className="text-slate-900 dark:text-white">
                      Authoritative Teacher Approval Gate:
                    </strong>{' '}
                    No quiz or study package reaches the Student Portal or n8n email pipeline until
                    a teacher explicitly approves or edits it.
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                    04
                  </span>
                  <div>
                    <strong className="text-slate-900 dark:text-white">
                      Citation-Backed Student Learning Studio:
                    </strong>{' '}
                    Students practice approved quizzes, inspect exact syllabus citations after
                    submission, and track mastery over time.
                  </div>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* D. Features Section (8 Feature Cards) */}
      <section id="features" className="py-20 px-6 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-3xl mb-12">
            <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-2">
              Platform Capabilities
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mb-4">
              Engineered for Academic Rigor and Classroom Scale
            </h2>
            <p className="text-slate-600 dark:text-slate-300 text-base">
              Eight integrated modules connecting faculty document ingestion to verified student
              assessment outcomes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: FileSearch,
                title: '01. AI-Powered Content Analysis',
                description:
                  'Synthesizes structured topic outlines, learning objectives, key terminology, and step-by-step explanations directly from uploaded syllabus and lecture files.',
              },
              {
                icon: Layers,
                title: '02. Automated Quiz Generation',
                description:
                  'Creates calibrated multiple-choice, true/false, and short-answer assessments with customizable difficulty levels and pedagogical distractor rationales.',
              },
              {
                icon: Users,
                title: '03. Multi-Agent Collaboration',
                description:
                  'Coordinates specialized CrewAI agents—Content Analyst, Quiz Creator, Accuracy Reviewer, and Study Planner—through structured schema handoffs.',
              },
              {
                icon: ShieldCheck,
                title: '04. Evidence-Based Verification',
                description:
                  'Cross-verifies every generated claim against retrieved vector chunks and flags cross-document contradictions without silently picking one version.',
              },
              {
                icon: BookOpen,
                title: '05. PDF & Document Extraction',
                description:
                  'Ingests PDF, DOCX, TXT, and Markdown files while preserving exact page numbers and section headings for traceable academic citations.',
              },
              {
                icon: Lock,
                title: '06. Teacher Approval Workflow',
                description:
                  'Enforces a PIN-authenticated faculty review gate allowing teachers to edit notes, modify questions, approve, or reject packages before release.',
              },
              {
                icon: GraduationCap,
                title: '07. Student Performance Analytics',
                description:
                  'Aggregates real student quiz submissions, completion rates, average scores, and question-level accuracy across subjects.',
              },
              {
                icon: Workflow,
                title: '08. Academic Progress Tracking',
                description:
                  'Equips students with spaced-repetition study schedules, active-recall flashcards, grounded Socratic tutoring, and historical attempt reviews.',
              },
            ].map((feat) => {
              const IconComp = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between hover:border-indigo-500/60 transition-colors"
                >
                  <div>
                    <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
                      <IconComp className="w-5 h-5" />
                    </div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mb-2">
                      {feat.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {feat.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* E. How It Works Section */}
      <section
        id="how-it-works"
        className="py-20 px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1320]"
      >
        <div className="max-w-7xl mx-auto">
          <div className="max-w-3xl mb-12">
            <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-2">
              End-to-End Academic Pipeline
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mb-4">
              How VYUHA-AI Transforms Course Documents into Verified Assessments
            </h2>
            <p className="text-slate-600 dark:text-slate-300 text-base">
              An eight-stage orchestrated workflow from raw document upload to student mastery.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                step: 'Stage 01',
                title: 'Upload Academic Document',
                detail:
                  'Faculty upload course syllabi, lecture notes, or policy documents (PDF, DOCX, TXT, Markdown).',
              },
              {
                step: 'Stage 02',
                title: 'Extract & Index Knowledge',
                detail:
                  'Documents are split into page- and heading-aware chunks and embedded into ChromaDB.',
              },
              {
                step: 'Stage 03',
                title: 'Content Analyst Agent',
                detail:
                  'Synthesizes structured study notes, worked examples, and key terms grounded in retrieved passages.',
              },
              {
                step: 'Stage 04',
                title: 'Quiz Creator Agent',
                detail:
                  'Designs calibrated assessment questions with options, correct answers, and cited explanations.',
              },
              {
                step: 'Stage 05',
                title: 'Accuracy Reviewer Agent',
                detail:
                  'Audits every note and quiz question; routes unsupported items back for automatic revision.',
              },
              {
                step: 'Stage 06',
                title: 'A2A Evidence Verification',
                detail:
                  'Separate-process Course Evidence Specialist (port 9000) verifies topic coverage and detects conflicts.',
              },
              {
                step: 'Stage 07',
                title: 'Teacher Approval Gate',
                detail:
                  'Faculty inspect, edit, and approve the package with PIN authorization and optional n8n email dispatch.',
              },
              {
                step: 'Stage 08',
                title: 'Student Learning & Practice',
                detail:
                  'Students study approved notes, attempt practice quizzes, and review citation-backed explanations.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] p-5"
              >
                <div className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-1.5">
                  {item.step}
                </div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mb-2">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* F. AI Architecture Section */}
      <section id="technology" className="py-20 px-6 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-3xl mb-12">
            <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-2">
              System &amp; AI Architecture
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mb-4">
              Built on Production Multi-Agent &amp; Vector Retrieval Infrastructure
            </h2>
            <p className="text-slate-600 dark:text-slate-300 text-base">
              Every architectural layer in VYUHA-AI has a distinct responsibility, ensuring
              reproducibility, persistence, and transparent audit trails.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                title: 'CrewAI Multi-Agent System',
                subtitle: 'Structured Role Collaboration',
                body: 'Defines distinct agent personas (Content Analyst, Quiz Creator, Accuracy Reviewer, and Study Planner) with strict schema contracts and zero-fabrication guardrails.',
              },
              {
                title: 'LangGraph Workflow Engine',
                subtitle: '12-Node Deterministic State Machine',
                body: 'Manages shared StudyState checkpoints, conditional routing after reviewer audits, bounded self-correction loops (up to 2 retries), and escalation branches.',
              },
              {
                title: 'ChromaDB Vector RAG',
                subtitle: 'Page & Section Citation Indexing',
                body: 'Stores document embeddings with granular page_number and section_title metadata. Enforces a 0.35 similarity threshold to prevent zero-evidence hallucination.',
              },
              {
                title: 'A2A Communication Protocol',
                subtitle: 'Separate-Process Specialist (Port 9000)',
                body: 'Runs an independent Course Evidence Specialist process discovered via /.well-known/agent.json and invoked over JSON-RPC 2.0 to audit cross-document contradictions.',
              },
              {
                title: 'SQLite WAL Persistence',
                subtitle: 'Transactional Checkpoints & Logs',
                body: 'Persists uploaded documents, vector chunks, LangGraph job states, per-agent execution logs, student quiz attempts, and n8n webhook audit trails.',
              },
              {
                title: 'FastAPI & Express API Layer',
                subtitle: 'RESTful Service & n8n Automation',
                body: 'Exposes structured endpoints for document ingestion, workflow execution, PIN-protected teacher decisions, student quiz grading, and n8n email delivery gates.',
              },
            ].map((arch) => (
              <div
                key={arch.title}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                    {arch.subtitle}
                  </span>
                  <Cpu className="w-4 h-4 text-slate-400" />
                </div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-2">
                  {arch.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {arch.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* G. Benefits Section (Separate for Teachers and Students) */}
      <section className="py-20 px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1320]">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* For Teachers */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] p-8 flex flex-col justify-between">
              <div>
                <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-2">
                  For Faculty &amp; Instructors
                </div>
                <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white mb-4">
                  Full Editorial Control Without the Manual Drafting Burden
                </h3>
                <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300 mb-8">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      Generate syllabus-aligned study notes and multi-level quizzes in seconds.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      Automatic detection of conflicting course policy documents before students see
                      them.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      Inline editing of study notes and quiz items with full revision history and
                      AI transparency logs.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      Real-time visibility into student quiz participation and subject-level score
                      distributions.
                    </span>
                  </li>
                </ul>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => onOpenLogin('teacher')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors cursor-pointer"
                >
                  <span>Continue as Teacher</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* For Students */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] p-8 flex flex-col justify-between">
              <div>
                <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-2">
                  For College Students
                </div>
                <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white mb-4">
                  Study From Faculty-Approved Materials With Verifiable Citations
                </h3>
                <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300 mb-8">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                    <span>
                      Access structured topic summaries, worked examples, and key term glossaries
                      verified by your instructor.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                    <span>
                      Take interactive practice quizzes with question navigation and instant
                      grading.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                    <span>
                      Review detailed answer explanations pointing to the exact page or section in
                      your course notes.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                    <span>
                      Use active-recall flashcards, spaced-repetition schedules, and the Grounded
                      Concept Tutor.
                    </span>
                  </li>
                </ul>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => onOpenLogin('student')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-indigo-500 rounded-lg transition-colors cursor-pointer"
                >
                  <span>Continue as Student</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* H. Final CTA Section */}
      <section className="py-20 px-6 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="font-display text-2xl sm:text-4xl font-bold text-slate-900 dark:text-white mb-4">
            Experience Evidence-Verified Academic AI Today
          </h2>
          <p className="text-slate-600 dark:text-slate-300 text-base mb-8 max-w-2xl mx-auto">
            Explore the live Teacher and Student workspaces using pre-configured demo credentials
            and real multi-agent RAG execution.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => onOpenLogin('teacher')}
              className="px-6 py-3 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors cursor-pointer"
            >
              Launch Teacher Demo
            </button>
            <button
              type="button"
              onClick={() => onOpenLogin('student')}
              className="px-6 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-indigo-500 rounded-lg transition-colors cursor-pointer"
            >
              Launch Student Demo
            </button>
          </div>
        </div>
      </section>

      {/* I. Professional Footer */}
      <footer className="py-12 px-6 bg-white dark:bg-[#0B0F19] text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <div className="font-display text-base font-bold text-slate-900 dark:text-white mb-1">
              VYUHA-AI
            </div>
            <p>
              Intelligent Academic Learning and Assessment Platform · Multi-Agent RAG Architecture
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-slate-900 dark:hover:text-white">
              Workflow
            </a>
            <a href="#technology" className="hover:text-slate-900 dark:hover:text-white">
              Architecture
            </a>
            <button
              type="button"
              onClick={() => onOpenLogin('teacher')}
              className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Teacher Portal
            </button>
            <button
              type="button"
              onClick={() => onOpenLogin('student')}
              className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Student Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
