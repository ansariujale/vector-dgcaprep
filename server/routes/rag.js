const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const crypto = require('crypto');
const db = require('../db/database');
const { isR2Configured, getObjectStream } = require('../services/r2');
const { isOpenAiConfigured, createEmbedding } = require('../services/openai');
const { chunkByChars, needsOcrHeuristic } = require('../services/chunking');
const { requireSupabaseUser } = require('../services/supabaseAuth');
const { isPgConfigured, replaceDocument, insertChunk, insertEmbedding, querySimilarChunks } = require('../db/pg');

function env(name) {
  const v = process.env[name];
  return v != null ? String(v).trim() : '';
}

function isSupabaseRestConfigured() {
  return !!(env('SUPABASE_URL') && env('SUPABASE_SERVICE_ROLE_KEY'));
}

function supabaseHeaders() {
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
  };
}

async function supabaseInsert(table, rows) {
  const base = env('SUPABASE_URL').replace(/\/+$/, '');
  const url = `${base}/rest/v1/${encodeURIComponent(table)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { ...supabaseHeaders(), Prefer: 'return=representation' },
    body: JSON.stringify(rows),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`Supabase insert failed (${res.status}): ${JSON.stringify(json)}`);
  return json;
}

function readPdfRow(pdfId) {
  const id = Number(pdfId);
  if (!Number.isFinite(id)) return null;
  return db.prepare('SELECT id, original_name, filename, filepath, module_id, source_url, total_pages, user_id, rag_document_id FROM pdfs WHERE id = ?').get(id);
}

function upsertIndexStatus(pdfId, patch) {
  const base = db.prepare('SELECT pdf_id FROM pdf_indexing_status WHERE pdf_id = ?').get(pdfId);
  if (!base) {
    db.prepare(`
      INSERT INTO pdf_indexing_status (pdf_id, status, total_chunks, indexed_chunks, error, started_at, completed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      pdfId,
      patch.status || 'pending',
      patch.total_chunks || 0,
      patch.indexed_chunks || 0,
      patch.error || null,
      patch.started_at || null,
      patch.completed_at || null
    );
    return;
  }
  const cur = db.prepare('SELECT * FROM pdf_indexing_status WHERE pdf_id = ?').get(pdfId) || {};
  db.prepare(`
    UPDATE pdf_indexing_status
    SET status = ?, total_chunks = ?, indexed_chunks = ?, error = ?, started_at = ?, completed_at = ?
    WHERE pdf_id = ?
  `).run(
    patch.status != null ? patch.status : cur.status,
    patch.total_chunks != null ? patch.total_chunks : cur.total_chunks,
    patch.indexed_chunks != null ? patch.indexed_chunks : cur.indexed_chunks,
    patch.error != null ? patch.error : cur.error,
    patch.started_at != null ? patch.started_at : cur.started_at,
    patch.completed_at != null ? patch.completed_at : cur.completed_at,
    pdfId
  );
}

router.get('/health', (req, res) => {
  const openaiOk = isOpenAiConfigured();
  const r2Ok = isR2Configured();
  const supabaseOk = isSupabaseRestConfigured();
  const enabled = openaiOk;
  const genOk = !!env('ANTHROPIC_API_KEY') || openaiOk;
  res.json({
    ok: true,
    enabled,
    provider: 'openai',
    storage: { r2: r2Ok },
    supabase: { ok: supabaseOk },
    ollama: {
      ok: enabled,
      hasEmbed: enabled,
      hasGen: genOk,
    },
    requiredModels: {
      embedding: 'text-embedding-ada-002',
      generation: 'claude',
    },
    notes: enabled ? '' : 'Set OPENAI_API_KEY to enable embeddings.',
  });
});

router.get('/status/:pdfId', requireSupabaseUser(), (req, res) => {
  const id = Number(req.params?.pdfId);
  if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid id' });
  const pdf = readPdfRow(id);
  if (!pdf) return res.json({ pdf_id: id, status: 'not_indexed', total_chunks: 0, indexed_chunks: 0 });
  if (String(pdf.user_id || '') !== String(req.user.id)) return res.json({ pdf_id: id, status: 'not_indexed', total_chunks: 0, indexed_chunks: 0 });
  const row = db.prepare('SELECT * FROM pdf_indexing_status WHERE pdf_id = ?').get(id);
  if (!row) return res.json({ pdf_id: id, status: 'not_indexed', total_chunks: 0, indexed_chunks: 0 });
  res.json(row);
});

router.get('/', (req, res) => {
  res.json({ ok: true, enabled: isOpenAiConfigured() });
});

