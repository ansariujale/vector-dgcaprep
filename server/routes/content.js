const express = require('express');
const router = express.Router();
const db = require('../db/database');

router.get('/', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT id, title, subject, content, notes, source, pdf_id, created_at, updated_at
      FROM content
      ORDER BY datetime(created_at) DESC, id DESC
    `).all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load content' });
  }
});

router.post('/', (req, res) => {
  try {
    const title = (req.body?.title || '').toString().trim();
    if (!title) return res.status(400).json({ error: 'Title is required' });

    const subject = (req.body?.subject || 'General').toString().trim() || 'General';
    const content = req.body?.content != null ? req.body.content.toString() : null;
    const notes = req.body?.notes != null ? req.body.notes.toString() : null;
    const source = (req.body?.source || 'manual').toString().trim() || 'manual';
    const pdfIdRaw = req.body?.pdf_id ?? req.body?.pdfId;
    const pdfId = pdfIdRaw == null || pdfIdRaw === '' ? null : Number(pdfIdRaw);

    const stmt = db.prepare(`
      INSERT INTO content (title, subject, content, notes, source, pdf_id, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
    `);
    const info = stmt.run(
      title,
      subject,
      content,
      notes,
      source,
      Number.isFinite(pdfId) ? pdfId : null
    );

    const row = db.prepare(`
      SELECT id, title, subject, content, notes, source, pdf_id, created_at, updated_at
      FROM content
      WHERE id = ?
    `).get(info.lastInsertRowid);

    res.status(201).json(row);
  } catch (err) {
    res.status(500).json({ error: 'Failed to save content' });
  }
});

module.exports = router;
