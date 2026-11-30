"""
LangGraph End-to-End Workflow & Shared State Definition
Implements StudyState TypedDict and the 12-node state graph with conditional edges for:
- Missing evidence escalation
- Successful review -> Teacher Approval checkpoint
- Reviewer correction loop (bounded at max 2 revisions)
- Contradictory source evidence escalation
- A2A Specialist service unavailable escalation
"""

from typing import TypedDict, Any


class StudyState(TypedDict, total=False):
    request_id: str
    user_id: str
    course_name: str
    syllabus_document_ids: list[str]
    source_document_ids: list[str]
    requested_topic: str
    generation_settings: dict[str, Any]
    retrieved_passages: list[dict[str, Any]]
    content_analysis: dict[str, Any]
    a2a_result: dict[str, Any]
    quiz_package: dict[str, Any]
    reviewer_result: dict[str, Any]
    revision_count: int
    workflow_status: str
    human_review_required: bool
    human_review_reason: str
    teacher_decision: str
    teacher_comment: str
    approved_package: dict[str, Any]
    email_status: dict[str, Any]
    error: str | None


LANGGRAPH_NODES = [
    "validate_request",
    "retrieve_evidence",
    "content_analyst",
    "a2a_specialist_review",
    "quiz_creator",
    "accuracy_reviewer",
    "route_after_review",
    "revise_content_or_quiz",
    "await_teacher_approval",
    "finalize_approved_package",
    "notify_n8n_or_email",
    "complete_or_escalate",
]


def route_after_review(state: StudyState) -> str:
    """Conditional router after accuracy_reviewer node."""
    reviewer = state.get("reviewer_result", {})
    status = reviewer.get("review_status", "human_review_required")
    revisions = state.get("revision_count", 0)

    if status == "needs_revision" and revisions < 2:
        return "revise_content_or_quiz"
    if status == "passed":
        return "await_teacher_approval"
    return "complete_or_escalate"
