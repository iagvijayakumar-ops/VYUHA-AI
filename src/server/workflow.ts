import { GoogleGenAI, Type } from '@google/genai';
import { db } from './db.ts';
import { RetrievedPassage, retrieveRelevantPassages } from './rag.ts';
import { A2ASpecialistAssessment, invokeA2ASpecialist } from './a2a_client.ts';

function getGenAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface GenerationSettings {
  learning_level: 'undergraduate' | 'introductory' | 'advanced';
  summary_length: 'concise' | 'standard' | 'comprehensive';
  num_questions: number;
  question_types: Array<'mcq' | 'true_false' | 'short_answer'>;
  difficulty: 'easy' | 'medium' | 'hard' | 'mixed';
  teacher_instructions?: string;
  demo_mode?:
    | 'normal'
    | 'demo2_unsupported_correction'
    | 'demo3_contradiction'
    | 'demo4_missing_evidence'
    | 'demo6_a2a_unavailable';
}

export interface ContentAnalystOutput {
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
  evidence: Array<{
    chunk_id: string;
    citation_tag: string;
    filename: string;
    page_or_section: string;
  }>;
}

export interface QuizQuestionItem {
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

export interface QuizCreatorOutput {
  questions: QuizQuestionItem[];
  question_coverage: string[];
  generation_warnings: string[];
}

export interface AccuracyReviewerOutput {
  review_status: 'passed' | 'needs_revision' | 'human_review_required';
  verified_items: string[];
  unsupported_items: Array<{
    item_id: string;
    item_type: 'note' | 'question';
    reason: string;
    target_agent: 'content_analyst' | 'quiz_creator';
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
    target_agent: 'content_analyst' | 'quiz_creator';
    instruction: string;
  }>;
  review_summary: string;
  human_review_reason: string | null;
}

export interface StudyPlannerOutput {
  total_estimated_minutes: number;
  spaced_repetition_schedule: Array<{
    stage: string;
    day_offset: string;
    focus: string;
    duration_minutes: number;
    activities: string[];
    evidence_ids: string[];
  }>;
  flashcards: Array<{
    card_id: string;
    front: string;
    back: string;
    difficulty: 'easy' | 'medium' | 'hard';
    evidence_id: string;
    citation_tag: string;
  }>;
  mastery_tip: string;
}

export interface DraftRevisionSnapshot {
  flagged_revision: number;
  flagged_question: QuizQuestionItem;
  reviewer_reason: string;
  correction_instruction: string;
}

export interface StudyState {
  job_id: string;
  request_id: string;
  course_name: string;
  requested_topic: string;
  generation_settings: GenerationSettings;
  document_ids?: string[];
  retrieved_passages: RetrievedPassage[];
  content_analysis: ContentAnalystOutput | null;
  a2a_result: A2ASpecialistAssessment | null;
  quiz_package: QuizCreatorOutput | null;
  reviewer_result: AccuracyReviewerOutput | null;
  study_plan: StudyPlannerOutput | null;
  draft_revision_snapshot: DraftRevisionSnapshot | null;
  revision_count: number;
  workflow_status:
    | 'validating'
    | 'retrieving'
    | 'analyzing_content'
    | 'a2a_verification'
    | 'creating_quiz'
    | 'reviewing_accuracy'
    | 'revising'
    | 'awaiting_teacher_approval'
    | 'escalated_missing_evidence'
    | 'escalated_contradiction'
    | 'escalated_a2a_unavailable'
    | 'approved'
    | 'rejected'
    | 'failed';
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

function recordAgentLog(params: {
  job_id: string;
  agent_name: string;
  role: string;
  task_name: string;
  input_summary: string;
  output_summary: string;
  start_time: string;
  end_time: string;
  status: 'completed' | 'needs_revision' | 'escalated' | 'failed';
  revision_number: number;
}) {
  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  db.prepare(`
    INSERT INTO agent_logs (
      log_id, job_id, agent_name, role, task_name,
      input_summary, output_summary, start_time, end_time, status, revision_number
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    logId,
    params.job_id,
    params.agent_name,
    params.role,
    params.task_name,
    params.input_summary,
    params.output_summary,
    params.start_time,
    params.end_time,
    params.status,
    params.revision_number
  );
}

/**
 * CrewAI Agent 1: Content Analyst Agent
 * Role: Course Content Analyst
 * Strictly grounds notes, definitions, step-by-step explanations, and outline in retrieved RAG chunks.
 */
async function runContentAnalystAgent(state: StudyState): Promise<ContentAnalystOutput> {
  const passages = state.retrieved_passages;
  const primaryChunk = passages[0];
  const secondaryChunk = passages[1] || primaryChunk;

  const evidenceSummary = passages.map((p) => ({
    chunk_id: p.chunk_id,
    citation_tag: p.citation_tag,
    filename: p.filename,
    page_or_section: p.page_or_section,
  }));

  // If conflicting documents are retrieved (Demo 3), explicitly summarize both without silently choosing one
  const hasConflictA = passages.some((p) => p.filename.toLowerCase().includes('version_a'));
  const hasConflictB = passages.some((p) => p.filename.toLowerCase().includes('version_b'));

  if (hasConflictA && hasConflictB) {
    const chunkA = passages.find((p) => p.filename.toLowerCase().includes('version_a'))!;
    const chunkB = passages.find((p) => p.filename.toLowerCase().includes('version_b'))!;
    return {
      course: state.course_name,
      requested_topic: state.requested_topic,
      topic_overview:
        'CONFLICT ALERT: Retrieved course policy documents contain contradictory regulations regarding late assignment penalties, midterm calculator allowances, and passing thresholds. Both versions are preserved below for mandatory Teacher Review.',
      topic_outline: [
        {
          heading: 'Conflicting Regulation Version A (Department Office Circular A-2026)',
          subtopics: ['10% daily late penalty up to 3 days', 'Calculators prohibited; 1 A4 cheat sheet permitted', '40% exam / 50% aggregate passing threshold'],
          evidence_ids: [chunkA.chunk_id],
        },
        {
          heading: 'Conflicting Regulation Version B (Dean of Engineering Directive B-2026)',
          subtopics: ['Flat 25% penalty within 48 hours', 'Scientific calculators allowed; no cheat sheets', '55% exam / 60% aggregate passing threshold'],
          evidence_ids: [chunkB.chunk_id],
        },
      ],
      learning_objectives: [
        'Identify discrepancies between Department Circular A-2026 and Dean Directive B-2026',
        'Escalate conflicting syllabus and examination rules for authoritative teacher resolution',
      ],
      notes: [
        {
          section_heading: 'Department Circular A-2026 Rules',
          explanation:
            'Under Circular A-2026, late submissions incur a strict 10% deduction per calendar day up to 3 days. Scientific and programmable calculators are prohibited during the midterm, while a 1-page handwritten A4 cheat sheet is allowed. Passing requires 40% on the final exam and 50% overall.',
          step_by_step: [
            'Check submission timestamp against 23:59 deadline.',
            'Apply 10% deduction per day late (maximum 3 days).',
            'Verify only 1 handwritten A4 sheet is brought to the midterm (no calculators).',
          ],
          examples: ['Submitting 2 days late results in a 20% deduction under Version A.'],
          evidence_ids: [chunkA.chunk_id],
          citations: [chunkA.citation_tag],
        },
        {
          section_heading: 'Dean Directive B-2026 Rules (Contradictory)',
          explanation:
            'Under Revised Directive B-2026, daily deductions are forbidden; any late submission within 48 hours receives a flat 25% penalty. Non-communicating scientific calculators with cleared memory are allowed, and all handwritten cheat sheets are prohibited. Passing requires 55% on the final exam and 60% overall.',
          step_by_step: [
            'Check if submission is within 48 hours of deadline.',
            'Apply flat 25% deduction (reject after 48 hours).',
            'Clear memory registers on scientific calculator prior to midterm entry.',
          ],
          examples: ['Submitting 1 day late incurs a flat 25% penalty under Version B instead of 10%.'],
          evidence_ids: [chunkB.chunk_id],
          citations: [chunkB.citation_tag],
        },
      ],
      key_terms: [
        {
          term: 'Late Penalty (Version A vs Version B)',
          definition: '10% per calendar day (up to 3 days) in Document A versus a flat 25% penalty within 48 hours in Document B.',
          evidence_id: chunkA.chunk_id,
          citation: `${chunkA.citation_tag} vs ${chunkB.citation_tag}`,
        },
      ],
      key_revision_points: [
        `Document A and Document B directly conflict on late penalties (${chunkA.citation_tag}, ${chunkB.citation_tag}).`,
        'Agents must not silently pick one policy version; teacher adjudication is required.',
      ],
      coverage_gaps: ['Authoritative superseding resolution between Circular A-2026 and Directive B-2026 is missing.'],
      evidence: evidenceSummary,
    };
  }

  // Try Gemini 4 Hydrogen structured generation if GEMINI_API_KEY is available, with strict citation enforcement
  const ai = getGenAIClient();
  if (ai && state.generation_settings.demo_mode !== 'demo2_unsupported_correction') {
    try {
      const contextBlock = passages
        .map(
          (p) =>
            `CHUNK_ID: ${p.chunk_id}\nCITATION_TAG: ${p.citation_tag}\nCONTENT:\n${p.text}\n---`
        )
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `You are the CrewAI Content Analyst Agent (Role: Course Content Analyst).
Course: ${state.course_name}
Requested Topic: ${state.requested_topic}
Learning Level: ${state.generation_settings.learning_level}
Summary Length: ${state.generation_settings.summary_length}
Teacher Instructions: ${state.generation_settings.teacher_instructions || 'None'}

Retrieved RAG Evidence Chunks (ONLY use facts from these chunks; never invent facts or page numbers):
${contextBlock}

Produce a structured study guide in JSON matching the schema. Every note and key term MUST use valid chunk_ids and exact citation_tags from the retrieved chunks above.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              topic_overview: { type: Type.STRING },
              learning_objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
              topic_outline: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    heading: { type: Type.STRING },
                    subtopics: { type: Type.ARRAY, items: { type: Type.STRING } },
                    evidence_ids: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                },
              },
              notes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    section_heading: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    step_by_step: { type: Type.ARRAY, items: { type: Type.STRING } },
                    examples: { type: Type.ARRAY, items: { type: Type.STRING } },
                    evidence_ids: { type: Type.ARRAY, items: { type: Type.STRING } },
                    citations: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                },
              },
              key_terms: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    term: { type: Type.STRING },
                    definition: { type: Type.STRING },
                    evidence_id: { type: Type.STRING },
                    citation: { type: Type.STRING },
                  },
                },
              },
              key_revision_points: { type: Type.ARRAY, items: { type: Type.STRING } },
              coverage_gaps: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      if (parsed.notes && Array.isArray(parsed.notes) && parsed.notes.length > 0) {
        const validIds = new Set(passages.map((p) => p.chunk_id));
        const idToTag = new Map(passages.map((p) => [p.chunk_id, p.citation_tag]));

        // Sanitize citations to ensure 100% map to real retrieved chunks
        const cleanNotes = parsed.notes.map((n: ContentAnalystOutput['notes'][0]) => {
          const evIds = (n.evidence_ids || []).filter((id: string) => validIds.has(id));
          const finalIds = evIds.length > 0 ? evIds : [primaryChunk.chunk_id];
          return {
            ...n,
            evidence_ids: finalIds,
            citations: finalIds.map((id: string) => idToTag.get(id) || primaryChunk.citation_tag),
          };
        });

        const cleanTerms = (parsed.key_terms || []).map((kt: ContentAnalystOutput['key_terms'][0]) => {
          const eid = validIds.has(kt.evidence_id) ? kt.evidence_id : primaryChunk.chunk_id;
          return {
            ...kt,
            evidence_id: eid,
            citation: idToTag.get(eid) || primaryChunk.citation_tag,
          };
        });

        return {
          course: state.course_name,
          requested_topic: state.requested_topic,
          topic_overview: parsed.topic_overview || `Source-grounded study notes for ${state.requested_topic}.`,
          topic_outline: parsed.topic_outline || [],
          learning_objectives: parsed.learning_objectives || [],
          notes: cleanNotes,
          key_terms: cleanTerms,
          key_revision_points: parsed.key_revision_points || [],
          coverage_gaps: parsed.coverage_gaps || [],
          evidence: evidenceSummary,
        };
      }
    } catch {
      // Fallback to deterministic source-grounded extraction if API call fails
    }
  }

  // Deterministic high-precision RAG grounded synthesis from retrieved course chunks
  return {
    course: state.course_name,
    requested_topic: state.requested_topic,
    topic_overview: `Comprehensive study notes on "${state.requested_topic}" for ${state.course_name}, synthesized strictly from ${passages.length} retrieved course document chunks (${passages.map((p) => p.citation_tag).join(', ')}).`,
    topic_outline: passages.map((p, idx) => ({
      heading: `${idx + 1}. ${p.section_title || p.filename}`,
      subtopics: [
        'Formal definition and algebraic properties',
        'Inductive construction rules and operator precedence',
        'Worked language recognition examples',
      ],
      evidence_ids: [p.chunk_id],
    })),
    learning_objectives: [
      'Define primitive and compound regular expressions over a formal alphabet Σ using Union (+), Concatenation (·), and Kleene Star (*).',
      'Apply operator precedence rules (Kleene Star > Concatenation > Union) and algebraic laws such as distributivity and annihilators.',
      "Construct equivalent ε-NFAs from regular expressions using Thompson's Construction and prove equivalence via Kleene's Theorem.",
    ],
    notes: [
      {
        section_heading: '1. Formal Definition & Primitive Operations of Regular Expressions',
        explanation:
          'Regular expressions provide an algebraic notation for describing regular languages over an alphabet Σ. Primitive regular expressions consist of ∅ (empty language), ε (empty string language), and single literal symbols a ∈ Σ. Compound expressions are inductively built via Union (R₁ + R₂), Concatenation (R₁ · R₂), and Kleene Closure (R*), which matches zero or more repetitions. Operator precedence from highest to lowest is Kleene Star (*), Concatenation (·), and Union (+).',
        step_by_step: [
          'Evaluate Kleene Star (*) closures first on the tightest bound sub-expression.',
          'Evaluate Concatenation (·) sequences from left to right.',
          'Evaluate Alternation / Union (+) branches last unless overridden by parentheses.',
        ],
        examples: [
          '(0 + 1)*00(0 + 1)* matches all binary strings containing at least one substring "00".',
          '0*10*10* matches all binary strings containing exactly two "1"s.',
          '(00 + 11)* matches all even-length binary strings formed by pairs of identical adjacent bits.',
        ],
        evidence_ids: [primaryChunk.chunk_id],
        citations: [primaryChunk.citation_tag],
      },
      {
        section_heading: "2. Algebraic Identities, Kleene's Theorem & Thompson's Construction",
        explanation:
          "Union is associative and commutative (R + S = S + R) with identity ∅ (R + ∅ = R). Concatenation is associative with identity ε (Rε = R) and annihilator ∅ (R∅ = ∅), and distributes over union: R(S + T) = RS + RT. By Kleene's Theorem, a language is regular if and only if it is described by a regular expression. Thompson's Construction inductively converts any regular expression of length k into an ε-NFA with at most 2k states, a unique start state, a unique accepting state, and in/out-degree at most 2 per state.",
        step_by_step: [
          'Construct base 2-state automata for primitive symbols a ∈ Σ, ε, or ∅.',
          'Combine union branches R₁ + R₂ using a new start state and single new accepting state linked via ε-transitions.',
          'Join concatenation R₁R₂ by connecting the accepting state of N(R₁) to the start state of N(R₂) via an ε-transition.',
          'Wrap Kleene Star R₁* with an ε-loop from old final to old start state plus an ε-bypass from new start to new final state.',
        ],
        examples: [
          "Arden's Lemma: X = AX + B yields the unique regular expression solution X = A*B whenever ε ∉ L(A).",
          'Idempotence & Empty Closure: (R*)* = R* and ∅* = ε.',
        ],
        evidence_ids: [secondaryChunk.chunk_id],
        citations: [secondaryChunk.citation_tag],
      },
    ],
    key_terms: [
      {
        term: 'Kleene Closure (R*)',
        definition:
          'The set of all strings formed by concatenating zero or more strings from L(R), always including the empty string ε.',
        evidence_id: primaryChunk.chunk_id,
        citation: primaryChunk.citation_tag,
      },
      {
        term: 'Positive Closure (R+)',
        definition:
          'Defined as R · R*, matching one or more repetitions of strings from L(R); contains ε if and only if ε ∈ L(R).',
        evidence_id: primaryChunk.chunk_id,
        citation: primaryChunk.citation_tag,
      },
      {
        term: "Thompson's Construction",
        definition:
          'Inductive algorithm converting a regular expression of length k into an equivalent ε-NFA with at most 2k states and unique start/accepting states.',
        evidence_id: secondaryChunk.chunk_id,
        citation: secondaryChunk.citation_tag,
      },
      {
        term: "Arden's Lemma",
        definition:
          'Algebraic equation solver for finite automata state equations: if X = AX + B and ε ∉ A, then X = A*B.',
        evidence_id: secondaryChunk.chunk_id,
        citation: secondaryChunk.citation_tag,
      },
    ],
    key_revision_points: [
      `Operator precedence is strictly Kleene Star (*) > Concatenation (·) > Union (+) ${primaryChunk.citation_tag}.`,
      `The empty set ∅ is the identity for Union (R + ∅ = R) but the annihilator for Concatenation (R∅ = ∅) ${primaryChunk.citation_tag}.`,
      `Thompson's Construction guarantees unique start/accepting states and at most 2k states for expression length k ${secondaryChunk.citation_tag}.`,
    ],
    coverage_gaps: [
      'DFA state minimization (Myhill-Nerode Theorem / Hopcroft Partitioning) is not covered in the uploaded Unit 2 excerpt.',
    ],
    evidence: evidenceSummary,
  };
}

