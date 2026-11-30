"""
Streamlit User Interface — Assignment 2: Multi-Agent Study Material & Quiz Generator with RAG
Connects strictly to the backend REST API (http://127.0.0.1:8000 or configured BACKEND_API_URL)
and provides the 5 required tabs:
A. Dashboard
B. Upload and manage course material
C. Generate learning material
D. Quiz practice
E. Teacher review and approval
"""

import os
import requests
import streamlit as st

BACKEND_URL = os.getenv("BACKEND_API_URL", "http://127.0.0.1:8000")

st.set_page_config(
    page_title="ScholarGraph Multi-Agent RAG Studio",
    layout="wide",
)

st.title("ScholarGraph — Multi-Agent Study Material & Quiz Generator with RAG")
st.caption("CrewAI Agent Collaboration · LangGraph State Routing · Separate-Process A2A Specialist · ChromaDB RAG · Teacher Approval Gate · n8n Email Automation")

tab_dashboard, tab_upload, tab_generate, tab_practice, tab_teacher = st.tabs([
    "A. Dashboard",
    "B. Upload & Manage Material",
    "C. Generate Study Material",
    "D. Quiz Practice",
    "E. Teacher Review & Approval",
])

with tab_dashboard:
    st.subheader("System & Separate-Process Service Status")
    try:
        health_resp = requests.get(f"{BACKEND_URL}/api/health/services", timeout=5)
        if health_resp.ok:
            h = health_resp.json()
            c1, c2, c3, c4 = st.columns(4)
            c1.metric("Main Backend PID", h["backend"]["pid"])
            c2.metric("A2A Specialist PID", h["a2a_specialist"].get("specialist_pid") or "OFFLINE")
            c3.metric("Indexed RAG Chunks", h.get("rag_vector_store", {}).get("chunks_count", 0))
            c4.metric("Separate A2A Verified", str(h["a2a_specialist"].get("separate_process_verified")))
            st.json(h)
    except Exception as exc:
        st.error(f"Could not reach backend API at {BACKEND_URL}: {exc}")

with tab_upload:
    st.subheader("Upload PDF, DOCX, TXT, or Markdown Course Documents")
    uploaded_file = st.file_uploader("Choose course document or syllabus", type=["pdf", "docx", "txt", "md"])
    category = st.selectbox("Category", ["course_notes", "syllabus", "conflict_demo"])
    if st.button("Upload & Index into ChromaDB") and uploaded_file is not None:
        resp = requests.post(
            f"{BACKEND_URL}/api/documents/upload",
            files={"file": (uploaded_file.name, uploaded_file.getvalue())},
            data={"category": category},
            timeout=15,
        )
        if resp.ok:
            st.success(resp.json().get("message", "Uploaded and indexed!"))
        else:
            st.error(resp.json().get("error", "Upload failed"))

with tab_generate:
    st.subheader("Generate Source-Grounded Study Notes & Quiz")
    course_name = st.text_input("Course Name", "CS304: Theory of Computation")
    topic = st.text_input("Requested Unit / Topic", "Unit 2 — Regular Expressions, Kleene Closure & Thompson Construction")
    demo_mode = st.selectbox(
        "Execution Branch / Demo Scenario",
        ["normal", "demo2_unsupported_correction", "demo3_contradiction", "demo4_missing_evidence", "demo6_a2a_unavailable"],
    )
    num_q = st.slider("Number of Quiz Questions", 1, 10, 5)
    if st.button("Run LangGraph + CrewAI + A2A Workflow"):
        resp = requests.post(
            f"{BACKEND_URL}/api/study/generate",
            json={
                "course_name": course_name,
                "requested_topic": topic,
                "generation_settings": {
                    "learning_level": "undergraduate",
                    "summary_length": "standard",
                    "num_questions": num_q,
                    "question_types": ["mcq"],
                    "difficulty": "mixed",
                    "demo_mode": demo_mode,
                },
            },
            timeout=30,
        )
        if resp.ok:
            job = resp.json()["job"]
            st.session_state["active_job"] = job
            st.success(f"Job {job['job_id']} completed with state: {job['workflow_status']}")
            st.json(job)
        else:
            st.error(resp.text)

with tab_practice:
    st.subheader("Interactive Student Quiz Practice")
    job = st.session_state.get("active_job")
    if not job or not job.get("quiz_package"):
        st.info("Generate or select a job first to practice MCQs.")
    else:
        for q in job["quiz_package"]["questions"]:
            st.markdown(f"**{q['question_id']} ({q['difficulty'].upper()})**: {q['question']}")
            choice = st.radio("Select answer:", q["options"], key=f"prac_{q['question_id']}")
        if st.button("Submit Quiz Attempt"):
            for q in job["quiz_package"]["questions"]:
                st.write(f"**{q['question_id']} Correct Answer:** {q['correct_answer']}")
                st.caption(f"Explanation: {q['explanation']} — Citations: {', '.join(q['citation_list'])}")

with tab_teacher:
    st.subheader("Teacher Approval Gate & n8n Email Verification")
    job = st.session_state.get("active_job")
    if not job:
        st.info("Select or generate a job to review.")
    else:
        st.write(f"Reviewing Job: `{job['job_id']}` — Current State: `{job['workflow_status']}`")
        pin = st.text_input("Teacher Review PIN (TEACHER_REVIEW_PIN)", type="password", value="teacher2026")
        comment = st.text_area("Teacher Review Comment", "Verified all RAG citations and answer keys.")
        col_a, col_r = st.columns(2)
        if col_a.button("Approve Package & Release to n8n"):
            r = requests.post(
                f"{BACKEND_URL}/api/study/jobs/{job['job_id']}/teacher-decision",
                json={"teacher_pin": pin, "decision": "approved", "comment": comment, "auto_trigger_n8n_email": True},
                timeout=15,
            )
            st.json(r.json())
        if col_r.button("Reject Package"):
            r = requests.post(
                f"{BACKEND_URL}/api/study/jobs/{job['job_id']}/teacher-decision",
                json={"teacher_pin": pin, "decision": "rejected", "comment": comment},
                timeout=15,
            )
            st.json(r.json())
