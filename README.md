# KrishiGuide

KrishiGuide is a student project for exploring farming questions, crop planning tools and consultations. The React interface calls a Python FastAPI backend. The repository includes sample passages for demonstrations. A sample’s filename and page label describe the project record. Uploaded files use the text and page numbers extracted from the file.

## Run on Windows

From the project root, start the frontend in Command Prompt.

```cmd
npm ci
npm run dev
```

Open a second Command Prompt at the project root and start the backend.

```cmd
cd backend
py -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
set "ENVIRONMENT=development"
set "DATABASE_URL=sqlite+aiosqlite:///./agriai-local.db"
.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Open `http://localhost:5173`. Keep both terminals open. The first run needs access to the embedding model. Open `http://localhost:5173/api/ready` to check the connection to the backend and database.

## Demo workflows

- Ask which airtight bags the grain-storage passage mentions. Try the same question in English, Telugu or Hindi. The project’s vocabulary list helps search English passages using familiar Telugu and Hindi farming terms. Excerpts retain their original language.
- Ask a question outside the indexed material. When the best match falls below the relevance threshold, the assistant explains that it lacks evidence.
- Open the document library to read public sample excerpts. Register a farmer account to upload a private document. When processing completes, preview the passages and download a PDF of the summary excerpts.
- Use a signed-in account to save a consultation and add follow-ups. The guest role switcher opens local demos. Weather and prices in the dashboard are sample values.
- Use the pest checker to describe observed symptoms. It can suggest a possible match or ask for more information. The fertilizer and irrigation pages illustrate calculations based on the inputs entered.

## How search works

The backend encodes each passage and question with all-MiniLM-L6-v2, a 384-dimensional sentence embedding model. Search can combine vector similarity with keyword ranking. Local SQLite stores embeddings as JSON. PostgreSQL supports pgvector, and Qdrant is an optional fallback. The app can display stored excerpts independently of a generation service. Administrator benchmarks report results on a small set of project questions.

For a separately hosted frontend, set its build-time `VITE_API_URL` to the owner’s public backend URL ending in `/api`. Configure that backend’s `CORS_ORIGINS` for the frontend origin. A production backend requires a unique private signing key. Deploying the frontend alone runs the interface. Document search, uploads, and accounts also require a reachable backend.