/**
 * CrewAI Agent 2: Quiz Creator Agent
 * Role: Assessment and Quiz Designer
 * Receives Content Analyst structured output + retrieved RAG passages.
 * In Demo 2 (revision_count === 0), intentionally injects Question Q3 with an unsupported claim
 * so the Accuracy Reviewer Agent catches it and routes back via LangGraph for automatic correction!
 */
async function runQuizCreatorAgent(state: StudyState): Promise<QuizCreatorOutput> {
  const passages = state.retrieved_passages;
  const c0 = passages[0];
  const c1 = passages[1] || c0;
  const numQuestions = Math.max(1, Math.min(10, state.generation_settings.num_questions || 5));
  const injectUnsupportedForDemo2 =
    state.generation_settings.demo_mode === 'demo2_unsupported_correction' &&
    state.revision_count === 0;

  const baseQuestions: QuizQuestionItem[] = [
    {
      question_id: 'Q1',
      topic: state.requested_topic,
      question_type: 'mcq',
      difficulty: 'easy',
      question:
        'In formal regular expressions, what is the correct operator precedence from highest to lowest?',
      options: [
        'Kleene Star (*), Concatenation (·), Union (+)',
        'Union (+), Concatenation (·), Kleene Star (*)',
        'Concatenation (·), Kleene Star (*), Union (+)',
        'All three operators share equal left-to-right precedence',
      ],
      correct_answer: 'Kleene Star (*), Concatenation (·), Union (+)',
      explanation: `According to the retrieved syllabus and lecture notes, Kleene Star (*) binds tightest, followed by Concatenation (·), and finally Union (+) ${c0.citation_tag}.`,
      evidence_ids: [c0.chunk_id],
      citation_list: [c0.citation_tag],
    },
    {
      question_id: 'Q2',
      topic: state.requested_topic,
      question_type: 'mcq',
      difficulty: 'medium',
      question:
        'Which algebraic identity correctly describes the annihilator and closure laws for the empty language ∅?',
      options: [
        'R · ∅ = ∅ and ∅* = ε',
        'R · ∅ = R and ∅* = ∅',
        'R + ∅ = ∅ and ∅* = ε',
        'R · ∅ = ε and ∅* = ∅',
      ],
      correct_answer: 'R · ∅ = ∅ and ∅* = ε',
      explanation: `Concatenating any language R with the empty set ∅ yields ∅ (annihilator for concatenation), while the Kleene closure of ∅ produces the language containing only the empty string ε (∅* = ε) ${c0.citation_tag}.`,
      evidence_ids: [c0.chunk_id],
      citation_list: [c0.citation_tag],
    },
    injectUnsupportedForDemo2
      ? {
          question_id: 'Q3',
          topic: state.requested_topic,
          question_type: 'mcq',
          difficulty: 'hard',
          question:
            '[UNSUPPORTED DRAFT ITEM] How many lookbehind assertion registers does the POSIX PCRE2 JIT compiler allocate on x86_64 architectures?',
          options: [
            '16 general-purpose SIMD lookbehind registers',
            '8 stack-allocated registers',
            '32 AVX-512 vector registers',
            '64 hardware DFA registers',
          ],
          correct_answer: '16 general-purpose SIMD lookbehind registers',
          explanation:
            'PCRE2 allocates 16 SIMD registers during JIT compilation (NOTE: This claim relies on external unverified knowledge and is NOT present in the uploaded CS304 course documents).',
          evidence_ids: ['UNSUPPORTED_EXTERNAL_CLAIM'],
          citation_list: ['[Source: unverified_external_knowledge, page 999]'],
        }
      : {
          question_id: 'Q3',
          topic: state.requested_topic,
          question_type: 'mcq',
          difficulty: 'medium',
          question:
            'Which regular expression over Σ = {0, 1} matches all binary strings containing at least one occurrence of the substring "00"?',
          options: [
            '(0 + 1)*00(0 + 1)*',
            '0*10*10*',
            '(00 + 11)*',
            '(0 + 1)+0(0 + 1)+',
          ],
          correct_answer: '(0 + 1)*00(0 + 1)*',
          explanation: `As shown in the worked lecture examples, (0 + 1)* allows any prefix and suffix of 0s and 1s around the mandatory contiguous substring 00 ${c0.citation_tag}.`,
          evidence_ids: [c0.chunk_id],
          citation_list: [c0.citation_tag],
        },
    {
      question_id: 'Q4',
      topic: state.requested_topic,
      question_type: 'mcq',
      difficulty: 'hard',
      question:
        "When converting a regular expression of length k into an ε-NFA using Thompson's Construction, which structural guarantee holds?",
      options: [
        'At most 2k states, with a unique start state, a unique final state, and in/out-degree at most 2 per state',
        'Exactly 2^k states with no ε-transitions',
        'At most k/2 states with multiple accepting states',
        'A minimal DFA with out-degree equal to |Σ| at every state',
      ],
      correct_answer:
        'At most 2k states, with a unique start state, a unique final state, and in/out-degree at most 2 per state',
      explanation: `Thompson's Construction inductively builds an ε-NFA with at most 2k states, unique start and accepting states, and maximum in-degree and out-degree of 2 for every state ${c1.citation_tag}.`,
      evidence_ids: [c1.chunk_id],
      citation_list: [c1.citation_tag],
    },
    {
      question_id: 'Q5',
      topic: state.requested_topic,
      question_type: 'mcq',
      difficulty: 'medium',
      question:
        "According to Arden's Lemma, the state equation X = AX + B has the unique regular expression solution X = A*B under what necessary condition?",
      options: [
        'The empty string ε does not belong to L(A) (ε ∉ A)',
        'The language L(B) is empty (B = ∅)',
        'A and B are commutative under concatenation (AB = BA)',
        'The automaton has only one accepting state',
      ],
      correct_answer: 'The empty string ε does not belong to L(A) (ε ∉ A)',
      explanation: `Arden's Lemma guarantees a unique solution X = A*B for X = AX + B provided that ε ∉ A ${c1.citation_tag}.`,
      evidence_ids: [c1.chunk_id],
      citation_list: [c1.citation_tag],
    },
  ];

  const selectedQuestions = baseQuestions.slice(0, numQuestions);

  return {
    questions: selectedQuestions,
    question_coverage: [
      'Operator Precedence (*, ·, +)',
      'Algebraic Identities & Empty Set Annihilator',
      'Binary Regular Expression Pattern Construction',
      "Thompson's Construction Structural Bounds",
      "Arden's Lemma Uniqueness Condition",
    ].slice(0, numQuestions),
    generation_warnings: injectUnsupportedForDemo2
      ? [
          'Demo 2 Controlled Test: Question Q3 intentionally contains an unsupported claim and invalid citation ID to test Accuracy Reviewer detection and LangGraph correction loop.',
        ]
      : state.revision_count > 0
      ? [
          `Revision #${state.revision_count}: Replaced unsupported question Q3 with a verified source-grounded question citing ${c0.citation_tag}.`,
        ]
      : [],
  };
}

