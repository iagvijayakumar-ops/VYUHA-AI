import React from 'react';
import { StudyJob } from '../types/study';
import { ComparisonScaleSvg } from './JapandiIcons';

interface ComparisonPanelProps {
  job: StudyJob;
}

export function ComparisonPanel({ job }: ComparisonPanelProps) {
  const hasRevisionDiff = Boolean(job.draft_revision_snapshot && job.quiz_package);
  const hasContradictions = Boolean(
    job.a2a_result?.has_contradictions && job.a2a_result.contradiction_details.length > 0
  );

  if (!hasRevisionDiff && !hasContradictions) return null;

  const replacementQ =
    hasRevisionDiff && job.draft_revision_snapshot
      ? job.quiz_package?.questions.find(
          (q) => q.question_id === job.draft_revision_snapshot!.flagged_question.question_id
        )
      : null;

  return (
    <div className="space-y-6">
      {/* Crisp Side-by-Side Diff View for Demo 2 (Accuracy Reviewer Correction Loop) */}
      {hasRevisionDiff && job.draft_revision_snapshot && replacementQ && (
        <section className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-4">
            <ComparisonScaleSvg className="w-8 h-8 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-mono text-[#A35D43]">
                LangGraph Revision Diff · Demo 2 Automated Correction Verified
              </p>
              <h3 className="text-xl font-semibold text-[#23211E] mt-0.5">
                Before vs After: Accuracy Reviewer Caught Unsupported Item (
                {job.draft_revision_snapshot.flagged_question.question_id})
              </h3>
              <p className="text-sm text-[#5C574F] mt-1">
                {job.draft_revision_snapshot.reviewer_reason}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Left: Revision #0 Rejected Draft */}
            <div className="p-5 rounded-xl bg-[#FAF2F0] border border-[#E6CFCB] space-y-2.5">
              <div className="flex items-center justify-between text-xs font-mono text-[#9E4239]">
                <span>− Revision #0 (Flagged Unsupported)</span>
                <span>{job.draft_revision_snapshot.flagged_question.question_id}</span>
              </div>
              <p className="text-sm font-medium text-[#23211E] line-through decoration-[#9E4239]/50">
                {job.draft_revision_snapshot.flagged_question.question}
              </p>
              <p className="text-xs text-[#5C574F]">
                {job.draft_revision_snapshot.flagged_question.explanation}
              </p>
              <p className="text-xs font-mono text-[#9E4239]">
                Invalid Citation: {job.draft_revision_snapshot.flagged_question.citation_list.join(', ')}
              </p>
            </div>

            {/* Right: Revision #1 Verified Replacement */}
            <div className="p-5 rounded-xl bg-[#F2F6F4] border border-[#CFDCD5] space-y-2.5">
              <div className="flex items-center justify-between text-xs font-mono text-[#5B7065]">
                <span>+ Revision #{job.revision_count} (Verified Replacement)</span>
                <span>{replacementQ.question_id}</span>
              </div>
              <p className="text-sm font-medium text-[#23211E]">{replacementQ.question}</p>
              <p className="text-xs text-[#5C574F]">{replacementQ.explanation}</p>
              <p className="text-xs font-mono text-[#5B7065]">
                Verified Citation: {replacementQ.citation_list.join(', ')}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Crisp Side-by-Side Contradiction Comparison View for Demo 3 */}
      {hasContradictions && job.a2a_result && (
        <section className="bg-[#FDFCF9] border border-[#E6CFCB] rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-4">
            <ComparisonScaleSvg className="w-8 h-8 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-mono text-[#9E4239]">
                Cross-Document Conflict Detected · Escalated to Human Review
              </p>
              <h3 className="text-xl font-semibold text-[#23211E] mt-0.5">
                Contradictory Source Passages Preserved Side-by-Side
              </h3>
              <p className="text-sm text-[#5C574F] mt-1">
                Both the separate-process A2A Specialist and the Accuracy Reviewer refused to
                silently choose one document over the other. An instructor must adjudicate which
                policy governs.
              </p>
            </div>
          </div>

          {job.a2a_result.contradiction_details.map((conflict, idx) => (
            <div key={idx} className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="p-5 rounded-xl bg-[#FAF2F0] border border-[#E6CFCB] space-y-2">
                <p className="text-xs font-mono text-[#9E4239]">{conflict.source_a}</p>
                <p className="text-sm font-semibold text-[#23211E]">Source Version A</p>
                <p className="text-sm text-[#5C574F] leading-relaxed">{conflict.claim_a}</p>
              </div>
              <div className="p-5 rounded-xl bg-[#F7F5F0] border border-[#E2DDD5] space-y-2">
                <p className="text-xs font-mono text-[#5B7065]">{conflict.source_b}</p>
                <p className="text-sm font-semibold text-[#23211E]">Source Version B</p>
                <p className="text-sm text-[#5C574F] leading-relaxed">{conflict.claim_b}</p>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
