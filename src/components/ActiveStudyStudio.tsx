import React, { useState } from 'react';
import { RetrievedPassage, StudyJob } from '../types/study';
import { RetentionCurveSvg } from './JapandiIcons';

interface ActiveStudyStudioProps {
  job: StudyJob | null;
  onExportMarkdown: () => void;
}

type StudyMode = 'quiz' | 'flashcards' | 'tutor';

export function ActiveStudyStudio({ job, onExportMarkdown }: ActiveStudyStudioProps) {
  const [mode, setMode] = useState<StudyMode>('quiz');

  // Quiz Practice state
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState<boolean>(false);

  // Flashcards SM-2 active recall state
  const [cardIndex, setCardIndex] = useState<number>(0);
  const [flipped, setFlipped] = useState<boolean>(false);
  const [ratings, setRatings] = useState<Record<string, 'hard' | 'good' | 'easy'>>({});

  // Grounded Socratic AI Tutor state
  const [tutorQuestion, setTutorQuestion] = useState<string>('');
  const [tutorLoading, setTutorLoading] = useState<boolean>(false);
  const [tutorReply, setTutorReply] = useState<{
    grounded: boolean;
    answer: string;
    citations: string[];
    retrieved_passages: RetrievedPassage[];
    model_used: string;
  } | null>(null);

  const handleAskTutor = async (qOverride?: string) => {
    const query = (qOverride ?? tutorQuestion).trim();
    if (!query) return;
    if (qOverride) setTutorQuestion(qOverride);
    setTutorLoading(true);
    try {
      const res = await fetch('/api/study/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: query }),
      });
      const data = await res.json();
      if (res.ok) {
        setTutorReply(data);
      }
    } finally {
      setTutorLoading(false);
    }
  };

  const flashcards = job?.study_plan?.flashcards || [];
  const currentCard = flashcards[cardIndex] || null;

  return (
    <div className="space-y-8">
      {/* Sub-mode Segmented Control & Markdown Export */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-[#EFECE6] border border-[#E2DDD5] rounded-xl w-fit">
          <button
            onClick={() => setMode('quiz')}
            className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'quiz'
                ? 'bg-[#FDFCF9] text-[#23211E] shadow-xs'
                : 'text-[#5C574F] hover:text-[#23211E]'
            }`}
          >
            Quiz Practice
          </button>
          <button
            onClick={() => setMode('flashcards')}
            className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'flashcards'
                ? 'bg-[#FDFCF9] text-[#23211E] shadow-xs'
                : 'text-[#5C574F] hover:text-[#23211E]'
            }`}
          >
            Spaced-Repetition Flashcards ({flashcards.length})
          </button>
          <button
            onClick={() => setMode('tutor')}
            className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'tutor'
                ? 'bg-[#FDFCF9] text-[#23211E] shadow-xs'
                : 'text-[#5C574F] hover:text-[#23211E]'
            }`}
          >
            Grounded Concept Tutor
          </button>
        </div>

        {job?.content_analysis && (
          <button
            onClick={onExportMarkdown}
            className="px-4 py-2 text-xs font-medium text-[#23211E] bg-[#FDFCF9] border border-[#E2DDD5] rounded-lg hover:bg-[#EFECE6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Export Study Sheet (.md)
          </button>
        )}
      </div>

      {/* SUB-VIEW 1: QUIZ PRACTICE (Hidden Answers Until Submit) */}
      {mode === 'quiz' && (
        <div className="space-y-6">
          {!job || !job.quiz_package ? (
            <div className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-12 text-center space-y-2">
              <p className="text-base font-semibold text-[#23211E]">
                No Quiz Generated for Selected Job
              </p>
              <p className="text-sm text-[#5C574F]">
                Select a supported study generation job to practice hidden-answer MCQs.
              </p>
            </div>
          ) : (
            <>
              {submitted && (
                <div className="bg-[#FDFCF9] border border-[#CFDCD5] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-[#5B7065]">
                      Practice Attempt Evaluated · Grounded Explanations Unlocked
                    </p>
                    <p className="text-2xl font-editorial font-semibold text-[#23211E] mt-0.5 tabular-nums">
                      Score:{' '}
                      {
                        job.quiz_package.questions.filter(
                          (q) => answers[q.question_id] === q.correct_answer
                        ).length
                      }{' '}
                      / {job.quiz_package.questions.length}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setAnswers({});
                      setSubmitted(false);
                    }}
                    className="px-4 py-2 text-xs font-medium border border-[#D6CFC4] rounded-lg hover:bg-[#EFECE6] transition-colors cursor-pointer"
                  >
                    Retake Practice Quiz
                  </button>
                </div>
              )}

              <div className="space-y-5">
                {job.quiz_package.questions.map((q, idx) => {
                  const chosen = answers[q.question_id];
                  const isCorrect = chosen === q.correct_answer;
                  return (
                    <div
                      key={q.question_id}
                      className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6 space-y-4"
                    >
                      <div className="flex items-center justify-between text-xs font-mono text-[#8A8378]">
                        <span>
                          Question {idx + 1} of {job.quiz_package!.questions.length} · {q.question_id}
                        </span>
                        <span>Difficulty: {q.difficulty}</span>
                      </div>

                      <h3 className="text-base font-medium text-[#23211E] leading-relaxed">
                        {q.question}
                      </h3>

                      <div className="space-y-2">
                        {q.options.map((opt, oIdx) => {
                          const selected = chosen === opt;
                          let cls =
                            'bg-[#F7F5F0] border-[#E2DDD5] text-[#23211E] hover:bg-[#EFECE6]';
                          if (!submitted && selected) {
                            cls = 'bg-[#EFECE6] border-[#23211E] text-[#23211E] font-medium';
                          } else if (submitted) {
                            if (opt === q.correct_answer) {
                              cls = 'bg-[#F2F6F4] border-[#5B7065] text-[#23211E] font-medium';
                            } else if (selected && opt !== q.correct_answer) {
                              cls = 'bg-[#FAF2F0] border-[#9E4239] text-[#9E4239]';
                            }
                          }

                          return (
                            <button
                              key={oIdx}
                              type="button"
                              disabled={submitted}
                              onClick={() =>
                                setAnswers((prev) => ({ ...prev, [q.question_id]: opt }))
                              }
                              className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition-colors flex items-center justify-between gap-3 cursor-pointer ${cls}`}
                            >
                              <span>
                                {String.fromCharCode(65 + oIdx)}. {opt}
                              </span>
                              {submitted && opt === q.correct_answer && (
                                <span className="text-xs font-mono text-[#5B7065] shrink-0">
                                  ✓ Correct
                                </span>
                              )}
                              {submitted && selected && opt !== q.correct_answer && (
                                <span className="text-xs font-mono text-[#9E4239] shrink-0">
                                  ✕ Selected
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {submitted && (
                        <div className="pt-4 border-t border-[#E2DDD5] space-y-1.5 text-sm">
                          <p
                            className={`font-medium ${
                              isCorrect ? 'text-[#5B7065]' : 'text-[#9E4239]'
                            }`}
                          >
                            {isCorrect
                              ? 'Correct response.'
                              : `Correct answer: ${q.correct_answer}`}
                          </p>
                          <p className="text-[#5C574F] leading-relaxed">{q.explanation}</p>
                          <p className="text-xs font-mono text-[#8A8378]">
                            Source: {q.citation_list.join(' · ')}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {!submitted && (
                <button
                  onClick={() => setSubmitted(true)}
                  className="w-full py-3.5 px-6 text-sm font-medium text-[#FDFCF9] bg-[#23211E] rounded-xl hover:bg-[#3A3631] transition-colors cursor-pointer"
                >
                  Submit Quiz & Reveal Source-Grounded Explanations
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* SUB-VIEW 2: SPACED-REPETITION FLASHCARDS & AGENT 4 STUDY PLANNER */}
      {mode === 'flashcards' && (
        <div className="space-y-8">
          {!job?.study_plan ? (
            <div className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-12 text-center space-y-2">
              <p className="text-base font-semibold text-[#23211E]">
                Study Planner Output Unavailable for This Job
              </p>
              <p className="text-sm text-[#5C574F]">
                Run a supported study generation workflow (Demo 1 or Demo 2) so Agent 4 (Study
                Planner) builds the spaced-repetition schedule and active-recall flashcards.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Interactive Active Recall Flashcard */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between text-xs font-mono text-[#8A8378]">
                  <span>
                    Active Recall Deck · Card {cardIndex + 1} of {flashcards.length}
                  </span>
                  <span>
                    Rated: {Object.keys(ratings).length} / {flashcards.length}
                  </span>
                </div>

                {currentCard && (
                  <div
                    onClick={() => setFlipped(!flipped)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setFlipped(!flipped);
                    }}
                    className="min-h-[260px] bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-8 flex flex-col justify-between cursor-pointer hover:border-[#C9C2B8] transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs font-mono text-[#8A8378]">
                      <span>{flipped ? 'GROUNDED ANSWER' : 'PROMPT (CLICK TO FLIP)'}</span>
                      <span>
                        {currentCard.card_id} · {currentCard.difficulty}
                      </span>
                    </div>

                    <div className="py-6">
                      <p className="text-xl font-editorial font-semibold text-[#23211E] leading-snug">
                        {flipped ? currentCard.back : currentCard.front}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-[#EFECE6] flex items-center justify-between text-xs font-mono text-[#5B7065]">
                      <span>{currentCard.citation_tag}</span>
                      <span className="text-[#8A8378]">
                        {flipped ? 'Click to hide' : 'Click to reveal'}
                      </span>
                    </div>
                  </div>
                )}

                {/* SM-2 Rating Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#5C574F]">SM-2 Recall Rating:</span>
                    {(['hard', 'good', 'easy'] as const).map((level) => (
                      <button
                        key={level}
                        onClick={() => {
                          if (!currentCard) return;
                          setRatings((prev) => ({ ...prev, [currentCard.card_id]: level }));
                          setFlipped(false);
                          setCardIndex((prev) => (prev + 1) % flashcards.length);
                        }}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          currentCard && ratings[currentCard.card_id] === level
                            ? 'bg-[#23211E] text-[#FDFCF9] border-[#23211E]'
                            : 'bg-[#FDFCF9] text-[#23211E] border-[#E2DDD5] hover:bg-[#EFECE6]'
                        }`}
                      >
                        {level === 'hard'
                          ? 'Hard (1d)'
                          : level === 'good'
                          ? 'Good (3d)'
                          : 'Easy (7d)'}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setFlipped(false);
                        setCardIndex((prev) => (prev - 1 + flashcards.length) % flashcards.length);
                      }}
                      className="px-3 py-1.5 text-xs border border-[#E2DDD5] rounded-lg bg-[#FDFCF9] hover:bg-[#EFECE6] cursor-pointer"
                    >
                      Previous
                    </button>
                    <button
                      onClick={() => {
                        setFlipped(false);
                        setCardIndex((prev) => (prev + 1) % flashcards.length);
                      }}
                      className="px-3 py-1.5 text-xs border border-[#E2DDD5] rounded-lg bg-[#FDFCF9] hover:bg-[#EFECE6] cursor-pointer"
                    >
                      Next Card
                    </button>
                  </div>
                </div>
              </div>

              {/* Agent 4: Spaced-Repetition Roadmap */}
              <div className="lg:col-span-5 bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6 space-y-5">
                <div className="flex items-start gap-3">
                  <RetentionCurveSvg className="w-8 h-8 shrink-0" />
                  <div>
                    <p className="text-xs font-mono text-[#5B7065]">
                      Optional Agent 4 · Study Planner ({job.study_plan.total_estimated_minutes} min
                      total)
                    </p>
                    <h3 className="text-xl font-semibold text-[#23211E] mt-0.5">
                      Spaced-Repetition Revision Schedule
                    </h3>
                  </div>
                </div>

                <div className="space-y-4">
                  {job.study_plan.spaced_repetition_schedule.map((item, i) => (
                    <div
                      key={i}
                      className="pb-4 border-b border-[#EFECE6] last:border-b-0 last:pb-0 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="text-[#A35D43] font-medium">
                          {item.day_offset} · {item.stage}
                        </span>
                        <span className="text-[#8A8378]">{item.duration_minutes} min</span>
                      </div>
                      <p className="text-sm font-semibold text-[#23211E]">{item.focus}</p>
                      <ul className="space-y-1 text-xs text-[#5C574F] list-disc pl-4">
                        {item.activities.map((act, aIdx) => (
                          <li key={aIdx}>{act}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-VIEW 3: GROUNDED SOCRATIC AI CONCEPT TUTOR */}
      {mode === 'tutor' && (
        <div className="bg-[#FDFCF9] border border-[#E2DDD5] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <p className="text-xs font-mono text-[#5B7065]">
              RAG-Grounded Concept Tutor · Zero Hallucination Policy
            </p>
            <h3 className="text-2xl font-semibold text-[#23211E]">
              Ask Any Question Against the Indexed Course Collection
            </h3>
            <p className="text-sm text-[#5C574F] max-w-3xl">
              Every query performs live ChromaDB vector retrieval first. Supported questions receive
              clear explanations with inline source citations; unsupported questions trigger an
              honest refusal rather than fabricated facts.
            </p>
          </div>

          {/* Quick Prompt Examples */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#8A8378]">Try asking:</span>
            <button
              onClick={() =>
                handleAskTutor(
                  "Explain Thompson's Construction and its state bound step by step."
                )
              }
              className="px-3 py-1.5 rounded-lg bg-[#F7F5F0] border border-[#E2DDD5] text-[#23211E] hover:bg-[#EFECE6] transition-colors cursor-pointer"
            >
              Explain Thompson&apos;s Construction
            </button>
            <button
              onClick={() =>
                handleAskTutor("What is the required condition for Arden's Lemma?")
              }
              className="px-3 py-1.5 rounded-lg bg-[#F7F5F0] border border-[#E2DDD5] text-[#23211E] hover:bg-[#EFECE6] transition-colors cursor-pointer"
            >
              Condition for Arden&apos;s Lemma
            </button>
            <button
              onClick={() =>
                handleAskTutor('What is the exact internal assessment grace-mark policy?')
              }
              className="px-3 py-1.5 rounded-lg bg-[#FAF2F0] border border-[#E6CFCB] text-[#9E4239] hover:bg-[#F3E5E2] transition-colors cursor-pointer"
            >
              Test Missing Evidence (Grace-Mark Policy)
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAskTutor();
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <input
              type="text"
              value={tutorQuestion}
              onChange={(e) => setTutorQuestion(e.target.value)}
              placeholder="Ask a conceptual question about your uploaded course documents..."
              className="flex-1 px-4 py-3 text-sm bg-[#F7F5F0] border border-[#E2DDD5] rounded-xl focus:outline-none focus:border-[#5B7065]"
            />
            <button
              type="submit"
              disabled={tutorLoading}
              className="px-6 py-3 text-sm font-medium text-[#FDFCF9] bg-[#23211E] rounded-xl hover:bg-[#3A3631] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {tutorLoading ? 'Retrieving & Thinking...' : 'Ask Grounded Tutor'}
            </button>
          </form>

          {tutorReply && (
            <div
              className={`p-6 rounded-xl border space-y-4 ${
                tutorReply.grounded
                  ? 'bg-[#F7F5F0] border-[#E2DDD5]'
                  : 'bg-[#FAF2F0] border-[#E6CFCB]'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-mono">
                <span className={tutorReply.grounded ? 'text-[#5B7065]' : 'text-[#9E4239]'}>
                  {tutorReply.grounded
                    ? `● GROUNDED IN ${tutorReply.retrieved_passages.length} RETRIEVED CHUNKS`
                    : '▲ REFUSED — INSUFFICIENT COURSE EVIDENCE'}
                </span>
                <span className="text-[#8A8378]">Engine: {tutorReply.model_used}</span>
              </div>

              <p className="text-sm text-[#23211E] leading-relaxed whitespace-pre-wrap">
                {tutorReply.answer}
              </p>

              {tutorReply.retrieved_passages.length > 0 && (
                <div className="pt-3 border-t border-[#E2DDD5] space-y-2">
                  <p className="text-xs font-mono text-[#8A8378]">Supporting Retrieved Passages:</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {tutorReply.retrieved_passages.map((p) => (
                      <div
                        key={p.chunk_id}
                        className="p-3 rounded-lg bg-[#FDFCF9] border border-[#E2DDD5] text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between font-mono text-[#5B7065]">
                          <span>{p.citation_tag}</span>
                          <span>sim {p.similarity}</span>
                        </div>
                        <p className="text-[#5C574F] line-clamp-3">{p.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
