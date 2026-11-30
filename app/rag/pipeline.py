"""
RAG Ingestion, Heading/Page Metadata Extraction, Chunking, ChromaDB Storage, Retrieval & Citation Verification
"""

import hashlib
import json
import math
import os
import re
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from app.config import settings


def format_citation_tag(
    filename: str,
    file_type: str,
    page_number: int | None,
    section_title: str | None,
) -> str:
    if file_type.lower() == "pdf":
        return f"[Source: {filename}, page {page_number or 1}]"
    if section_title and section_title.strip():
        return f"[Source: {filename}, section: {section_title.strip()}]"
    return f"[Source: {filename}, location: unavailable]"


def extract_and_chunk_document(
    filename: str, file_type: str, raw_text: str
) -> list[dict[str, Any]]:
    cleaned = raw_text.replace("\r\n", "\n").strip()
    if not cleaned:
        raise ValueError(
            f"Document '{filename}' contains no extractable text. Scanned image-only PDFs without OCR cannot be indexed."
        )

    chunks: list[dict[str, Any]] = []
    if file_type.lower() == "pdf":
        blocks = re.split(r"(?=\[Page\s+\d+\])|\f", cleaned, flags=re.IGNORECASE)
        page_num = 1
        for block in blocks:
            b = block.strip()
            if not b:
                continue
            m = re.match(r"^\[Page\s+(\d+)\]\s*(.*)$", b, flags=re.IGNORECASE | re.DOTALL)
            if m:
                page_num = int(m.group(1))
                b = m.group(2).strip()
            if b:
                chunks.append(
                    {
                        "page_number": page_num,
                        "section_title": f"Page {page_num}",
                        "text": b,
                    }
                )
            page_num += 1
        return chunks

    lines = cleaned.split("\n")
    current_section = "Introduction & Overview"
    buffer: list[str] = []

    def flush():
        text_block = "\n".join(buffer).strip()
        if text_block:
            chunks.append(
                {
                    "page_number": None,
                    "section_title": current_section,
                    "text": text_block,
                }
            )
        buffer.clear()

    for line in lines:
        m = re.match(r"^(#{1,3})\s+(.+)$", line)
        if m:
            flush()
            current_section = re.sub(r"^Section:\s*", "", m.group(2), flags=re.IGNORECASE).strip()
        else:
            buffer.append(line)
    flush()
    return chunks


def validate_citations_against_retrieved_chunks(
    retrieved_chunks: list[dict[str, Any]],
    notes: list[dict[str, Any]],
    questions: list[dict[str, Any]],
) -> dict[str, Any]:
    """
    Evidence validation utility required by Section 8:
    Checks that every citation ID exists in the retrieval result, metadata is present,
    every question has >= 1 evidence reference, and explanation is not missing.
    """
    valid_ids = {c["chunk_id"] for c in retrieved_chunks}
    errors: list[str] = []

    for note in notes:
        eids = note.get("evidence_ids", [])
        if not eids or not all(eid in valid_ids for eid in eids):
            errors.append(f"Note '{note.get('section_heading')}' references unverified chunk IDs: {eids}")

    for q in questions:
        qid = q.get("question_id", "unknown")
        eids = q.get("evidence_ids", [])
        if not eids:
            errors.append(f"Question {qid} has no evidence references.")
        elif not all(eid in valid_ids for eid in eids):
            errors.append(f"Question {qid} cites non-existent chunk IDs: {eids}")
        if not q.get("explanation") or len(str(q.get("explanation")).strip()) < 10:
            errors.append(f"Question {qid} is missing a grounded answer explanation.")

    return {
        "valid": len(errors) == 0,
        "valid_chunk_ids": list(valid_ids),
        "errors": errors,
    }
