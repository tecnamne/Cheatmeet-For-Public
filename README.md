# AI Interview Copilot Demo

Public demo of an AI interview assistant with a Next.js frontend and a FastAPI backend.

The repository is prepared for portfolio/public review: no production credentials, private server IPs, deployment keys, or company-specific references are included.

## Structure

- `frontend/` - Next.js client application.
- `backend/` - FastAPI backend API.

## Local setup

### Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload
```

### Frontend

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Environment

Use `.env.example` files as templates. Real provider keys are intentionally omitted.

## Notes

- External AI, voice, email, analytics, OAuth, and monitoring providers are configured through environment variables.
- Demo domains and reserved example IPs are placeholders and must be replaced for production deployment.
- Migration/deployment artifacts from the private environment were removed from this public snapshot.
