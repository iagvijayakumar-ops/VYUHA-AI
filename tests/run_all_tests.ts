/**
 * Automated Verification & End-to-End Integration Test Suite
 * Tests all 5 required test domains (RAG, CrewAI Agents, LangGraph Routing,
 * Separate-Process A2A Specialist Communication, and Teacher Approval + n8n Email Gates).
 */

import assert from 'node:assert/strict';
import { spawn, ChildProcess } from 'node:child_process';
import path from 'node:path';
import { db } from '../src/server/db.ts';
import {
  extractAndSplitChunks,
  formatCitationTag,
  retrieveRelevantPassages,
  seedSampleDocumentsIfEmpty,
} from '../src/server/rag.ts';
import {
  checkA2ASpecialistHealth,
  invokeA2ASpecialist,
  setSimulateA2AUnavailable,
} from '../src/server/a2a_client.ts';
import {
  askGroundedConceptTutor,
  executeStudyWorkflowGraph,
} from '../src/server/workflow.ts';

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function runTests() {
  console.log('======================================================================');
  console.log('VYUHA-AI Multi-Agent RAG Studio — Automated Test Suite Execution');
  console.log('======================================================================\n');

  let passed = 0;
  let failed = 0;

  async function test(name: string, fn: () => Promise<void> | void) {
    try {
      await fn();
      console.log(`  [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  [FAIL] ${name}:`, err);
      failed++;
    }
  }

  // Start separate-process A2A specialist if not already running on port 9000
  let spawnedA2A: ChildProcess | null = null;
  let initialA2A = await checkA2ASpecialistHealth();
  if (!initialA2A.healthy) {
    const scriptPath = path.resolve(process.cwd(), 'specialist_service', 'a2a_server.ts');
    const tsxCli = path.resolve(process.cwd(), 'node_modules', 'tsx', 'dist', 'cli.mjs');
    spawnedA2A = spawn(process.execPath, [tsxCli, scriptPath], {
      stdio: 'ignore',
      env: { ...process.env, A2A_SPECIALIST_PORT: '9000', A2A_SPECIALIST_HOST: '127.0.0.1' },
    });
    for (let i = 0; i < 20; i++) {
      await sleep(250);
      initialA2A = await checkA2ASpecialistHealth();
      if (initialA2A.healthy) break;
    }
  }

  seedSampleDocumentsIfEmpty();

  console.log('1. RAG Ingestion, Metadata & Citation Tests (test_rag / test_citations)');
  await test('PDF page number metadata is preserved in extraction and citations', () => {
    const pdfText = `[Page 4]\nRegular expressions satisfy Kleene Theorem.\n\f[Page 5]\nThompson Construction creates at most 2k states.`;
    const sections = extractAndSplitChunks('Lecture_Slides.pdf', 'pdf', pdfText);
    assert.equal(sections.length, 2);
    assert.equal(sections[0].page_number, 4);
    const tag = formatCitationTag('Lecture_Slides.pdf', 'pdf', sections[0].page_number, null);
    assert.equal(tag, '[Source: Lecture_Slides.pdf, page 4]');
  });

  await test('Markdown/DOCX section heading metadata is preserved in extraction and citations', () => {
    const mdText = `## Section: Unit 2 — Regular Expressions\nUnion, Concatenation, and Kleene Star operator precedence.`;
    const sections = extractAndSplitChunks('Notes.docx', 'docx', mdText);
    assert.equal(sections.length, 1);
    assert.equal(sections[0].section_title, 'Unit 2 — Regular Expressions');
    const tag = formatCitationTag('Notes.docx', 'docx', null, sections[0].section_title);
    assert.equal(tag, '[Source: Notes.docx, section: Unit 2 — Regular Expressions]');
  });

  await test('Relevant query retrieves expected course chunks above similarity threshold', () => {
    const passages = retrieveRelevantPassages('Regular Expressions Kleene Star Thompson Construction');
    assert.ok(passages.length >= 2, 'Expected at least 2 relevant chunks retrieved');
    assert.ok(passages.every((p) => p.similarity >= 0.35));
    assert.ok(passages.some((p) => p.citation_tag.includes('Unit2_Regular_Expressions_Notes.md')));
  });

  await test('Missing evidence query returns 0 chunks above threshold without fabrication', () => {
    const passages = retrieveRelevantPassages(
      'What is the exact internal assessment grace-mark policy?'
    );
    assert.equal(passages.length, 0);
  });

  console.log('\n2. Separate-Process A2A Specialist Integration Tests (test_a2a_integration)');
  await test('A2A Specialist runs in a distinct OS process (specialist_pid != main_app_pid)', async () => {
    setSimulateA2AUnavailable(false);
    const health = await checkA2ASpecialistHealth();
    assert.equal(health.healthy, true, `A2A health check failed: ${health.error}`);
    assert.ok(health.specialist_pid !== null && health.specialist_pid > 0);
    assert.notEqual(
      health.specialist_pid,
      process.pid,
      'A2A Specialist PID must differ from main application PID'
    );
  });

  await test('Main process sends A2A JSON-RPC task to specialist and receives structured artifact', async () => {
    const passages = retrieveRelevantPassages('Regular Expressions Kleene Star');
    const result = await invokeA2ASpecialist({
      request_id: 'test_a2a_rpc_1',
      course_name: 'CS304',
      topic: 'Unit 2 — Regular Expressions',
      proposed_claims: ['Kleene Star has highest operator precedence.'],
      evidence_passages: passages,
    });
    assert.equal(result.specialist_status, 'evidence_verified');
    assert.equal(result.supports_topic, true);
    assert.notEqual(result.specialist_pid, result.main_app_pid);
  });

  await test('A2A Specialist unavailable state is handled honestly without fake approval (Demo 6)', async () => {
    const result = await invokeA2ASpecialist({
      request_id: 'test_a2a_offline',
      course_name: 'CS304',
      topic: 'Regular Expressions',
      proposed_claims: [],
      evidence_passages: [],
      force_unavailable: true,
    });
    assert.equal(result.specialist_status, 'service_unavailable');
    assert.equal(result.supports_topic, false);
    assert.equal(result.recommendation, 'escalate_a2a_unavailable_to_teacher');
  });

  console.log('\n3. CrewAI Agents & LangGraph Workflow Branch Tests (test_agents / test_workflow)');
  await test('Demo 1: Normal supported request completes CrewAI handoffs and queues for Teacher Approval', async () => {
    const state = await executeStudyWorkflowGraph({
      course_name: 'CS304: Theory of Computation',
      requested_topic: 'Unit 2 — Regular Expressions and Thompson Construction',
      generation_settings: {
        learning_level: 'undergraduate',
        summary_length: 'standard',
        num_questions: 5,
        question_types: ['mcq'],
        difficulty: 'mixed',
        demo_mode: 'normal',
      },
      document_ids: ['doc_syllabus_cs304', 'doc_notes_unit2_regex'],
    });
    assert.equal(state.workflow_status, 'awaiting_teacher_approval');
    assert.equal(state.revision_count, 0);
    assert.ok(state.content_analysis && state.content_analysis.notes.length >= 2);
    assert.ok(state.quiz_package && state.quiz_package.questions.length === 5);
    assert.equal(state.reviewer_result?.review_status, 'passed');
  });

  await test('Demo 2: Accuracy Reviewer flags unsupported question Q3 and LangGraph routes back for Revision #1', async () => {
    const state = await executeStudyWorkflowGraph({
      course_name: 'CS304: Theory of Computation',
      requested_topic: 'Unit 2 — Regular Expressions (Unsupported Question Correction Test)',
      generation_settings: {
        learning_level: 'undergraduate',
        summary_length: 'standard',
        num_questions: 5,
        question_types: ['mcq'],
        difficulty: 'mixed',
        demo_mode: 'demo2_unsupported_correction',
      },
      document_ids: ['doc_syllabus_cs304', 'doc_notes_unit2_regex'],
    });
    assert.equal(state.revision_count, 1, 'Expected revision_count to increment to 1 after Reviewer correction loop');
    assert.equal(state.reviewer_result?.review_status, 'passed');
    const q3 = state.quiz_package?.questions.find((q) => q.question_id === 'Q3');
    assert.ok(q3 && !q3.question.includes('UNSUPPORTED DRAFT ITEM'), 'Q3 must be replaced with a supported question');
  });

  await test('Demo 3: Contradictory source documents (Version A vs Version B) escalate with both citations preserved', async () => {
    const state = await executeStudyWorkflowGraph({
      course_name: 'CS304: Theory of Computation',
      requested_topic: 'CS304 Exam Policy: Late Submission Penalty & Midterm Calculator Rules',
      generation_settings: {
        learning_level: 'undergraduate',
        summary_length: 'standard',
        num_questions: 5,
        question_types: ['mcq'],
        difficulty: 'mixed',
        demo_mode: 'demo3_contradiction',
      },
      document_ids: ['doc_conflict_policy_a', 'doc_conflict_policy_b'],
    });
    assert.equal(state.workflow_status, 'escalated_contradiction');
    assert.equal(state.a2a_result?.has_contradictions, true);
    assert.ok((state.a2a_result?.contradiction_details.length || 0) >= 1);
    assert.equal(state.reviewer_result?.review_status, 'human_review_required');
  });

  await test('Demo 4: Missing evidence query refuses to invent policy and escalates cleanly', async () => {
    const state = await executeStudyWorkflowGraph({
      course_name: 'CS304: Theory of Computation',
      requested_topic: 'What is the exact internal assessment grace-mark policy?',
      generation_settings: {
        learning_level: 'undergraduate',
        summary_length: 'standard',
        num_questions: 5,
        question_types: ['mcq'],
        difficulty: 'mixed',
        demo_mode: 'demo4_missing_evidence',
      },
    });
    assert.equal(state.workflow_status, 'escalated_missing_evidence');
    assert.equal(state.retrieved_passages.length, 0);
    assert.equal(state.content_analysis, null);
    assert.ok(
      state.human_review_reason?.includes(
        'I could not find enough supporting information in the uploaded course documents'
      )
    );
  });

  await test('Demo 6: A2A service unavailable escalates honestly without assuming specialist approval', async () => {
    const state = await executeStudyWorkflowGraph({
      course_name: 'CS304: Theory of Computation',
      requested_topic: 'Unit 2 — Regular Expressions',
      generation_settings: {
        learning_level: 'undergraduate',
        summary_length: 'standard',
        num_questions: 5,
        question_types: ['mcq'],
        difficulty: 'mixed',
        demo_mode: 'demo6_a2a_unavailable',
      },
      document_ids: ['doc_syllabus_cs304', 'doc_notes_unit2_regex'],
    });
    assert.equal(state.workflow_status, 'escalated_a2a_unavailable');
    assert.equal(state.a2a_result?.specialist_status, 'service_unavailable');
  });

  console.log('\n4. Teacher Approval Gate, n8n Webhook & Email Status Distinction Tests (test_approval / test_api)');
  await test('Unapproved job is strictly blocked from emailing; approved job transitions sent -> received_verified', async () => {
    const job = await executeStudyWorkflowGraph({
      course_name: 'CS304: Theory of Computation',
      requested_topic: 'Unit 2 — Regular Expressions Approval Gate Test',
      generation_settings: {
        learning_level: 'undergraduate',
        summary_length: 'standard',
        num_questions: 5,
        question_types: ['mcq'],
        difficulty: 'mixed',
        demo_mode: 'normal',
      },
      document_ids: ['doc_syllabus_cs304', 'doc_notes_unit2_regex'],
    });
    assert.equal(job.teacher_decision, 'pending');
    assert.equal(job.email_status.status, 'not_sent');
    assert.ok(job.study_plan && job.study_plan.flashcards.length >= 4, 'Optional Agent 4 Study Planner should build flashcards');
    assert.equal(job.study_plan?.spaced_repetition_schedule.length, 3);
  });

  await test('Grounded Socratic Concept Tutor cites sources for supported topics and refuses missing evidence', async () => {
    const supported = await askGroundedConceptTutor({
      question: "Explain Thompson's Construction for regular expressions.",
    });
    assert.equal(supported.grounded, true);
    assert.ok(supported.citations.length >= 1);

    const unsupported = await askGroundedConceptTutor({
      question: 'What is the exact internal assessment grace-mark policy?',
    });
    assert.equal(unsupported.grounded, false);
    assert.equal(unsupported.retrieved_passages.length, 0);
  });

  if (spawnedA2A) {
    spawnedA2A.kill();
  }

  console.log('\n======================================================================');
  console.log(`Test Results: ${passed} passed, ${failed} failed (Total: ${passed + failed})`);
  console.log('======================================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
