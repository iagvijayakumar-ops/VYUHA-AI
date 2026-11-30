import React, { useState } from 'react';
import { ServiceHealthResponse, StudyJob } from '../types/study';

interface ArchitectureGraphProps {
  job: StudyJob | null;
  health: ServiceHealthResponse | null;
}

type NodeId =
  | 'rag'
  | 'analyst'
  | 'a2a'
  | 'quiz'
  | 'reviewer'
  | 'planner'
  | 'teacher'
  | 'n8n';

interface GraphNodeMeta {
  id: NodeId;
  index: string;
  label: string;
  sublabel: string;
  x: number;
  y: number;
  w: number;
  h: number;
  status: 'nominal' | 'warning' | 'alert' | 'idle';
  detailTitle: string;
  detailText: string;
}

export function ArchitectureGraph({ job, health }: ArchitectureGraphProps) {
  const [selectedNode, setSelectedNode] = useState<NodeId>('a2a');

  const isMissingEvidence = job?.workflow_status === 'escalated_missing_evidence';
  const isContradiction = job?.workflow_status === 'escalated_contradiction';
  const isA2ADown =
    job?.workflow_status === 'escalated_a2a_unavailable' ||
    health?.a2a_specialist.status !== 'healthy';
  const hasRevisions = (job?.revision_count || 0) > 0;
  const isApproved = job?.teacher_decision === 'approved';
  const isRejected = job?.teacher_decision === 'rejected';
  const emailVerified = job?.email_status.status === 'received_verified';
  const emailSent = job?.email_status.status === 'sent';

  const nodes: GraphNodeMeta[] = [
    {
      id: 'rag',
      index: '01',
      label: 'ChromaDB RAG',
      sublabel: `${health?.rag_vector_store.chunks_count ?? 0} chunks · θ=0.35`,
      x: 20,
      y: 78,
      w: 146,
      h: 72,
      status: isMissingEvidence ? 'warning' : job ? 'nominal' : 'idle',
      detailTitle: 'Vector Retrieval & Metadata Preservation',
      detailText: job
        ? isMissingEvidence
          ? 'Retrieved 0 passages above similarity threshold 0.35. Triggered zero-fabrication refusal and halted generation.'
          : `Retrieved ${job.retrieved_passages.length} source passages preserving exact PDF page numbers and Markdown/DOCX section headings.`
        : 'Indexes uploaded PDF, DOCX, TXT, and Markdown course files with heading and page metadata.',
    },
    {
      id: 'analyst',
      index: '02',
      label: 'Content Analyst',
      sublabel: 'CrewAI Agent 1',
      x: 196,
      y: 78,
      w: 146,
      h: 72,
      status: job?.content_analysis ? 'nominal' : isMissingEvidence ? 'idle' : 'idle',
      detailTitle: 'CrewAI Agent 1 — Course Content Analyst',
      detailText: job?.content_analysis
        ? `Built structured outline (${job.content_analysis.topic_outline.length} sections), ${job.content_analysis.notes.length} cited study notes, ${job.content_analysis.key_terms.length} definitions, and ${job.content_analysis.learning_objectives.length} objectives.`
        : 'Analyzes syllabus and retrieved passages to produce grounded study outlines and explanations without inventing facts.',
    },
    {
      id: 'a2a',
      index: '03',
      label: 'A2A Specialist',
      sublabel: health?.a2a_specialist.specialist_pid
        ? `Port 9000 · PID ${health.a2a_specialist.specialist_pid}`
        : 'Port 9000 · Offline',
      x: 372,
      y: 20,
      w: 162,
      h: 78,
      status: isA2ADown ? 'alert' : isContradiction ? 'alert' : job?.a2a_result ? 'nominal' : 'idle',
      detailTitle: 'Separate-Process A2A Course Evidence Specialist (Port 9000)',
      detailText: job?.a2a_result
        ? `${job.a2a_result.summary} [Main Process PID ${job.a2a_result.main_app_pid} → Specialist PID ${job.a2a_result.specialist_pid ?? 'OFFLINE'} via JSON-RPC 2.0]`
        : `Independent OS process exposing /.well-known/agent.json and POST /a2a/tasks/send (Main PID ${health?.backend.pid ?? '—'} ≠ Specialist PID ${health?.a2a_specialist.specialist_pid ?? '—'}).`,
    },
    {
      id: 'quiz',
      index: '04',
      label: 'Quiz Creator',
      sublabel: hasRevisions ? `CrewAI Agent 2 · Rev #${job?.revision_count}` : 'CrewAI Agent 2',
      x: 372,
      y: 132,
      w: 162,
      h: 72,
      status: job?.quiz_package ? 'nominal' : 'idle',
      detailTitle: 'CrewAI Agent 2 — Assessment and Quiz Designer',
      detailText: job?.quiz_package
        ? `Generated ${job.quiz_package.questions.length} source-cited questions with distractors and grounded explanations.${hasRevisions ? ` Automatically revised flagged question during Revision #${job.revision_count}.` : ''}`
        : 'Consumes Content Analyst outline + retrieved evidence to generate unambiguous questions tied to evidence IDs.',
    },
    {
      id: 'reviewer',
      index: '05',
      label: 'Accuracy Reviewer',
      sublabel: hasRevisions ? 'CrewAI Agent 3 · Caught & Fixed' : 'CrewAI Agent 3',
      x: 564,
      y: 78,
      w: 158,
      h: 72,
      status: isContradiction || isA2ADown
        ? 'alert'
        : hasRevisions
        ? 'warning'
        : job?.reviewer_result?.review_status === 'passed'
        ? 'nominal'
        : 'idle',
      detailTitle: 'CrewAI Agent 3 — Independent Accuracy Reviewer',
      detailText: job?.reviewer_result
        ? `[${job.reviewer_result.review_status.toUpperCase()}] ${job.reviewer_result.review_summary}`
        : 'Audits every factual note and quiz answer against retrieved chunk IDs. Routes unsupported claims back via LangGraph (max 2 loops).',
    },
    {
      id: 'planner',
      index: '06',
      label: 'Study Planner',
      sublabel: 'Optional Agent 4 · SM-2',
      x: 564,
      y: 176,
      w: 158,
      h: 62,
      status: job?.study_plan ? 'nominal' : 'idle',
      detailTitle: 'CrewAI Optional Agent 4 — Spaced-Repetition Study Planner',
      detailText: job?.study_plan
        ? `Generated a ${job.study_plan.total_estimated_minutes}-minute Day 1 / Day 3 / Day 7 spaced-repetition roadmap and ${job.study_plan.flashcards.length} active-recall flashcards.`
        : 'Builds a spaced-repetition schedule and active-recall flashcards once accuracy review passes.',
    },
    {
      id: 'teacher',
      index: '07',
      label: 'Teacher Gate',
      sublabel: job ? `Decision: ${job.teacher_decision}` : 'Human-in-the-Loop',
      x: 752,
      y: 78,
      w: 146,
      h: 72,
      status: isApproved ? 'nominal' : isRejected ? 'alert' : job ? 'warning' : 'idle',
      detailTitle: 'Mandatory Human-in-the-Loop Approval Checkpoint',
      detailText: job
        ? isApproved
          ? `Package approved via PIN authentication. Unlocked for authoritative n8n email delivery.`
          : isRejected
          ? `Package rejected (${job.teacher_comment || 'reason recorded'}). Email dispatch permanently blocked.`
          : `Persisted in SQLite checkpoint awaiting PIN-authenticated Teacher Approval before any email can be sent.`
        : 'Agents can never approve their own output. Requires human approval before final release.',
    },
    {
      id: 'n8n',
      index: '08',
      label: 'n8n & Email',
      sublabel: job ? `Status: ${job.email_status.status}` : 'Webhook + SMTP',
      x: 928,
      y: 78,
      w: 146,
      h: 72,
      status: emailVerified
        ? 'nominal'
        : emailSent
        ? 'warning'
        : job?.email_status.status === 'blocked_unapproved'
        ? 'alert'
        : 'idle',
      detailTitle: 'n8n Automation & Two-Stage Email Verification',
      detailText: job
        ? `Current status: "${job.email_status.status}". ${
            job.email_status.error ||
            job.email_status.verification_method ||
            'Awaiting teacher approval before n8n webhook can release email.'
          }`
        : 'Importable 6-node n8n workflow verifying backend approval and distinguishing "sent" from "received_verified".',
    },
  ];

  const activeNode = nodes.find((n) => n.id === selectedNode) || nodes[0];

  const getNodeColors = (status: GraphNodeMeta['status'], isSelected: boolean) => {
    const stroke =
      status === 'nominal'
        ? '#5B7065'
        : status === 'warning'
        ? '#A67C37'
        : status === 'alert'
        ? '#9E4239'
        : '#C9C2B8';
    const fill = isSelected ? '#F2EFE9' : '#FDFCF9';
    return { stroke, fill };
  };

  return (
    <div className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6 sm:p-8 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-mono text-[#8A8378]">
            Interactive System Map · Click any node to inspect live execution state
          </p>
          <h2 className="text-2xl font-semibold text-[#23211E] mt-0.5">
            LangGraph State Flow & Separate-Process A2A Architecture
          </h2>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono text-[#5C574F]">
          <span><span className="text-[#5B7065]">●</span> Verified</span>
          <span><span className="text-[#A67C37]">◆</span> Pending / Loop</span>
          <span><span className="text-[#9E4239]">▲</span> Escalated / Blocked</span>
        </div>
      </div>

      {/* Responsive Clean SVG Architecture Canvas */}
      <div className="w-full overflow-x-auto pb-2">
        <svg
          viewBox="0 0 1094 256"
          className="w-full min-w-[820px] h-auto select-none"
          role="img"
          aria-label="Interactive Multi-Agent LangGraph and Separate-Process A2A Architecture Diagram"
        >
          <defs>
            <marker
              id="arrow-stone"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 1 2 L 8 5 L 1 8" fill="none" stroke="#8A8378" strokeWidth="1.5" />
            </marker>
            <marker
              id="arrow-clay"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 1 2 L 8 5 L 1 8" fill="none" stroke="#A35D43" strokeWidth="1.5" />
            </marker>
          </defs>

          {/* Dashed Boundary Box for Separate OS Process (Port 9000) */}
          <rect
            x="360"
            y="8"
            width="186"
            height="100"
            rx="10"
            fill="#F7F5F0"
            stroke="#C9C2B8"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          <text x="372" y="102" fill="#8A8378" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
            SEPARATE OS PROCESS (:9000)
          </text>

          {/* Connecting Edges */}
          <path d="M166 114 H192" stroke="#8A8378" strokeWidth="1.25" markerEnd="url(#arrow-stone)" />
          {/* Content Analyst -> A2A Specialist (HTTP JSON-RPC) */}
          <path
            d="M342 98 C355 98, 355 59, 368 59"
            fill="none"
            stroke="#5B7065"
            strokeWidth="1.25"
            strokeDasharray="3 2"
            markerEnd="url(#arrow-stone)"
          />
          {/* Content Analyst -> Quiz Creator */}
          <path
            d="M342 128 C355 128, 355 168, 368 168"
            fill="none"
            stroke="#8A8378"
            strokeWidth="1.25"
            markerEnd="url(#arrow-stone)"
          />
          {/* A2A Specialist -> Accuracy Reviewer */}
          <path
            d="M534 59 C549 59, 549 98, 560 98"
            fill="none"
            stroke="#5B7065"
            strokeWidth="1.25"
            markerEnd="url(#arrow-stone)"
          />
          {/* Quiz Creator -> Accuracy Reviewer */}
          <path
            d="M534 168 C549 168, 549 128, 560 128"
            fill="none"
            stroke="#8A8378"
            strokeWidth="1.25"
            markerEnd="url(#arrow-stone)"
          />
          {/* Bounded Correction Loop: Accuracy Reviewer -> Quiz Creator */}
          <path
            d="M643 150 C643 166, 550 226, 453 226 C420 226, 420 214, 420 208"
            fill="none"
            stroke="#A35D43"
            strokeWidth={hasRevisions ? '1.8' : '1.1'}
            strokeDasharray={hasRevisions ? 'none' : '3 3'}
            markerEnd="url(#arrow-clay)"
          />
          <text x="462" y="242" fill="#A35D43" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
            {hasRevisions
              ? `Revision Loop Active (${job?.revision_count}/2)`
              : 'Max 2 Auto-Revisions'}
          </text>

          {/* Accuracy Reviewer -> Study Planner */}
          <path d="M643 150 V172" stroke="#8A8378" strokeWidth="1.15" markerEnd="url(#arrow-stone)" />

          {/* Accuracy Reviewer -> Teacher Approval Gate */}
          <path d="M722 114 H748" stroke="#8A8378" strokeWidth="1.25" markerEnd="url(#arrow-stone)" />

          {/* Teacher Approval Gate -> n8n Email */}
          <path d="M898 114 H924" stroke="#8A8378" strokeWidth="1.25" markerEnd="url(#arrow-stone)" />

          {/* Interactive Nodes */}
          {nodes.map((node) => {
            const isSelected = selectedNode === node.id;
            const { stroke, fill } = getNodeColors(node.status, isSelected);
            return (
              <g
                key={node.id}
                onClick={() => setSelectedNode(node.id)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setSelectedNode(node.id);
                }}
              >
                <rect
                  x={node.x}
                  y={node.y}
                  width={node.w}
                  height={node.h}
                  rx="10"
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isSelected ? '2' : '1.2'}
                />
                <text
                  x={node.x + 12}
                  y={node.y + 21}
                  fill="#8A8378"
                  fontSize="9.5"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {node.index}
                </text>
                <text
                  x={node.x + 12}
                  y={node.y + 39}
                  fill="#23211E"
                  fontSize="13"
                  fontWeight="600"
                  fontFamily="DM Sans, sans-serif"
                >
                  {node.label}
                </text>
                <text
                  x={node.x + 12}
                  y={node.y + 56}
                  fill={
                    node.status === 'nominal'
                      ? '#5B7065'
                      : node.status === 'alert'
                      ? '#9E4239'
                      : node.status === 'warning'
                      ? '#A67C37'
                      : '#5C574F'
                  }
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {node.sublabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Node Inspection Strip */}
      <div className="pt-4 border-t border-[#E2DDD5] flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-mono text-[#A35D43]">
            Inspecting Node {activeNode.index} · {activeNode.label}
          </p>
          <p className="text-sm font-semibold text-[#23211E]">{activeNode.detailTitle}</p>
          <p className="text-sm text-[#5C574F] leading-relaxed max-w-4xl">
            {activeNode.detailText}
          </p>
        </div>
      </div>
    </div>
  );
}
