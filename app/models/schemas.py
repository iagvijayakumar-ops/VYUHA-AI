"""
Pydantic Request/Response Contracts & Multi-Agent Structured Output Schemas
Used by CrewAI Agents, LangGraph State Transitions, and FastAPI Endpoints.
"""

from typing import Literal
from pydantic import BaseModel, Field


class EvidenceCitationItem(BaseModel):
    chunk_id: str
    citation_tag: str
    filename: str
    page_or_section: str


class TopicOutlineSection(BaseModel):
    heading: str
    subtopics: list[str]
    evidence_ids: list[str]


class StudyNoteSection(BaseModel):
    section_heading: str
    explanation: str
    step_by_step: list[str] = Field(default_factory=list)
    examples: list[str] = Field(default_factory=list)
    evidence_ids: list[str]
    citations: list[str]


class KeyTermDefinition(BaseModel):
    term: str
    definition: str
    evidence_id: str
    citation: str


class ContentAnalystSchema(BaseModel):
    course: str
    requested_topic: str
    topic_overview: str
    topic_outline: list[TopicOutlineSection]
    learning_objectives: list[str]
    notes: list[StudyNoteSection]
    key_terms: list[KeyTermDefinition]
    key_revision_points: list[str] = Field(default_factory=list)
    coverage_gaps: list[str] = Field(default_factory=list)
    evidence: list[EvidenceCitationItem]


class QuizQuestionSchema(BaseModel):
    question_id: str
    topic: str
    question_type: Literal["mcq", "true_false", "short_answer"] = "mcq"
    difficulty: Literal["easy", "medium", "hard"] = "medium"
    question: str
    options: list[str] = Field(default_factory=list)
    correct_answer: str
    explanation: str
    evidence_ids: list[str]
    citation_list: list[str]


class QuizCreatorSchema(BaseModel):
    questions: list[QuizQuestionSchema]
    question_coverage: list[str]
    generation_warnings: list[str] = Field(default_factory=list)


class UnsupportedItemDetail(BaseModel):
    item_id: str
    item_type: Literal["note", "question"]
    reason: str
    target_agent: Literal["content_analyst", "quiz_creator"]


class ContradictionDetail(BaseModel):
    topic_area: str
    source_a: str
    claim_a: str
    source_b: str
    claim_b: str


class CorrectionInstruction(BaseModel):
    item_id: str
    target_agent: Literal["content_analyst", "quiz_creator"]
    instruction: str


class AccuracyReviewerSchema(BaseModel):
    review_status: Literal["passed", "needs_revision", "human_review_required"]
    verified_items: list[str]
    unsupported_items: list[UnsupportedItemDetail] = Field(default_factory=list)
    contradictions: list[ContradictionDetail] = Field(default_factory=list)
    corrections: list[CorrectionInstruction] = Field(default_factory=list)
    review_summary: str
    human_review_reason: str | None = None


class TeacherDecisionRequest(BaseModel):
    teacher_pin: str
    decision: Literal["approved", "rejected", "revised"]
    comment: str = ""
    auto_trigger_n8n_email: bool = True
    recipient_email: str | None = None
