import os
import re
from contextlib import asynccontextmanager
from pathlib import Path
from uuid import uuid4

from fastapi import Depends, FastAPI, File, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.orm import Session
import httpx
from pypdf import PdfReader

from .database import Base, engine, get_db
from .models import ChatMessage, Document, DocumentChunk
from .schemas import (
    ChatMessageCreate,
    ChatMessageResponse,
    DocumentChatRequest,
    DocumentChatResponse,
    DocumentResponse,
)


MAX_PDF_SIZE = 25 * 1024 * 1024
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", "./uploads")).resolve()
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:3b")
CHUNK_SIZE = 1800
CHUNK_OVERLAP = 250


def extract_pdf_text(file_path: Path) -> str:
    reader = PdfReader(str(file_path))
    pages = []
    for page in reader.pages:
        text = page.extract_text() or ""
        if text.strip():
            pages.append(text.strip())
    return "\n\n".join(pages)


def split_text(text: str) -> list[str]:
    normalized = re.sub(r"\s+", " ", text).strip()
    if not normalized:
        return []

    chunks = []
    start = 0
    while start < len(normalized):
        end = min(start + CHUNK_SIZE, len(normalized))
        chunks.append(normalized[start:end])
        if end == len(normalized):
            break
        start = end - CHUNK_OVERLAP
    return chunks


def retrieve_chunks(db: Session, document_id: str, question: str, limit: int = 5) -> list[str]:
    chunks = db.scalars(
        select(DocumentChunk)
        .where(DocumentChunk.document_id == document_id)
        .order_by(DocumentChunk.chunk_index.asc())
    ).all()
    if not chunks:
        return []

    question_terms = set(re.findall(r"[a-zA-Z0-9]+", question.lower()))
    scored = []
    for chunk in chunks:
        words = set(re.findall(r"[a-zA-Z0-9]+", chunk.content.lower()))
        score = len(question_terms.intersection(words))
        scored.append((score, chunk.chunk_index, chunk.content))

    scored.sort(key=lambda item: (-item[0], item[1]))
    selected = [content for score, _, content in scored[:limit] if score > 0]
    if not selected:
        selected = [content for _, _, content in scored[:limit]]
    return selected


@asynccontextmanager
async def lifespan(_: FastAPI):
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="AI PDF Intelligence API",
    description="FastAPI and SQLite backend for PDF library and chat history.",
    version="1.0.0",
    lifespan=lifespan,
)

cors_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok", "database": "sqlite"}


@app.post(
    "/api/documents",
    response_model=DocumentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    if file.content_type != "application/pdf":
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Only PDF files are supported.",
        )

    document_id = str(uuid4())
    stored_name = f"{document_id}.pdf"
    file_path = UPLOAD_DIR / stored_name
    total_size = 0
    has_pdf_signature = False

    try:
        with file_path.open("wb") as destination:
            while chunk := await file.read(1024 * 1024):
                if not has_pdf_signature:
                    has_pdf_signature = chunk.startswith(b"%PDF-")
                total_size += len(chunk)
                if total_size > MAX_PDF_SIZE:
                    raise HTTPException(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        detail="PDF must be 25 MB or smaller.",
                    )
                destination.write(chunk)
    except Exception:
        file_path.unlink(missing_ok=True)
        raise

    if not has_pdf_signature:
        file_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded file is not a valid PDF.",
        )

    document = Document(
        id=document_id,
        original_name=file.filename or "document.pdf",
        stored_name=stored_name,
        content_type="application/pdf",
        size_bytes=total_size,
    )
    db.add(document)
    db.flush()

    try:
        extracted_text = extract_pdf_text(file_path)
    except Exception:
        extracted_text = ""

    for index, chunk_text in enumerate(split_text(extracted_text)):
        db.add(
            DocumentChunk(
                document_id=document_id,
                chunk_index=index,
                content=chunk_text,
            )
        )

    try:
        db.commit()
        db.refresh(document)
    except Exception:
        db.rollback()
        file_path.unlink(missing_ok=True)
        raise

    return document


@app.get("/api/documents", response_model=list[DocumentResponse])
def list_documents(db: Session = Depends(get_db)):
    documents = db.scalars(
        select(Document).order_by(Document.uploaded_at.desc())
    ).all()
    return documents


@app.get("/api/documents/{document_id}", response_model=DocumentResponse)
def get_document(document_id: str, db: Session = Depends(get_db)):
    document = db.get(Document, document_id)
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    return document


@app.delete("/api/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(document_id: str, db: Session = Depends(get_db)):
    document = db.get(Document, document_id)
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found.")

    file_path = UPLOAD_DIR / document.stored_name
    db.delete(document)
    db.commit()
    file_path.unlink(missing_ok=True)
    return None


@app.post(
    "/api/documents/{document_id}/messages",
    response_model=ChatMessageResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_chat_message(
    document_id: str,
    message: ChatMessageCreate,
    db: Session = Depends(get_db),
):
    if db.get(Document, document_id) is None:
        raise HTTPException(status_code=404, detail="Document not found.")

    chat_message = ChatMessage(
        document_id=document_id,
        role=message.role,
        content=message.content.strip(),
    )
    db.add(chat_message)
    db.commit()
    db.refresh(chat_message)
    return chat_message


@app.get(
    "/api/documents/{document_id}/messages",
    response_model=list[ChatMessageResponse],
)
def list_chat_messages(document_id: str, db: Session = Depends(get_db)):
    if db.get(Document, document_id) is None:
        raise HTTPException(status_code=404, detail="Document not found.")

    messages = db.scalars(
        select(ChatMessage)
        .where(ChatMessage.document_id == document_id)
        .order_by(ChatMessage.created_at.asc())
    ).all()
    return messages


@app.post(
    "/api/documents/{document_id}/chat",
    response_model=DocumentChatResponse,
)
def chat_with_document(
    document_id: str,
    request: DocumentChatRequest,
    db: Session = Depends(get_db),
):
    document = db.get(Document, document_id)
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found.")

    relevant_chunks = retrieve_chunks(db, document_id, request.question)
    context = "\n\n".join(relevant_chunks)
    system_prompt = (
        "You are a document intelligence assistant. Answer only from the supplied "
        "document context. If the answer is not present, clearly say that it is not "
        "present in the document. Cite the relevant section in a concise way.\n\n"
        "Format every answer for readability:\n"
        "- Start with a short direct summary.\n"
        "- Use clear Markdown headings when there are multiple ideas.\n"
        "- Use bullet points for lists and numbered steps for procedures.\n"
        "- Keep paragraphs short and bold important terms.\n"
        "- Do not return one dense paragraph."
    )
    if context:
        system_prompt += f"\n\nDOCUMENT CONTEXT:\n{context}"

    try:
        response = httpx.post(
            f"{OLLAMA_URL}/api/chat",
            json={
                "model": OLLAMA_MODEL,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": request.question.strip()},
                ],
                "stream": False,
            },
            timeout=120.0,
        )
        response.raise_for_status()
        answer = response.json().get("message", {}).get("content", "").strip()
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not reach the local Ollama model: {exc}",
        ) from exc

    if not answer:
        raise HTTPException(
            status_code=502,
            detail="The local Ollama model returned an empty answer.",
        )

    user_message = ChatMessage(
        document_id=document_id,
        role="user",
        content=request.question.strip(),
    )
    assistant_message = ChatMessage(
        document_id=document_id,
        role="assistant",
        content=answer,
    )
    db.add_all([user_message, assistant_message])
    db.commit()

    return DocumentChatResponse(answer=answer)
