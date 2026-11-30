"""
CrewAI Multi-Agent Collaboration Module
Defines the three mandatory CrewAI agents with distinct roles, goals, backstories, tools, and structured Pydantic outputs:
1. Content Analyst Agent (Role: Course Content Analyst)
2. Quiz Creator Agent (Role: Assessment and Quiz Designer)
3. Accuracy Reviewer Agent (Role: Evidence and Assessment Quality Reviewer)
"""

from typing import Any
from app.models.schemas import (
    ContentAnalystSchema,
    QuizCreatorSchema,
    AccuracyReviewerSchema,
)
from app.rag.pipeline import validate_citations_against_retrieved_chunks

try:
    from crewai import Agent, Task, Crew, Process
    CREWAI_INSTALLED = True
except ImportError:
    CREWAI_INSTALLED = False


def build_crewai_agent_definitions() -> dict[str, dict[str, str]]:
    """Returns the distinct role, goal, and backstory definitions for the 3 collaborating CrewAI agents."""
    return {
        "content_analyst": {
            "role": "Course Content Analyst",
            "goal": (
                "Analyze the syllabus and retrieved RAG passages to identify topic boundaries, "
                "build a structured topic outline, and prepare source-grounded notes with exact citations."
            ),
            "backstory": (
                "You are a senior university curriculum analyst who strictly grounds every concept, "
                "definition, and step-by-step explanation in retrieved course documents without ever "
                "fabricating facts, page numbers, or section titles."
            ),
        },
        "quiz_creator": {
            "role": "Assessment and Quiz Designer",
            "goal": (
                "Receive the Content Analyst's structured topic outline and retrieved evidence passages "
                "to create unambiguous quiz questions, plausible MCQ distractors, correct answers, and "
                "grounded explanations citing exact evidence IDs."
            ),
            "backstory": (
                "You are a rigorous academic assessment designer who tests learning objectives "
                "using only verified course material passages."
            ),
        },
        "accuracy_reviewer": {
            "role": "Evidence and Assessment Quality Reviewer",
            "goal": (
                "Independently inspect every generated study note and quiz question against retrieved "
                "RAG evidence, catch unsupported claims or fabricated page numbers, flag cross-document "
                "contradictions, and request targeted revisions or escalate to the teacher."
            ),
            "backstory": (
                "You are an independent academic quality auditor. You never rubber-stamp agent outputs; "
                "you verify every citation ID and escalate unresolved conflicts to human teacher review."
            ),
        },
    }
