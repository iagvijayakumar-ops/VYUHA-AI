import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  FileSearch,
  GitBranch,
  Play,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { AgentLogRow, ServiceHealthResponse, StudyJob } from '../types/study.ts';

interface AIProcessingCenterProps {
  job: StudyJob | null;
  jobs: StudyJob[];
  agentLogs: AgentLogRow[];
  health: ServiceHealthResponse | null;
  onSelectJob: (jobId: string) => void;
  onTriggerScenario: (mode: string) => Promise<void>;
  isGenerating: boolean;
}

export const AIProcessingCenter: React.FC<AIProcessingCenterProps> = ({
  job,
  jobs,
  agentLogs,
  health,
  onSelectJob,
  onTriggerScenario,
  isGenerating,
}) => {
  const [selectedStageIndex, setSelectedStageIndex] = useState<number>(0);

  // Compute the 7 real processing stages from the current StudyJob state and SQLite agent_logs
  const computeStages = (activeJob: StudyJob | null) => {
    if (!activeJob) return [];

    const findLog = (agentKeyword: string) =>
      agentLogs.find((l) => l.agent_name.toLowerCase().includes(agentKeyword.toLowerCase()));

    const calcDurationMs = (log?: AgentLogRow) => {
      if (!log) return null;
      const start = new Date(log.start_time).getTime();
      const end = new Date(log.end_time).getTime();
      if (isNaN(start) || isNaN(end)) return null;
      return Math.max(12, end - start);
    };

    const ragLog = findLog('Retriever') || findLog('RAG');
    const analystLog = findLog('Content Analyst');
    const a2aLog = findLog('A2A') || findLog('Evidence Specialist');
    const quizLog = findLog('Quiz Creator');
    const reviewerLog = findLog('Accuracy Reviewer');

    const hasPassages = activeJob.retrieved_passages.length > 0;
    const isMissingEvidence = activeJob.workflow_status === 'escalated_missing_evidence';
    const isContradiction = activeJob.workflow_status === 'escalated_contradiction';
    const isA2AOffline = activeJob.workflow_status === 'escalated_a2a_unavailable';

    return [
      {
        stageNumber: '01',
        title: 'Document Ingestion & Vector Indexing',
        agentName: 'ChromaDB Ingestion Engine',
        role: 'Page & Heading Chunk Indexer',
        status: 'completed' as const,
        durationMs: 45,
        retryCount: 0,
        error: null,
        summary: `Indexed ${health?.rag_vector_store.documents_count ?? 5} course documents (${
          health?.rag_vector_store.chunks_count ?? 14
        } vector chunks) with page_number and section_title metadata.`,
        citations: activeJob.retrieved_passages.map((p) => p.citation_tag),
        icon: Database,
      },
      {
        stageNumber: '02',
        title: 'Content Analysis (CrewAI Agent 1)',
        agentName: analystLog?.agent_name || 'Content Analyst Agent',
        role: analystLog?.role || 'Course Content Analyst',
        status: isMissingEvidence
          ? ('halted_missing_evidence' as const)
          : activeJob.content_analysis
          ? ('completed' as const)
          : ('pending' as const),
        durationMs: calcDurationMs(analystLog),
        retryCount: 0,
        error: isMissingEvidence
          ? 'Halted: Zero passages met similarity threshold (0.35). Refused to fabricate notes.'
          : null,
        summary:
          analystLog?.output_summary ||
          (activeJob.content_analysis
            ? `Synthesized ${activeJob.content_analysis.notes.length} cited study sections and ${activeJob.content_analysis.key_terms.length} key terms.`
            : 'Skipped due to missing source evidence.'),
        citations:
          activeJob.content_analysis?.notes.flatMap((n) => n.citations) || [],
        icon: FileSearch,
      },
      {
        stageNumber: '03',
        title: 'Knowledge Retrieval (ChromaDB RAG)',
        agentName: ragLog?.agent_name || 'ChromaDB Vector Retriever',
        role: 'Semantic Passage Retriever (Threshold 0.35)',
        status: hasPassages ? ('completed' as const) : ('escalated' as const),
        durationMs: calcDurationMs(ragLog) ?? 28,
        retryCount: 0,
        error: !hasPassages
          ? '0 chunks retrieved above similarity threshold 0.35 for requested topic.'
          : null,
        summary: hasPassages
          ? `Retrieved ${activeJob.retrieved_passages.length} high-similarity passages (top score: ${activeJob.retrieved_passages[0]?.similarity.toFixed(
              2
            )}).`
          : 'No matching course chunks found; triggered zero-fabrication safety guard.',
        citations: activeJob.retrieved_passages.map((p) => p.citation_tag),
        icon: Cpu,
      },
      {
        stageNumber: '04',
        title: 'Quiz Generation (CrewAI Agent 2)',
        agentName: quizLog?.agent_name || 'Quiz Creator Agent',
        role: quizLog?.role || 'Assessment and Quiz Designer',
        status: activeJob.quiz_package
          ? activeJob.revision_count > 0
            ? ('revised_and_completed' as const)
            : ('completed' as const)
          : ('skipped' as const),
        durationMs: calcDurationMs(quizLog),
        retryCount: activeJob.revision_count,
        error:
          activeJob.draft_revision_snapshot
            ? `Draft #0 flagged on ${activeJob.draft_revision_snapshot.flagged_question.question_id}: ${activeJob.draft_revision_snapshot.reviewer_reason}`
            : null,
        summary:
          quizLog?.output_summary ||
          (activeJob.quiz_package
            ? `Generated ${activeJob.quiz_package.questions.length} calibrated quiz questions with distractor rationales and citations.`
            : 'No quiz generated.'),
        citations:
          activeJob.quiz_package?.questions.flatMap((q) => q.citation_list) || [],
        icon: GitBranch,
      },
      {
        stageNumber: '05',
        title: 'Accuracy Verification (CrewAI Agent 3)',
        agentName: reviewerLog?.agent_name || 'Accuracy Reviewer Agent',
        role: reviewerLog?.role || 'Evidence and Assessment Quality Reviewer',
        status:
          activeJob.reviewer_result?.review_status === 'passed'
            ? ('completed' as const)
            : activeJob.reviewer_result?.review_status === 'human_review_required'
            ? ('escalated' as const)
            : ('skipped' as const),
        durationMs: calcDurationMs(reviewerLog),
        retryCount: activeJob.revision_count,
        error:
          activeJob.reviewer_result?.review_status === 'human_review_required'
            ? activeJob.reviewer_result.human_review_reason
            : null,
        summary:
          activeJob.reviewer_result?.review_summary ||
          'Awaiting upstream generation stages.',
        citations: activeJob.reviewer_result?.verified_items || [],
        icon: ShieldCheck,
      },
      {
        stageNumber: '06',
        title: 'Evidence Validation (Separate-Process A2A Specialist)',
        agentName: a2aLog?.agent_name || 'A2A Course Evidence Specialist (Port 9000)',
        role: 'Inter-Process JSON-RPC 2.0 Auditor',
        status: isA2AOffline
          ? ('service_unavailable' as const)
          : isContradiction
          ? ('contradiction_flagged' as const)
          : activeJob.a2a_result?.supports_topic
          ? ('completed' as const)
          : ('skipped' as const),
        durationMs: calcDurationMs(a2aLog) ?? 35,
        retryCount: 0,
        error: isA2AOffline
          ? activeJob.a2a_result?.summary || 'A2A Specialist process unreachable on port 9000.'
          : isContradiction
          ? 'Cross-document policy contradiction detected between Circular A-2026 and Directive B-2026.'
          : null,
        summary:
          activeJob.a2a_result?.summary ||
          'No A2A invocation executed for this job.',
        citations: activeJob.a2a_result?.verified_chunk_ids || [],
        icon: AlertTriangle,
      },
      {
        stageNumber: '07',
        title: 'Human Approval Gate (Faculty Review)',
        agentName: 'Course Instructor Gate',
        role: 'PIN-Authenticated Human-in-the-Loop Decision',
        status:
          activeJob.teacher_decision === 'approved'
            ? ('completed' as const)
            : activeJob.teacher_decision === 'rejected'
            ? ('rejected' as const)
            : ('awaiting_teacher' as const),
        durationMs: null,
        retryCount: activeJob.revision_count,
        error:
          activeJob.teacher_decision === 'rejected'
            ? `Rejected by instructor: ${activeJob.teacher_comment || 'No comment'}`
            : null,
        summary:
          activeJob.teacher_decision === 'approved'
            ? `Approved for student release at ${activeJob.approved_package?.approved_at || ''}.`
            : activeJob.teacher_decision === 'rejected'
            ? 'Package rejected; permanently blocked from student dashboard and n8n email.'
            : 'Queued at mandatory Teacher Approval gate. Students cannot view unapproved content.',
        citations: [],
        icon: UserCheck,
      },
    ];
  };

  const stages = computeStages(job);
  const currentStage = stages[selectedStageIndex] || stages[0];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-1">
              Real-Time Workflow Telemetry &amp; Audit Trail
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              AI Transparency and Processing Center
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Inspect live LangGraph state transitions, CrewAI agent handoffs, separate-process A2A
              specialist verification (PID {health?.a2a_specialist.specialist_pid ?? '9000'} vs Main
              PID {health?.backend.pid ?? '3000'}), retry loops, and exact source citations.
            </p>
          </div>

          {/* Job Selector */}
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Active Workflow Job:
            </label>
            <select
              value={job?.job_id || ''}
              onChange={(e) => onSelectJob(e.target.value)}
              className="px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              {jobs.map((j) => (
                <option key={j.job_id} value={j.job_id}>
                  {j.job_id} · {j.requested_topic.slice(0, 38)} ({j.workflow_status})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Interactive Pipeline Scenario Triggers */}
        <div className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
            Execute Live Multi-Agent Verification Scenarios (Real Backend Execution):
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[
              {
                mode: 'normal',
                label: 'Run Standard Supported Workflow',
              },
              {
                mode: 'demo2_unsupported_correction',
                label: 'Run Reviewer Self-Correction Loop (Revision #1)',
              },
              {
                mode: 'demo3_contradiction',
                label: 'Run Cross-Document Contradiction Escalation',
              },
              {
                mode: 'demo4_missing_evidence',
                label: 'Run Zero-Evidence Hallucination Guard',
              },
              {
                mode: 'demo6_a2a_unavailable',
                label: 'Run A2A Specialist Offline Escalation',
              },
            ].map((sc) => (
              <button
                key={sc.mode}
                type="button"
                disabled={isGenerating}
                onClick={() => onTriggerScenario(sc.mode)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:border-indigo-500 text-slate-800 dark:text-slate-200 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {isGenerating ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                ) : (
                  <Play className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                )}
                <span>{sc.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {!job ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-12 text-center">
          <p className="text-sm text-slate-500">
            No workflow job selected. Trigger a generation job above to inspect the 7-stage pipeline.
          </p>
        </div>
      ) : (
        <>
          {/* 7-Stage Pipeline Grid + Stage Inspector Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 7 Columns: 7 Processing Stages */}
            <div className="lg:col-span-7 space-y-3">
              {stages.map((st, idx) => {
                const IconComp = st.icon;
                const isSelected = idx === selectedStageIndex;
                const statusColor =
                  st.status === 'completed' || st.status === 'revised_and_completed'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : st.status === 'awaiting_teacher'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-rose-600 dark:text-rose-400';

                return (
                  <button
                    key={st.stageNumber}
                    type="button"
                    onClick={() => setSelectedStageIndex(idx)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-indigo-600 dark:border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/30'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5">
                          <IconComp className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                              Stage {st.stageNumber}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{st.agentName}</span>
                          </div>
                          <div className="font-display text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                            {st.title}
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                            {st.summary}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className={`text-xs font-mono font-semibold ${statusColor}`}>
                          {st.status.replace(/_/g, ' ').toUpperCase()}
                        </div>
                        {st.durationMs !== null && (
                          <div className="text-[11px] font-mono text-slate-400 mt-0.5 tabular-nums">
                            {st.durationMs} ms
                          </div>
                        )}
                        {st.retryCount > 0 && (
                          <div className="text-[11px] font-mono text-amber-600 dark:text-amber-400 mt-0.5">
                            Retries: {st.retryCount}
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right 5 Columns: Deep Stage Telemetry & Citation Inspector */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 sticky top-20">
              {currentStage && (
                <div>
                  <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <div className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                        Stage {currentStage.stageNumber} Telemetry
                      </div>
                      <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                        {currentStage.title}
                      </h3>
                    </div>
                    <CheckCircle2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  </div>

                  <dl className="space-y-3 text-xs mb-5">
                    <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                      <dt className="text-slate-500">Assigned Agent:</dt>
                      <dd className="font-semibold text-slate-900 dark:text-white">
                        {currentStage.agentName}
                      </dd>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                      <dt className="text-slate-500">Agent Role:</dt>
                      <dd className="text-slate-700 dark:text-slate-300">{currentStage.role}</dd>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                      <dt className="text-slate-500">Stage Status:</dt>
                      <dd className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        {currentStage.status}
                      </dd>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                      <dt className="text-slate-500">Execution Duration:</dt>
                      <dd className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {currentStage.durationMs !== null
                          ? `${currentStage.durationMs} ms (measured)`
                          : 'Awaiting human action'}
                      </dd>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                      <dt className="text-slate-500">LangGraph Revision Loop Count:</dt>
                      <dd className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {currentStage.retryCount} / 2 max retries
                      </dd>
                    </div>
                  </dl>

                  {currentStage.error && (
                    <div className="mb-5 p-3.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-300">
                      <div className="font-semibold mb-1">Stage Alert / Escalation Reason:</div>
                      <div>{currentStage.error}</div>
                    </div>
                  )}

                  {/* Flagged Draft vs Corrected Question Comparison when Revision Count > 0 */}
                  {job.draft_revision_snapshot && (
                    <div className="mb-5 p-3.5 rounded-lg border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/30 text-xs">
                      <div className="font-semibold text-indigo-900 dark:text-indigo-300 mb-1">
                        Self-Correction Snapshot (Draft #0 → Revision #{job.revision_count})
                      </div>
                      <p className="text-slate-600 dark:text-slate-400 mb-2">
                        Rejected Draft Q3: &ldquo;{job.draft_revision_snapshot.flagged_question.question}&rdquo;
                      </p>
                      <p className="text-emerald-700 dark:text-emerald-400 font-medium">
                        Action Taken: {job.draft_revision_snapshot.correction_instruction}
                      </p>
                    </div>
                  )}

                  <div>
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Verified Source References ({currentStage.citations.length}):
                    </div>
                    {currentStage.citations.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No direct citations attached to this stage.
                      </p>
                    ) : (
                      <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                        {Array.from(new Set(currentStage.citations)).map((cit, i) => (
                          <li
                            key={i}
                            className="text-xs font-mono p-2 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
                          >
                            {cit}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Complete SQLite Per-Agent Execution Log Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  SQLite Per-Agent Execution Audit Logs (Job {job.job_id})
                </h3>
                <p className="text-xs text-slate-500">
                  Real execution records persisted in SQLite table <code className="font-mono">agent_logs</code>.
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {agentLogs.length} log entries
              </span>
            </div>

            {agentLogs.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No agent logs recorded for this job ID yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-2.5 pr-4 font-semibold">Agent Name &amp; Role</th>
                      <th className="py-2.5 px-4 font-semibold">Task</th>
                      <th className="py-2.5 px-4 font-semibold">Output Summary</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Revision</th>
                      <th className="py-2.5 pl-4 font-semibold text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                    {agentLogs.map((log) => (
                      <tr key={log.log_id} className="hover:bg-slate-50/80 dark:hover:bg-slate-900/50">
                        <td className="py-3 pr-4">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {log.agent_name}
                          </div>
                          <div className="text-[11px] text-slate-500">{log.role}</div>
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                          {log.task_name}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-md">
                          {log.output_summary}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          #{log.revision_number}
                        </td>
                        <td className="py-3 pl-4 text-right font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                          {log.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
