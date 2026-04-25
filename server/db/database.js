const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '..', 'data', 'studyhub.db');

// Ensure data directory exists
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);

// Performance optimizations
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Run migrations
db.exec(`
  CREATE TABLE IF NOT EXISTS content (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    subject TEXT DEFAULT 'General',
    content TEXT,
    notes TEXT,
    source TEXT DEFAULT 'manual',
    pdf_id INTEGER,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS user_likes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    card_id INTEGER NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(card_id)
  );

  CREATE TABLE IF NOT EXISTS user_saves (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    card_id INTEGER NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(card_id)
  );

  CREATE TABLE IF NOT EXISTS pdfs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    original_name TEXT NOT NULL,
    filename TEXT NOT NULL,
    filepath TEXT NOT NULL,
    size INTEGER DEFAULT 0,
    subject TEXT DEFAULT 'General',
    module_id TEXT,
    is_merged INTEGER DEFAULT 0,
    source_count INTEGER DEFAULT 1,
    source_names TEXT,
    total_pages INTEGER DEFAULT 0,
    reading_progress INTEGER DEFAULT 0,
    source_url TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS modules (
    id TEXT PRIMARY KEY,
    number INTEGER NOT NULL,
    name TEXT NOT NULL,
    short TEXT NOT NULL,
    category TEXT,
    core_books TEXT,
    reference_books TEXT,
    question_count TEXT,
    exam_duration TEXT,
    roadmap_notes TEXT,
    status TEXT DEFAULT 'not_started',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS topics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    module_id TEXT NOT NULL,
    source TEXT,
    importance TEXT DEFAULT 'low',
    questions_b1 INTEGER DEFAULT 0,
    knowledge_level TEXT,
    status TEXT DEFAULT 'not_started',
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (module_id) REFERENCES modules(id)
  );

  CREATE TABLE IF NOT EXISTS reference_books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author TEXT,
    module_ids TEXT,
    topics TEXT,
    description TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS quiz_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    topic TEXT NOT NULL,
    subject TEXT,
    difficulty TEXT DEFAULT 'medium',
    total_questions INTEGER NOT NULL,
    correct_answers INTEGER NOT NULL,
    percentage INTEGER NOT NULL,
    time_taken INTEGER DEFAULT 0,
    questions_json TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS quiz_mistakes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id INTEGER,
    quiz_topic TEXT NOT NULL,
    question TEXT NOT NULL,
    options TEXT NOT NULL,
    correct INTEGER NOT NULL,
    selected INTEGER NOT NULL,
    explanation TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (quiz_id) REFERENCES quiz_results(id)
  );

  CREATE TABLE IF NOT EXISTS study_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    duration INTEGER NOT NULL,
    page TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS exam_papers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    year INTEGER,
    month TEXT,
    module_id TEXT,
    subject TEXT,
    questions_json TEXT,
    source TEXT DEFAULT 'uploaded',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS question_bank (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    module_id TEXT NOT NULL,
    sub_module TEXT,
    question TEXT NOT NULL,
    option_a TEXT NOT NULL,
    option_b TEXT NOT NULL,
    option_c TEXT NOT NULL,
    option_d TEXT,
    correct_option TEXT NOT NULL,
    explanation TEXT,
    year INTEGER,
    session TEXT,
    source TEXT DEFAULT 'dgca',
    difficulty TEXT DEFAULT 'medium',
    category TEXT DEFAULT 'B1',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS study_materials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    module_id TEXT NOT NULL,
    title TEXT NOT NULL,
    type TEXT DEFAULT 'notes',
    content TEXT,
    file_path TEXT,
    source TEXT,
    author TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_qbank_module ON question_bank(module_id);
  CREATE INDEX IF NOT EXISTS idx_qbank_source ON question_bank(source);
  CREATE INDEX IF NOT EXISTS idx_study_module ON study_materials(module_id);

  CREATE TABLE IF NOT EXISTS flashcards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    front TEXT NOT NULL,
    back TEXT NOT NULL,
    module_id TEXT,
    topic TEXT,
    source TEXT DEFAULT 'manual',
    difficulty TEXT DEFAULT 'medium',
    times_reviewed INTEGER DEFAULT 0,
    last_reviewed TEXT,
    ease_factor REAL DEFAULT 2.5,
    next_review TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS feed_posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    content TEXT,
    image_path TEXT,
    post_type TEXT DEFAULT 'tip',
    subject TEXT,
    likes_count INTEGER DEFAULT 0,
    comments_count INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS post_comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (post_id) REFERENCES feed_posts(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    module_id TEXT,
    references_json TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  -- Indexes
  CREATE INDEX IF NOT EXISTS idx_chat_session ON chat_messages(session_id);
  CREATE INDEX IF NOT EXISTS idx_content_subject ON content(subject);
  CREATE INDEX IF NOT EXISTS idx_topics_module ON topics(module_id);
  CREATE INDEX IF NOT EXISTS idx_quiz_results_topic ON quiz_results(topic);
  CREATE INDEX IF NOT EXISTS idx_quiz_results_created ON quiz_results(created_at);
  CREATE INDEX IF NOT EXISTS idx_study_sessions_created ON study_sessions(created_at);
  CREATE INDEX IF NOT EXISTS idx_flashcards_next_review ON flashcards(next_review);
  CREATE INDEX IF NOT EXISTS idx_flashcards_module ON flashcards(module_id);
  CREATE INDEX IF NOT EXISTS idx_pdfs_module ON pdfs(module_id);

  -- AI Features tables
  CREATE TABLE IF NOT EXISTS study_plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_date TEXT,
    hours_per_day INTEGER DEFAULT 4,
    plan_json TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS mnemonics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    topic TEXT NOT NULL,
    fact TEXT,
    mnemonic TEXT NOT NULL,
    technique TEXT DEFAULT 'acronym',
    explanation TEXT,
    module_id TEXT,
    source TEXT DEFAULT 'ai',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS daily_quizzes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT UNIQUE,
    topics_json TEXT,
    questions_json TEXT,
    score INTEGER,
    total INTEGER,
    completed INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_mnemonics_topic ON mnemonics(topic);
  CREATE INDEX IF NOT EXISTS idx_daily_date ON daily_quizzes(date);
`);