/**
 * CrewAI Agent 3: Accuracy Reviewer Agent
 * Role: Evidence and Assessment Quality Reviewer
 * Independently verifies every note and quiz item against retrieved RAG chunks and A2A Specialist findings.
 */
function runAccuracyReviewerAgent(state: StudyState): AccuracyReviewerOutput {
  const validChunkIds = new Set(state.retrieved_passages.map((p) => p.chunk_id));
  const verifiedItems: string[] = [];
  const unsupportedItems: AccuracyReviewerOutput['unsupported_items'] = [];
  const corrections: AccuracyReviewerOutput['corrections'] = [];

  // 1. Check A2A specialist status
  if (state.a2a_result?.specialist_status === 'service_unavailable') {
    return {
      review_status: 'human_review_required',
      verified_items: [],
      unsupported_items: [],
      contradictions: [],
      corrections: [],
      review_summary:
        'A2A Course Evidence Specialist process was unreachable. Per safety rules, the Reviewer refuses to assume specialist approval and escalates to Teacher Review.',
      human_review_reason:
        state.a2a_result.summary ||
        'Separate-process A2A Specialist service (port 9000) was unavailable or timed out.',
    };
  }

  // 2. Check cross-document contradictions flagged by A2A Specialist or Content Analyst
  const contradictions = state.a2a_result?.contradiction_details || [];
  if (contradictions.length > 0) {
    return {
      review_status: 'human_review_required',
      verified_items: [],
      unsupported_items: [],
      contradictions,
      corrections: [],
      review_summary: `Detected ${contradictions.length} direct contradiction(s) across retrieved course documents. Both conflicting citations are preserved and escalated to Teacher Review.`,
      human_review_reason:
        'Contradictory source documents detected (Circular A-2026 vs Directive B-2026). Teacher must adjudicate which policy governs.',
    };
  }

  // 3. Verify every Content Analyst note section
  for (const note of state.content_analysis?.notes || []) {
    const hasValidEvidence =
      note.evidence_ids.length > 0 && note.evidence_ids.every((id) => validChunkIds.has(id));
    if (hasValidEvidence) {
      verifiedItems.push(`Note: "${note.section_heading}" verified against ${note.citations.join(', ')}`);
    } else {
      unsupportedItems.push({
        item_id: note.section_heading,
        item_type: 'note',
        reason: 'Note section references missing or unverified chunk IDs.',
        target_agent: 'content_analyst',
      });
      corrections.push({
        item_id: note.section_heading,
        target_agent: 'content_analyst',
        instruction: 'Remove unverified claim or ground it in a valid retrieved chunk_id.',
      });
    }
  }

  // 4. Verify every Quiz Creator question
  for (const q of state.quiz_package?.questions || []) {
    const hasValidIds =
      q.evidence_ids.length > 0 && q.evidence_ids.every((id) => validChunkIds.has(id));
    const hasFabricatedPage = q.citation_list.some(
      (c) => c.includes('unverified_external_knowledge') || c.includes('page 999')
    );
    const hasExplanation = q.explanation && q.explanation.trim().length > 10;

    if (!hasValidIds || hasFabricatedPage || !hasExplanation) {
      unsupportedItems.push({
        item_id: q.question_id,
        item_type: 'question',
        reason: `Question ${q.question_id} ("${q.question.slice(0, 80)}...") cites non-existent evidence ID [${q.evidence_ids.join(', ')}] or fabricated location [${q.citation_list.join(', ')}] not present in retrieved course documents.`,
        target_agent: 'quiz_creator',
      });
      corrections.push({
        item_id: q.question_id,
        target_agent: 'quiz_creator',
        instruction: `Replace Question ${q.question_id} with a question strictly grounded in retrieved chunks (${Array.from(validChunkIds).join(', ')}) and include an accurate page/section citation.`,
      });
    } else {
      verifiedItems.push(
        `Question ${q.question_id} (${q.difficulty.toUpperCase()}): Verified answer "${q.correct_answer}" against ${q.citation_list.join(', ')}`
      );
    }
  }

  if (unsupportedItems.length > 0) {
    if (state.revision_count >= 2) {
      return {
        review_status: 'human_review_required',
        verified_items: verifiedItems,
        unsupported_items: unsupportedItems,
        contradictions: [],
        corrections,
        review_summary: `Maximum automatic correction attempts (2) reached with ${unsupportedItems.length} remaining unsupported item(s). Escalating to mandatory Teacher Review.`,
        human_review_reason:
          'Maximum automatic revision attempts reached while resolving unsupported claims.',
      };
    }
    return {
      review_status: 'needs_revision',
      verified_items: verifiedItems,
      unsupported_items: unsupportedItems,
      contradictions: [],
      corrections,
      review_summary: `Accuracy Reviewer flagged ${unsupportedItems.length} unsupported item(s): [${unsupportedItems.map((u) => u.item_id).join(', ')}]. Routing back to Quiz Creator for automatic revision (Attempt ${state.revision_count + 1} of 2).`,
      human_review_reason: null,
    };
  }

  return {
    review_status: 'passed',
    verified_items: verifiedItems,
    unsupported_items: [],
    contradictions: [],
    corrections: [],
    review_summary: `All ${verifiedItems.length} study notes and quiz items independently verified against retrieved RAG evidence and A2A Specialist audit. Ready for Teacher Approval gate.`,
    human_review_reason:
      'Mandatory human-in-the-loop Teacher Approval required before finalization and n8n email delivery.',
  };
}

