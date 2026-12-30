# FastAPI + SQLite backend

## Setup

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
uvicorn app.main:app --reload
```

The API runs at `http://localhost:8000`; interactive docs are at
`http://localhost:8000/docs`.

## Data

- SQLite database: `backend/pdf_intelligence.db`
- Uploaded PDFs: `backend/uploads/`
- Database tables: `documents` and `chat_messages`

Set `DATABASE_URL`, `UPLOAD_DIR`, or `CORS_ORIGINS` in the environment to override
defaults.

## API

- `GET /health`
- `POST /api/documents` — upload a PDF
- `GET /api/documents`
- `GET /api/documents/{id}`
- `DELETE /api/documents/{id}`
- `POST /api/documents/{id}/messages`
- `GET /api/documents/{id}/messages`

Run tests with:

```powershell
python -m pytest
```
