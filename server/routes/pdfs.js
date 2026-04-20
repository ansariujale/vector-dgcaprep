const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const db = require('../db/database');
const upload = require('../middleware/upload');

const UPLOADS_DIR = path.join(__dirname, '..', 'data', 'uploads');

router.get('/', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT id, original_name, filename, filepath, size, subject, module_id, is_merged, source_count, source_names, total_pages, reading_progress, source_url, created_at
      FROM pdfs
      ORDER BY datetime(created_at) DESC, id DESC
    `).all();

    res.json(rows.map(r => {
      let sourceNames = [];
      if (r.source_names) {
        try { sourceNames = JSON.parse(r.source_names) || []; } catch { sourceNames = []; }
      }
      return ({
      id: r.id,
      originalName: r.original_name,
      filename: r.filename,
      size: r.size || 0,
      subject: r.subject,
      moduleId: r.module_id,
      isMerged: !!r.is_merged,
      sourceCount: r.source_count || 1,
      sourceNames,
      totalPages: r.total_pages || 0,
      readingProgress: r.reading_progress || 0,
      sourceUrl: r.source_url || null,
      createdAt: r.created_at,
    });
    }));
  } catch (err) {
    res.status(500).json({ error: 'Failed to load PDFs' });
  }
});

router.post('/upload', upload.single('pdf'), async (req, res) => {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: 'PDF file is required' });

    const moduleId = req.body?.moduleId != null ? String(req.body.moduleId) : '';
    const subject = req.body?.subject != null ? String(req.body.subject) : (moduleId || 'General');
    const originalName = file.originalname;
    const filepath = file.path;

    let totalPages = 0;
    try {
      const data = await pdfParse(fs.readFileSync(filepath));
      totalPages = data?.numpages || 0;
    } catch {}

    const info = db.prepare(`
      INSERT INTO pdfs (original_name, filename, filepath, size, subject, module_id, is_merged, source_count, source_names, total_pages, reading_progress)
      VALUES (?, ?, ?, ?, ?, ?, 0, 1, NULL, ?, 0)
    `).run(
      originalName,
      file.filename,
      filepath,
      file.size || 0,
      subject || 'General',
      moduleId || null,
      totalPages
    );

    res.json({
      ok: true,
      id: info.lastInsertRowid,
      totalPages,
      cardsGenerated: 0,
    });
  } catch (err) {
    res.status(500).json({ error: 'Upload failed' });
  }
});

router.get('/:id/download', (req, res) => {
  try {
    const id = Number(req.params?.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid id' });

    const row = db.prepare('SELECT original_name, filename, filepath FROM pdfs WHERE id = ?').get(id);
    if (!row) return res.status(404).json({ error: 'Not found' });

    const p = row.filepath || path.join(UPLOADS_DIR, row.filename);
    if (!fs.existsSync(p)) return res.status(404).json({ error: 'File missing' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(row.original_name || 'document.pdf')}"`);
    fs.createReadStream(p).pipe(res);
  } catch (err) {
    res.status(500).json({ error: 'Download failed' });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const id = Number(req.params?.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid id' });

    const row = db.prepare('SELECT filename, filepath FROM pdfs WHERE id = ?').get(id);
    if (!row) return res.json({ ok: true });

    const p = row.filepath || path.join(UPLOADS_DIR, row.filename);
    try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch {}
    db.prepare('DELETE FROM pdfs WHERE id = ?').run(id);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Delete failed' });
  }
});

module.exports = router;