// Add columns to existing tables (idempotent - wrap in try/catch)
try { db.prepare('ALTER TABLE content ADD COLUMN pdf_id INTEGER').run(); } catch {}
try { db.prepare('ALTER TABLE pdfs ADD COLUMN source_url TEXT').run(); } catch {}
try { db.prepare('ALTER TABLE pdfs ADD COLUMN user_id TEXT').run(); } catch {}
try { db.prepare('ALTER TABLE pdfs ADD COLUMN rag_document_id TEXT').run(); } catch {}
try { db.prepare('ALTER TABLE flashcards ADD COLUMN deleted_at TEXT').run(); } catch {}
try { db.prepare('ALTER TABLE content ADD COLUMN deleted_at TEXT').run(); } catch {}

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_content_pdf ON content(pdf_id);

  -- RAG: PDF chunks with embeddings
  CREATE TABLE IF NOT EXISTS pdf_chunks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pdf_id INTEGER NOT NULL,
    chunk_index INTEGER NOT NULL,
    text TEXT NOT NULL,
    embedding BLOB,
    page INTEGER,
    chapter TEXT,
    module_id TEXT,
    book_name TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (pdf_id) REFERENCES pdfs(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_chunks_pdf ON pdf_chunks(pdf_id);
  CREATE INDEX IF NOT EXISTS idx_chunks_module ON pdf_chunks(module_id);

  -- Track indexing status per PDF
  CREATE TABLE IF NOT EXISTS pdf_indexing_status (
    pdf_id INTEGER PRIMARY KEY,
    status TEXT DEFAULT 'pending',
    total_chunks INTEGER DEFAULT 0,
    indexed_chunks INTEGER DEFAULT 0,
    error TEXT,
    started_at TEXT,
    completed_at TEXT,
    FOREIGN KEY (pdf_id) REFERENCES pdfs(id) ON DELETE CASCADE
  );
`);

module.exports = db;