router.post('/index/:pdfId', requireSupabaseUser(), async (req, res) => {
  const id = Number(req.params?.pdfId);
  if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid id' });
  const pdf = readPdfRow(id);
  if (!pdf) return res.status(404).json({ error: 'PDF not found' });
  if (String(pdf.user_id || '') !== String(req.user.id)) return res.status(404).json({ error: 'PDF not found' });
  if (!isOpenAiConfigured()) return res.status(400).json({ error: 'OPENAI_API_KEY is not configured' });

  const startedAt = new Date().toISOString();
  upsertIndexStatus(id, { status: 'indexing', total_chunks: 0, indexed_chunks: 0, error: null, started_at: startedAt, completed_at: null });
  res.json({ ok: true, status: 'indexing' });

  setTimeout(async () => {
    try {
      db.prepare('DELETE FROM pdf_chunks WHERE pdf_id = ?').run(id);

      let buffer = null;
      const src = pdf.source_url ? String(pdf.source_url) : '';
      if (src.startsWith('r2://') && isR2Configured()) {
        const parts = src.replace('r2://', '').split('/');
        parts.shift();
        const key = parts.join('/');
        const body = await getObjectStream({ key });
        if (!body) throw new Error('PDF missing in R2');
        buffer = await new Promise((resolve, reject) => {
          const chunks = [];
          body.on('data', (d) => chunks.push(Buffer.from(d)));
          body.on('error', reject);
          body.on('end', () => resolve(Buffer.concat(chunks)));
        });
      } else {
        const p = pdf.filepath || path.join(__dirname, '..', 'data', 'uploads', pdf.filename);
        buffer = fs.readFileSync(p);
      }

      const parsed = await pdfParse(buffer);
      const text = String(parsed?.text || '');
      const pageCount = Number(parsed?.numpages || pdf.total_pages || 0) || 0;

      if (needsOcrHeuristic(text, pageCount)) {
        upsertIndexStatus(id, {
          status: 'failed',
          error: 'OCR required for this PDF (text extraction returned too little text). OCR pipeline will be added next.',
          completed_at: new Date().toISOString(),
        });
        return;
      }

      const chunks = chunkByChars(text, 3000, 200);
      upsertIndexStatus(id, { total_chunks: chunks.length, indexed_chunks: 0 });

      const userId = String(req.user.id);
      const docId = pdf.rag_document_id ? String(pdf.rag_document_id) : crypto.randomUUID();
      if (!pdf.rag_document_id) {
        try { db.prepare('UPDATE pdfs SET rag_document_id = ? WHERE id = ?').run(docId, id); } catch {}
      }
      const r2Bucket = src.startsWith('r2://') ? src.replace('r2://', '').split('/')[0] : '';
      const r2Key = src.startsWith('r2://') ? src.replace('r2://', '').split('/').slice(1).join('/') : '';
      if (isPgConfigured()) {
        try {
          await replaceDocument({
            id: docId,
            userId,
            moduleId: pdf.module_id || null,
            title: pdf.original_name || null,
            originalFilename: pdf.original_name || null,
            r2Bucket,
            r2Key,
            sha256: null,
            sizeBytes: buffer.length,
            pageCount,
            ocrRequired: false,
            status: 'indexed',
            error: null,
          });
        } catch {}
      }

      for (let i = 0; i < chunks.length; i++) {
        const c = chunks[i];
        const embedding = await createEmbedding({ input: c, model: 'text-embedding-ada-002' });
        const embeddingText = `[${embedding.join(',')}]`;

        db.prepare(`
          INSERT INTO pdf_chunks (pdf_id, chunk_index, text, embedding, page, chapter, module_id, book_name)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          id,
          i,
          c,
          embeddingText,
          null,
          null,
          pdf.module_id || null,
          pdf.original_name || null
        );

        if (isPgConfigured()) {
          try {
            const chunkId = crypto.randomUUID();
            await insertChunk({
              id: chunkId,
              documentId: docId,
              userId,
              moduleId: pdf.module_id || null,
              chunkIndex: i,
              pageStart: null,
              pageEnd: null,
              sectionTitle: null,
              text: c,
              charCount: c.length,
            });
            await insertEmbedding({ chunkId, embeddingVectorText: embeddingText, embeddingModel: 'text-embedding-ada-002' });
          } catch {}
        }

        upsertIndexStatus(id, { indexed_chunks: i + 1 });
      }

      upsertIndexStatus(id, { status: 'completed', completed_at: new Date().toISOString() });
    } catch (e) {
      upsertIndexStatus(id, { status: 'failed', error: String(e?.message || e), completed_at: new Date().toISOString() });
    }
  }, 0);
});

router.delete('/index/:pdfId', requireSupabaseUser(), (req, res) => {
  const id = Number(req.params?.pdfId);
  if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid id' });
  const pdf = readPdfRow(id);
  if (!pdf) return res.json({ ok: true });
  if (String(pdf.user_id || '') !== String(req.user.id)) return res.json({ ok: true });
  db.prepare('DELETE FROM pdf_chunks WHERE pdf_id = ?').run(id);
  db.prepare('DELETE FROM pdf_indexing_status WHERE pdf_id = ?').run(id);
  res.json({ ok: true });
});

router.post('/query', requireSupabaseUser(), async (req, res) => {
  if (!isPgConfigured()) return res.status(400).json({ error: 'SUPABASE_DB_URL is not configured' });
  if (!isOpenAiConfigured()) return res.status(400).json({ error: 'OPENAI_API_KEY is not configured' });
  const query = String(req.body?.query || '').trim();
  if (!query) return res.status(400).json({ error: 'query is required' });
  const topK = Math.min(30, Math.max(1, Number(req.body?.topK || 12)));
  const moduleId = req.body?.moduleId != null ? String(req.body.moduleId).trim() : '';
  const documentId = req.body?.documentId != null ? String(req.body.documentId).trim() : '';
  try {
    const emb = await createEmbedding({ input: query, model: 'text-embedding-ada-002' });
    const embText = `[${emb.join(',')}]`;
    const rows = await querySimilarChunks({
      userId: String(req.user.id),
      embeddingVectorText: embText,
      topK,
      moduleId: moduleId || null,
      documentId: documentId || null,
    });
    res.json({ ok: true, matches: rows });
  } catch (e) {
    res.status(500).json({ error: String(e?.message || e) });
  }
});

module.exports = router;
