"""
Pytest Suite — Assignment 2: Multi-Agent Study Material & Quiz Generator with RAG
Covers:
- RAG PDF page metadata & Markdown/DOCX section metadata preservation
- Citation validation against retrieved chunks
- CrewAI agent schema contracts
- LangGraph conditional routing & bounded retry limits
"""

import pytest
from app.rag.pipeline import (
    format_citation_tag,
    extract_and_chunk_document,
    validate_citations_against_retrieved_chunks,
)
from app.agents.crew import build_crewai_agent_definitions
from app.workflow.graph import route_after_review


def test_pdf_page_metadata_preserved():
    raw_pdf = "[Page 4]\nKleene's Theorem proves equivalence of regular expressions and finite automata.\n\f[Page 5]\nThompson's Construction builds an epsilon-NFA."
    chunks = extract_and_chunk_document("Theory_Notes.pdf", "pdf", raw_pdf)
    assert len(chunks) == 2
    assert chunks[0]["page_number"] == 4
    assert format_citation_tag("Theory_Notes.pdf", "pdf", chunks[0]["page_number"], None) == "[Source: Theory_Notes.pdf, page 4]"


def test_docx_markdown_section_metadata_preserved():
    raw_md = "## Section: Unit 2 — Regular Expressions\nUnion (+), Concatenation (·), and Kleene Star (*)."
    chunks = extract_and_chunk_document("Syllabus.docx", "docx", raw_md)
    assert len(chunks) == 1
    assert chunks[0]["section_title"] == "Unit 2 — Regular Expressions"
    assert format_citation_tag("Syllabus.docx", "docx", None, chunks[0]["section_title"]) == "[Source: Syllabus.docx, section: Unit 2 — Regular Expressions]"


def test_citation_verification_detects_unsupported_chunk_ids():
    retrieved = [{"chunk_id": "chk_1", "text": "Regular expressions use *, ., +"}]
    notes = [{"section_heading": "Intro", "evidence_ids": ["chk_1"]}]
    bad_questions = [
        {
            "question_id": "Q3",
            "evidence_ids": ["NON_EXISTENT_CHUNK"],
            "explanation": "Unsupported external answer",
        }
    ]
    res = validate_citations_against_retrieved_chunks(retrieved, notes, bad_questions)
    assert res["valid"] is False
    assert any("Q3" in err for err in res["errors"])


def test_crewai_three_distinct_agents_defined():
    agents = build_crewai_agent_definitions()
    assert set(agents.keys()) == {"content_analyst", "quiz_creator", "accuracy_reviewer"}
    assert agents["content_analyst"]["role"] == "Course Content Analyst"
    assert agents["quiz_creator"]["role"] == "Assessment and Quiz Designer"
    assert agents["accuracy_reviewer"]["role"] == "Evidence and Assessment Quality Reviewer"


def test_langgraph_conditional_routing_and_max_retries():
    # Reviewer requests revision on attempt 0 -> routes to revise_content_or_quiz
    state_rev0 = {"revision_count": 0, "reviewer_result": {"review_status": "needs_revision"}}
    assert route_after_review(state_rev0) == "revise_content_or_quiz"

    # Maximum retry limit (2) reached -> escalates to complete_or_escalate
    state_rev2 = {"revision_count": 2, "reviewer_result": {"review_status": "needs_revision"}}
    assert route_after_review(state_rev2) == "complete_or_escalate"

    # Passed review -> routes to await_teacher_approval
    state_passed = {"revision_count": 1, "reviewer_result": {"review_status": "passed"}}
    assert route_after_review(state_passed) == "await_teacher_approval"
