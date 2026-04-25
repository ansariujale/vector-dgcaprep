const { Pool } = require('pg');

function env(name) {
  const v = process.env[name];
  return v != null ? String(v).trim() : '';
}

function isPgConfigured() {
  return !!env('SUPABASE_DB_URL');
}

let pool = null;

function getPgPool() {
  if (pool) return pool;
  const connectionString = env('SUPABASE_DB_URL');
  pool = new Pool({ connectionString, max: 5 });
  return pool;
}

function tbl(name) {
  return `rag_${name}`;
}

async function initPgVectorSchema() {
  if (!isPgConfigured()) return { ok: false, reason: 'SUPABASE_DB_URL not set' };
  const p = getPgPool();
  const client = await p.connect();
  try {
    await client.query('CREATE EXTENSION IF NOT EXISTS vector;');

    await client.query(`
      CREATE TABLE IF NOT EXISTS ${tbl('documents')} (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL,
        module_id text,
        title text,
        original_filename text,
        r2_bucket text NOT NULL,
        r2_key text NOT NULL,
        sha256 text,
        size_bytes bigint,
        page_count integer,
        ocr_required boolean DEFAULT false,
        status text DEFAULT 'queued',
        error text,
        created_at timestamptz DEFAULT now(),
        updated_at timestamptz DEFAULT now()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS ${tbl('document_pages')} (
        id bigserial PRIMARY KEY,
        document_id uuid NOT NULL REFERENCES ${tbl('documents')}(id) ON DELETE CASCADE,
        page_number integer NOT NULL,
        source text DEFAULT 'pdf-parse',
        text text DEFAULT '',
        created_at timestamptz DEFAULT now(),
        UNIQUE(document_id, page_number)
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS ${tbl('document_chunks')} (
        id uuid PRIMARY KEY,
        document_id uuid NOT NULL REFERENCES ${tbl('documents')}(id) ON DELETE CASCADE,
        user_id uuid NOT NULL,
        module_id text,
        chunk_index integer NOT NULL,
        page_start integer,
        page_end integer,
        section_title text,
        text text NOT NULL,
        char_count integer NOT NULL,
        created_at timestamptz DEFAULT now(),
        UNIQUE(document_id, chunk_index)
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS ${tbl('document_embeddings')} (
        chunk_id uuid PRIMARY KEY REFERENCES ${tbl('document_chunks')}(id) ON DELETE CASCADE,
        embedding vector(1536) NOT NULL,
        embedding_model text NOT NULL,
        created_at timestamptz DEFAULT now()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS ${tbl('jobs')} (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL,
        document_id uuid REFERENCES ${tbl('documents')}(id) ON DELETE CASCADE,
        type text NOT NULL,
        status text DEFAULT 'queued',
        progress integer DEFAULT 0,
        stage text DEFAULT '',
        error text,
        created_at timestamptz DEFAULT now(),
        updated_at timestamptz DEFAULT now()
      );
    `);

    await client.query(`CREATE INDEX IF NOT EXISTS idx_rag_documents_user ON ${tbl('documents')}(user_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_rag_chunks_doc ON ${tbl('document_chunks')}(document_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_rag_chunks_user ON ${tbl('document_chunks')}(user_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_rag_jobs_doc ON ${tbl('jobs')}(document_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_rag_jobs_user ON ${tbl('jobs')}(user_id);`);

    return { ok: true };
  } finally {
    client.release();
  }
}

async function replaceDocument({ id, userId, moduleId, title, originalFilename, r2Bucket, r2Key, sha256, sizeBytes, pageCount, ocrRequired, status, error }) {
  const p = getPgPool();
  await p.query(`DELETE FROM ${tbl('documents')} WHERE id = $1`, [id]);
  await p.query(
    `INSERT INTO ${tbl('documents')} (
      id, user_id, module_id, title, original_filename, r2_bucket, r2_key, sha256, size_bytes, page_count, ocr_required, status, error
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
    [
      id,
      userId,
      moduleId || null,
      title || null,
      originalFilename || null,
      r2Bucket || '',
      r2Key || '',
      sha256 || null,
      sizeBytes != null ? Number(sizeBytes) : null,
      pageCount != null ? Number(pageCount) : null,
      !!ocrRequired,
      status || 'queued',
      error || null,
    ]
  );
}

async function insertChunk({ id, documentId, userId, moduleId, chunkIndex, pageStart, pageEnd, sectionTitle, text, charCount }) {
  const p = getPgPool();
  await p.query(
    `INSERT INTO ${tbl('document_chunks')} (
      id, document_id, user_id, module_id, chunk_index, page_start, page_end, section_title, text, char_count
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      id,
      documentId,
      userId,
      moduleId || null,
      Number(chunkIndex),
      pageStart != null ? Number(pageStart) : null,
      pageEnd != null ? Number(pageEnd) : null,
      sectionTitle || null,
      text,
      Number(charCount != null ? charCount : (text ? String(text).length : 0)),
    ]
  );
}

async function insertEmbedding({ chunkId, embeddingVectorText, embeddingModel }) {
  const p = getPgPool();
  await p.query(
    `INSERT INTO ${tbl('document_embeddings')} (chunk_id, embedding, embedding_model)
     VALUES ($1, $2::vector, $3)`,
    [chunkId, embeddingVectorText, embeddingModel]
  );
}

async function querySimilarChunks({ userId, embeddingVectorText, topK = 12, moduleId = null, documentId = null }) {
  const p = getPgPool();
  const params = [embeddingVectorText, userId];
  let where = 'c.user_id = $2';
  if (moduleId) {
    params.push(moduleId);
    where += ` AND c.module_id = $${params.length}`;
  }
  if (documentId) {
    params.push(documentId);
    where += ` AND c.document_id = $${params.length}`;
  }
  params.push(Number(topK));
  const limitIdx = params.length;
  const { rows } = await p.query(
    `SELECT
       c.id AS chunk_id,
       c.document_id,
       c.module_id,
       c.page_start,
       c.page_end,
       c.section_title,
       c.text,
       (e.embedding <=> $1::vector) AS distance
     FROM ${tbl('document_embeddings')} e
     JOIN ${tbl('document_chunks')} c ON c.id = e.chunk_id
     WHERE ${where}
     ORDER BY e.embedding <=> $1::vector
     LIMIT $${limitIdx}`,
    params
  );
  return rows;
}

module.exports = {
  isPgConfigured,
  getPgPool,
  initPgVectorSchema,
  replaceDocument,
  insertChunk,
  insertEmbedding,
  querySimilarChunks,
};
