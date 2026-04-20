# StudyHub RAG Setup Guide

## What is RAG?

**RAG = Retrieval-Augmented Generation**

Instead of using a general AI that might hallucinate aviation facts, this setup:

1. **Indexes your reference books** (Jeppesen, EASA, Titterton, BL Theraja, etc.) into a searchable database
2. **Finds relevant passages** when you ask a question
3. **Generates grounded answers** that cite specific book chapters/pages

Everything runs **locally on your computer** — no API keys, no costs, no internet needed after setup.

---

## One-Time Setup (5 minutes)

### Step 1: Install Ollama

Download from **https://ollama.com/download**

Install the package. Ollama will run automatically in the background on `localhost:11434`.

### Step 2: Pull the AI models

Open a terminal/command prompt and run:

```bash
ollama pull nomic-embed-text
```
*(137 MB — creates the "search index" for your books)*

```bash
ollama pull llama3.2
```
*(2 GB — answers your questions using the book content)*

That's it. Verify with:

```bash
ollama list
```

You should see both models listed.

### Step 3: Open RAG Setup page in StudyHub

1. Start the StudyHub server and client (as usual)
2. In the app, go to **Ask (Chat) → Database icon** in header
3. You'll see the RAG Setup page showing green checkmarks for Ollama, embedding model, and LLM

---

## Using RAG

### Upload your reference books

1. Go to **Library** page (or `/library`)
2. Select a module (e.g., "M3: Electrical Fundamentals")
3. Upload the PDF (e.g., EASA Module 3 textbook)
4. **Indexing starts automatically** in the background
5. Check progress in the RAG Setup page

Indexing takes ~30 seconds per 100 pages. A 500-page book = ~3 minutes.

### Ask questions (RAG-powered chat)

1. Go to **Ask** tab
2. Optionally select a module to limit search to that module's books
3. Type your doubt, e.g. "What is Ohm's Law?"
4. The system:
   - Finds the most relevant passages from your uploaded books
   - Generates an answer grounded in those passages
   - Shows citations: `[1] EASA Module 3 · Ch. 3 · p. 42`

### Generate study notes

Same `/api/rag/notes` endpoint — uses your books to create concise notes.

### Generate MCQs from your books

`/api/rag/mcqs` — creates DGCA-style questions based on actual content from your uploaded reference books.

---

## Recommended Books to Upload

### For B1 Electrical/Electronics (Modules 3, 4, 5)
- EASA Module 3 (Electrical Fundamentals)
- BL Theraja Volume 1 & 2
- VK Mehta (Principles of Electronics)
- Mike Tooley (Aircraft Digital Electronic)

### For B1 Materials & Maintenance (Modules 6, 7)
- EASA Module 6 & 7
- Titterton (Aircraft Materials)
- CAIP (Civil Aircraft Inspection Procedures)
- Shop Theory

### For Gas Turbine & Propulsion (Modules 14, 15)
- EASA Module 15
- Rolls Royce "The Jet Engine"
- Treager (Aircraft Gas Turbine Technology)
- Jeppesen Powerplant

### For Aviation Legislation (Module 10)
- CAR 66, CAR 145, CAR M PDFs
- DGCA Acts & Rules

### For Human Factors (Module 9)
- EASA Module 9
- CAP 715
- ICAO Doc 9683 / 9824

---

## Troubleshooting

### "Cannot reach Ollama"
- Make sure Ollama is running: open Terminal, run `ollama list`
- Check port: `curl http://localhost:11434/api/tags` should return JSON
- On Windows: check Task Manager for `ollama.exe`

### "Indexing failed: PDF has no extractable text"
- The PDF is probably scanned (image-based)
- You need an OCR'd version of the PDF

### Answers are too short / irrelevant
- Make sure you've uploaded the actual reference books
- Try being more specific in your question
- Select the right module in the module selector

### Want to use a bigger/smaller model?
Edit `server/.env`:
```
OLLAMA_GEN_MODEL=qwen2.5:7b   # better quality, 4GB
OLLAMA_GEN_MODEL=phi3          # smaller, 2GB, faster
OLLAMA_GEN_MODEL=mistral       # good alternative
```

Then `ollama pull <model>` and restart the server.

---

## How much RAM / Disk do I need?

| Component | Size |
|-----------|------|
| Ollama | ~50 MB |
| nomic-embed-text | 137 MB |
| llama3.2 | 2 GB |
| **Total disk** | **~2.2 GB** |
| **RAM while running** | **4-8 GB** |

For a bigger/better model like `llama3.1:8b` or `qwen2.5:7b`, you'll need ~8 GB RAM.

---

## API Endpoints

All RAG endpoints are under `/api/rag/`:

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/rag/health` | Check Ollama status + model availability |
| POST | `/api/rag/index/:pdfId` | Manually trigger indexing for a PDF |
| GET | `/api/rag/status/:pdfId` | Check indexing progress |
| GET | `/api/rag/stats` | Overall RAG stats |
| POST | `/api/rag/ask` | Ask a question (with citations) |
| POST | `/api/rag/search` | Search chunks only (no AI generation) |
| POST | `/api/rag/notes` | Generate study notes on a topic |
| POST | `/api/rag/mcqs` | Generate MCQs from book content |
| DELETE | `/api/rag/index/:pdfId` | Remove indexed chunks for a PDF |

The existing `/api/chat` endpoint now uses RAG automatically.
