"""
Application Configuration & Environment Validation
Supports local-first Ollama + SentenceTransformers + ChromaDB + SQLite as well as configurable API providers.
"""

import os
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()


class AppConfig(BaseModel):
    app_env: str = os.getenv("APP_ENV", "development")
    app_host: str = os.getenv("APP_HOST", "127.0.0.1")
    app_port: int = int(os.getenv("APP_PORT", "8000"))

    llm_provider: str = os.getenv("LLM_PROVIDER", "ollama")
    llm_model: str = os.getenv("LLM_MODEL", "llama3.1")
    llm_base_url: str = os.getenv("LLM_BASE_URL", "http://localhost:11434")
    llm_api_key: str = os.getenv("LLM_API_KEY", os.getenv("GEMINI_API_KEY", ""))

    embedding_provider: str = os.getenv("EMBEDDING_PROVIDER", "sentence_transformers")
    embedding_model: str = os.getenv("EMBEDDING_MODEL", "all-MiniLM-L6-v2")

    vector_store: str = os.getenv("VECTOR_STORE", "chroma")
    chroma_path: str = os.getenv("CHROMA_PATH", "./data/chroma")
    upload_dir: str = os.getenv("UPLOAD_DIR", "./data/uploads")
    top_k: int = int(os.getenv("TOP_K", "5"))
    similarity_threshold: float = float(os.getenv("SIMILARITY_THRESHOLD", "0.35"))

    a2a_specialist_url: str = os.getenv("A2A_SPECIALIST_URL", "http://127.0.0.1:9000")
    a2a_timeout_seconds: int = int(os.getenv("A2A_TIMEOUT_SECONDS", "20"))

    teacher_review_pin: str = os.getenv("TEACHER_REVIEW_PIN", "teacher2026")
    n8n_webhook_url: str = os.getenv("N8N_WEBHOOK_URL", "")
    n8n_webhook_secret: str = os.getenv("N8N_WEBHOOK_SECRET", "n8n-demo-secret-2026")

    smtp_host: str = os.getenv("SMTP_HOST", "")
    smtp_port: int = int(os.getenv("SMTP_PORT", "587"))
    smtp_username: str = os.getenv("SMTP_USERNAME", "")
    smtp_password: str = os.getenv("SMTP_PASSWORD", "")
    smtp_from_email: str = os.getenv("SMTP_FROM_EMAIL", "scholargraph-noreply@university.edu")
    test_inbox_email: str = os.getenv("TEST_INBOX_EMAIL", "student-test-inbox@university.edu")

    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./data/app.db")


settings = AppConfig()