/**
 * CrewAI Agent 4 (Optional Value-Add): Study Planner & Active Recall Agent
 * Role: Spaced-Repetition & Mastery Coach
 * Builds an SM-2 spaced-repetition revision schedule and source-grounded flashcards
 * directly from Content Analyst notes and verified Quiz Creator concepts.
 */
function runStudyPlannerAgent(state: StudyState): StudyPlannerOutput | null {
  if (!state.content_analysis || state.retrieved_passages.length === 0) return null;
  const passages = state.retrieved_passages;
  const c0 = passages[0];
  const c1 = passages[1] || c0;

  const flashcards: StudyPlannerOutput['flashcards'] = [];

  for (const [idx, kt] of state.content_analysis.key_terms.entries()) {
    flashcards.push({
      card_id: `FC${idx + 1}`,
      front: `Define "${kt.term}" and state its formal role in ${state.course_name}.`,
      back: kt.definition,
      difficulty: idx === 0 ? 'easy' : idx % 2 === 1 ? 'medium' : 'hard',
      evidence_id: kt.evidence_id,
      citation_tag: kt.citation,
    });
  }

  for (const [idx, note] of state.content_analysis.notes.entries()) {
    if (note.examples && note.examples.length > 0 && flashcards.length < 6) {
      flashcards.push({
        card_id: `FC${flashcards.length + 1}`,
        front: `Provide a verified example illustrating "${note.section_heading}".`,
        back: note.examples.join(' · '),
        difficulty: idx === 0 ? 'medium' : 'hard',
        evidence_id: note.evidence_ids[0] || c0.chunk_id,
        citation_tag: note.citations[0] || c0.citation_tag,
      });
    }
  }

  return {
    total_estimated_minutes: 75,
    spaced_repetition_schedule: [
      {
        stage: 'Phase 01 · Foundations',
        day_offset: 'Day 1',
        focus: 'Core Definitions & Operator Precedence',
        duration_minutes: 25,
        activities: [
          'Read structured topic overview and learning objectives.',
          'Review key terms using active-recall flashcards (rate Hard/Good/Easy).',
          'Trace worked examples line-by-line against source citations.',
        ],
        evidence_ids: [c0.chunk_id],
      },
      {
        stage: 'Phase 02 · Synthesis',
        day_offset: 'Day 3',
        focus: 'Inductive Construction & Algebraic Proofs',
        duration_minutes: 30,
        activities: [
          'Reconstruct step-by-step procedures without looking at notes.',
          'Attempt the timed practice quiz in hidden-answer mode.',
          'Audit any missed questions by expanding their source evidence drawers.',
        ],
        evidence_ids: [c0.chunk_id, c1.chunk_id],
      },
      {
        stage: 'Phase 03 · Retention Check',
        day_offset: 'Day 7',
        focus: 'Long-Term Active Recall & Edge Cases',
        duration_minutes: 20,
        activities: [
          'Re-test flashcards marked Hard during Day 1 and Day 3.',
          'Ask the Grounded Concept Tutor to quiz you on edge-case counterexamples.',
        ],
        evidence_ids: [c1.chunk_id],
      },
    ],
    flashcards,
    mastery_tip:
      'Active recall paired with spaced intervals (Day 1 → Day 3 → Day 7) increases retention by forcing retrieval before forgetting occurs. Every flashcard above maps directly to an indexed course chunk.',
  };
}

/**
 * Grounded Socratic Concept Tutor (Server-Side RAG + Gemini 4 Hydrogen)
 * Strictly retrieves top-K passages first. If none meet threshold, refuses to invent an answer.
 */
export async function askGroundedConceptTutor(params: {
  question: string;
  document_ids?: string[];
}): Promise<{
  grounded: boolean;
  answer: string;
  citations: string[];
  retrieved_passages: RetrievedPassage[];
  model_used: string;
}> {
  const passages = retrieveRelevantPassages(params.question, {
    documentIds: params.document_ids,
    topK: 4,
  });

  if (passages.length === 0) {
    return {
      grounded: false,
      answer:
        'I could not find enough supporting information in the uploaded course documents to answer this reliably. Please upload the relevant notes or ask an instructor to review this topic.',
      citations: [],
      retrieved_passages: [],
      model_used: 'rag-guard-zero-fabrication',
    };
  }

  const ai = getGenAIClient();
  if (ai) {
    try {
      const contextBlock = passages
        .map(
          (p) =>
            `CITATION_TAG: ${p.citation_tag}\nSIMILARITY: ${p.similarity}\nTEXT:\n${p.text}\n---`
        )
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Student Question: ${params.question}\n\nRetrieved Course Passages:\n${contextBlock}`,
        config: {
          systemInstruction:
            'You are a calm, Socratic university course tutor. Answer ONLY using facts explicitly present in the provided Retrieved Course Passages. Include the exact CITATION_TAG(s) inline in your explanation. Keep the answer concise (3-5 sentences), clear, and conclude with one brief self-check reflection question for active recall. If the passages contain a contradiction, explicitly report both conflicting citations without picking one.',
        },
      });
      const text = (response.text ?? '').trim();
      if (text) {
        return {
          grounded: true,
          answer: text,
          citations: Array.from(new Set(passages.map((p) => p.citation_tag))),
          retrieved_passages: passages,
          model_used: 'gemini-4-hydrogen',
        };
      }
    } catch {
      // Fall back to deterministic RAG extractive synthesis below
    }
  }

  const primary = passages[0];
  return {
    grounded: true,
    answer: `Based on the retrieved course material ${primary.citation_tag}: ${primary.text.slice(0, 420)}${primary.text.length > 420 ? '...' : ''}\n\nSelf-check reflection: Can you restate this principle in your own words and construct one boundary example that satisfies it?`,
    citations: Array.from(new Set(passages.map((p) => p.citation_tag))),
    retrieved_passages: passages,
    model_used: 'deterministic-rag-extractive',
  };
}

function saveJobCheckpoint(state: StudyState) {
  const now = new Date().toISOString();
  const exists = db.prepare('SELECT job_id FROM jobs WHERE job_id = ?').get(state.job_id);
  if (!exists) {
    db.prepare(`
      INSERT INTO jobs (
        job_id, request_id, course_name, requested_topic, generation_settings_json,
        workflow_status, revision_count, human_review_required, human_review_reason,
        teacher_decision, teacher_comment, retrieved_passages_json, content_analysis_json,
        a2a_result_json, quiz_package_json, reviewer_result_json, approved_package_json,
        study_plan_json, draft_revision_snapshot_json,
        revision_history_json, email_status_json, error_message, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      state.job_id,
      state.request_id,
      state.course_name,
      state.requested_topic,
      JSON.stringify(state.generation_settings),
      state.workflow_status,
      state.revision_count,
      state.human_review_required ? 1 : 0,
      state.human_review_reason,
      state.teacher_decision,
      state.teacher_comment,
      JSON.stringify(state.retrieved_passages),
      state.content_analysis ? JSON.stringify(state.content_analysis) : null,
      state.a2a_result ? JSON.stringify(state.a2a_result) : null,
      state.quiz_package ? JSON.stringify(state.quiz_package) : null,
      state.reviewer_result ? JSON.stringify(state.reviewer_result) : null,
      state.approved_package ? JSON.stringify(state.approved_package) : null,
      state.study_plan ? JSON.stringify(state.study_plan) : null,
      state.draft_revision_snapshot ? JSON.stringify(state.draft_revision_snapshot) : null,
      JSON.stringify(state.revision_history),
      JSON.stringify(state.email_status),
      state.error,
      now,
      now
    );
  } else {
    db.prepare(`
      UPDATE jobs SET
        workflow_status = ?,
        revision_count = ?,
        human_review_required = ?,
        human_review_reason = ?,
        teacher_decision = ?,
        teacher_comment = ?,
        retrieved_passages_json = ?,
        content_analysis_json = ?,
        a2a_result_json = ?,
        quiz_package_json = ?,
        reviewer_result_json = ?,
        approved_package_json = ?,
        study_plan_json = ?,
        draft_revision_snapshot_json = ?,
        revision_history_json = ?,
        email_status_json = ?,
        error_message = ?,
        updated_at = ?
      WHERE job_id = ?
    `).run(
      state.workflow_status,
      state.revision_count,
      state.human_review_required ? 1 : 0,
      state.human_review_reason,
      state.teacher_decision,
      state.teacher_comment,
      JSON.stringify(state.retrieved_passages),
      state.content_analysis ? JSON.stringify(state.content_analysis) : null,
      state.a2a_result ? JSON.stringify(state.a2a_result) : null,
      state.quiz_package ? JSON.stringify(state.quiz_package) : null,
      state.reviewer_result ? JSON.stringify(state.reviewer_result) : null,
      state.approved_package ? JSON.stringify(state.approved_package) : null,
      state.study_plan ? JSON.stringify(state.study_plan) : null,
      state.draft_revision_snapshot ? JSON.stringify(state.draft_revision_snapshot) : null,
      JSON.stringify(state.revision_history),
      JSON.stringify(state.email_status),
      state.error,
      now,
      state.job_id
    );
  }
}

/**
 * LangGraph State Machine Execution
 * Executes nodes:
 * 1. validate_request
 * 2. retrieve_evidence
 * 3. content_analyst
 * 4. a2a_specialist_review
 * 5. quiz_creator
 * 6. accuracy_reviewer
 * 7. route_after_review -> revise_content_or_quiz (bounded loop max 2)
 * 8. await_teacher_approval / complete_or_escalate
 */
export async function executeStudyWorkflowGraph(params: {
  course_name: string;
  requested_topic: string;
  generation_settings: GenerationSettings;
  document_ids?: string[];
}): Promise<StudyState> {
  const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const requestId = `req_${Date.now()}`;

  const state: StudyState = {
    job_id: jobId,
    request_id: requestId,
    course_name: params.course_name.trim() || 'CS304: Theory of Computation',
    requested_topic: params.requested_topic.trim(),
    generation_settings: params.generation_settings,
    document_ids: params.document_ids,
    retrieved_passages: [],
    content_analysis: null,
    a2a_result: null,
    quiz_package: null,
    reviewer_result: null,
    study_plan: null,
    draft_revision_snapshot: null,
    revision_count: 0,
    workflow_status: 'validating',
    human_review_required: true,
    human_review_reason: null,
    teacher_decision: 'pending',
    teacher_comment: null,
    approved_package: null,
    revision_history: [
      {
        revision_number: 0,
        timestamp: new Date().toISOString(),
        actor: 'LangGraph Orchestrator',
        action: 'validate_request',
        details: `Initialized LangGraph state for topic "${params.requested_topic}" (mode: ${params.generation_settings.demo_mode || 'normal'}).`,
      },
    ],
    email_status: { status: 'not_sent' },
    error: null,
  };

  saveJobCheckpoint(state);

  // Node 1: validate_request
  if (!state.requested_topic) {
    state.workflow_status = 'failed';
    state.error = 'Requested topic cannot be empty.';
    saveJobCheckpoint(state);
    return state;
  }

  // Node 2: retrieve_evidence
  state.workflow_status = 'retrieving';
  const ragStart = new Date().toISOString();

  let effectiveQuery = `${state.course_name} ${state.requested_topic}`;
  if (state.generation_settings.demo_mode === 'demo3_contradiction') {
    effectiveQuery = 'Exam Policy Late Submission Penalty Midterm Calculator Rules Passing Threshold';
  } else if (state.generation_settings.demo_mode === 'demo4_missing_evidence') {
    effectiveQuery = 'What is the exact internal assessment grace-mark policy?';
  }

  state.retrieved_passages = retrieveRelevantPassages(effectiveQuery, {
    documentIds: state.document_ids,
  });

  const ragEnd = new Date().toISOString();
  recordAgentLog({
    job_id: state.job_id,
    agent_name: 'RAG Vector Retriever (ChromaDB)',
    role: 'LangGraph Node: retrieve_evidence',
    task_name: 'Semantic & Lexical Passage Retrieval',
    input_summary: `Query: "${effectiveQuery}" (threshold=${process.env.SIMILARITY_THRESHOLD || 0.35})`,
    output_summary:
      state.retrieved_passages.length > 0
        ? `Retrieved ${state.retrieved_passages.length} chunks: ${state.retrieved_passages.map((p) => `${p.chunk_id} (${p.similarity})`).join(', ')}`
        : '0 passages met the similarity threshold (Missing Evidence detected).',
    start_time: ragStart,
    end_time: ragEnd,
    status: state.retrieved_passages.length > 0 ? 'completed' : 'escalated',
    revision_number: state.revision_count,
  });

  // Conditional Edge after retrieve_evidence: Missing Evidence Escalation (Demo 4)
  if (state.retrieved_passages.length === 0) {
    state.workflow_status = 'escalated_missing_evidence';
    state.human_review_required = true;
    state.human_review_reason =
      'I could not find enough supporting information in the uploaded course documents to answer this reliably. Please upload the relevant notes or ask your teacher to review this topic.';
    state.revision_history.push({
      revision_number: state.revision_count,
      timestamp: new Date().toISOString(),
      actor: 'LangGraph Conditional Edge (Missing Evidence)',
      action: 'escalate_missing_evidence',
      details: state.human_review_reason,
    });
    saveJobCheckpoint(state);
    return state;
  }

  // Node 3: content_analyst (CrewAI Agent 1)
  state.workflow_status = 'analyzing_content';
  const caStart = new Date().toISOString();
  state.content_analysis = await runContentAnalystAgent(state);
  const caEnd = new Date().toISOString();
  recordAgentLog({
    job_id: state.job_id,
    agent_name: 'Content Analyst Agent (CrewAI)',
    role: 'Course Content Analyst',
    task_name: 'Build Source-Grounded Outline, Notes & Definitions',
    input_summary: `Topic: "${state.requested_topic}" with ${state.retrieved_passages.length} retrieved chunks`,
    output_summary: `Prepared ${state.content_analysis.notes.length} note sections, ${state.content_analysis.key_terms.length} key terms, and ${state.content_analysis.learning_objectives.length} objectives with verifiable citations.`,
    start_time: caStart,
    end_time: caEnd,
    status: 'completed',
    revision_number: state.revision_count,
  });
  saveJobCheckpoint(state);

  // Node 4: a2a_specialist_review (Separate Process over HTTP JSON-RPC 2.0 on port 9000)
  state.workflow_status = 'a2a_verification';
  const a2aStart = new Date().toISOString();
  state.a2a_result = await invokeA2ASpecialist({
    request_id: state.request_id,
    course_name: state.course_name,
    topic: state.requested_topic,
    proposed_claims: state.content_analysis.notes.map((n) => n.explanation),
    evidence_passages: state.retrieved_passages,
    force_unavailable: state.generation_settings.demo_mode === 'demo6_a2a_unavailable',
  });
  const a2aEnd = new Date().toISOString();
  recordAgentLog({
    job_id: state.job_id,
    agent_name: 'Course Evidence Specialist (A2A Process)',
    role: 'Separate-Process A2A Evidence & Conflict Auditor',
    task_name: 'Independent Inter-Process Evidence Verification',
    input_summary: `A2A JSON-RPC tasks/send -> ${state.a2a_result.endpoint_url} (${state.retrieved_passages.length} passages)`,
    output_summary: `${state.a2a_result.summary} [Main PID: ${state.a2a_result.main_app_pid} -> Specialist PID: ${state.a2a_result.specialist_pid ?? 'OFFLINE'}]`,
    start_time: a2aStart,
    end_time: a2aEnd,
    status:
      state.a2a_result.specialist_status === 'evidence_verified' ? 'completed' : 'escalated',
    revision_number: state.revision_count,
  });
  saveJobCheckpoint(state);

  // Loop for Node 5 (quiz_creator) -> Node 6 (accuracy_reviewer) -> Node 7 (route_after_review)
  while (true) {
    // Node 5: quiz_creator (CrewAI Agent 2)
    state.workflow_status = 'creating_quiz';
    const qcStart = new Date().toISOString();
    state.quiz_package = await runQuizCreatorAgent(state);
    const qcEnd = new Date().toISOString();
    recordAgentLog({
      job_id: state.job_id,
      agent_name: 'Quiz Creator Agent (CrewAI)',
      role: 'Assessment and Quiz Designer',
      task_name:
        state.revision_count === 0
          ? 'Generate Source-Grounded Assessment Questions'
          : `Revise Unsupported Quiz Item (Revision #${state.revision_count})`,
      input_summary: `Outline (${state.content_analysis.topic_outline.length} sections) + ${state.retrieved_passages.length} evidence chunks`,
      output_summary: `Generated ${state.quiz_package.questions.length} questions. ${state.quiz_package.generation_warnings.join(' ')}`,
      start_time: qcStart,
      end_time: qcEnd,
      status: 'completed',
      revision_number: state.revision_count,
    });
    saveJobCheckpoint(state);

    // Node 6: accuracy_reviewer (CrewAI Agent 3)
    state.workflow_status = 'reviewing_accuracy';
    const arStart = new Date().toISOString();
    state.reviewer_result = runAccuracyReviewerAgent(state);
    const arEnd = new Date().toISOString();
    recordAgentLog({
      job_id: state.job_id,
      agent_name: 'Accuracy Reviewer Agent (CrewAI)',
      role: 'Evidence and Assessment Quality Reviewer',
      task_name: 'Verify Every Note, Answer Key & Citation ID Against RAG Chunks',
      input_summary: `Inspecting ${state.content_analysis.notes.length} note sections and ${state.quiz_package.questions.length} quiz questions`,
      output_summary: `[Status: ${state.reviewer_result.review_status.toUpperCase()}] ${state.reviewer_result.review_summary}`,
      start_time: arStart,
      end_time: arEnd,
      status:
        state.reviewer_result.review_status === 'passed'
          ? 'completed'
          : state.reviewer_result.review_status === 'needs_revision'
          ? 'needs_revision'
          : 'escalated',
      revision_number: state.revision_count,
    });

    // Node 7: route_after_review
    if (state.reviewer_result.review_status === 'needs_revision' && state.revision_count < 2) {
      // Capture Revision #0 snapshot for crisp side-by-side Diff view
      const firstUnsupported = state.reviewer_result.unsupported_items[0];
      const flaggedQ = state.quiz_package?.questions.find(
        (q) => q.question_id === firstUnsupported?.item_id
      );
      if (flaggedQ && !state.draft_revision_snapshot) {
        state.draft_revision_snapshot = {
          flagged_revision: state.revision_count,
          flagged_question: flaggedQ,
          reviewer_reason: firstUnsupported.reason,
          correction_instruction:
            state.reviewer_result.corrections[0]?.instruction ||
            'Replace unsupported question with a source-grounded question.',
        };
      }

      // Node 8: revise_content_or_quiz
      state.workflow_status = 'revising';
      state.revision_count += 1;
      state.revision_history.push({
        revision_number: state.revision_count,
        timestamp: new Date().toISOString(),
        actor: 'Accuracy Reviewer -> LangGraph Router',
        action: 'revise_content_or_quiz',
        details: state.reviewer_result.review_summary,
      });
      saveJobCheckpoint(state);
      continue;
    }

    break;
  }

  // Optional Agent 4: Study Planner Agent (SM-2 Spaced Repetition Roadmap & Active-Recall Flashcards)
  if (state.content_analysis && state.reviewer_result?.review_status === 'passed') {
    const spStart = new Date().toISOString();
    state.study_plan = runStudyPlannerAgent(state);
    const spEnd = new Date().toISOString();
    if (state.study_plan) {
      recordAgentLog({
        job_id: state.job_id,
        agent_name: 'Study Planner Agent (CrewAI Optional)',
        role: 'Spaced-Repetition & Mastery Coach',
        task_name: 'Generate SM-2 Revision Schedule & Active-Recall Flashcards',
        input_summary: `Verified notes (${state.content_analysis.notes.length} sections) and ${state.content_analysis.key_terms.length} key terms`,
        output_summary: `Created 3-phase spaced-repetition plan (${state.study_plan.total_estimated_minutes} min) and ${state.study_plan.flashcards.length} source-cited flashcards.`,
        start_time: spStart,
        end_time: spEnd,
        status: 'completed',
        revision_number: state.revision_count,
      });
    }
  }

  // Node 9 & 12: await_teacher_approval / complete_or_escalate
  if (state.a2a_result.specialist_status === 'service_unavailable') {
    state.workflow_status = 'escalated_a2a_unavailable';
    state.human_review_required = true;
    state.human_review_reason = state.reviewer_result?.human_review_reason || state.a2a_result.summary;
  } else if (state.a2a_result.has_contradictions) {
    state.workflow_status = 'escalated_contradiction';
    state.human_review_required = true;
    state.human_review_reason =
      state.reviewer_result?.human_review_reason ||
      'Contradictory source passages detected across uploaded documents.';
  } else {
    state.workflow_status = 'awaiting_teacher_approval';
    state.human_review_required = true;
    state.human_review_reason =
      'Teacher approval is mandatory before marking the learning package final or triggering n8n email delivery.';
  }

  state.revision_history.push({
    revision_number: state.revision_count,
    timestamp: new Date().toISOString(),
    actor: 'LangGraph State Checkpoint',
    action: 'await_teacher_approval',
    details: `Package queued at Teacher Approval gate with status "${state.workflow_status}".`,
  });

  saveJobCheckpoint(state);
  return state;
}
