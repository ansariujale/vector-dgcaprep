const express = require('express');
const router = express.Router();
const db = require('../db/database');

router.get('/', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT id, front, back, module_id, topic, source, difficulty, times_reviewed, last_reviewed, ease_factor, next_review, created_at
      FROM flashcards
      WHERE deleted_at IS NULL
      ORDER BY datetime(created_at) DESC, id DESC
    `).all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load flashcards' });
  }
});

router.get('/trash', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT id, front, back, module_id, topic, source, difficulty, times_reviewed, last_reviewed, ease_factor, next_review, created_at, deleted_at
      FROM flashcards
      WHERE deleted_at IS NOT NULL
      ORDER BY datetime(deleted_at) DESC, id DESC
    `).all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load trash' });
  }
});

router.get('/stats', (req, res) => {
  try {
    const total = db.prepare(`SELECT COUNT(1) AS c FROM flashcards WHERE deleted_at IS NULL`).get().c || 0;
    const mastered = db.prepare(`SELECT COUNT(1) AS c FROM flashcards WHERE deleted_at IS NULL AND times_reviewed >= 5`).get().c || 0;
    const dueToday = db.prepare(`
      SELECT COUNT(1) AS c
      FROM flashcards
      WHERE deleted_at IS NULL AND (next_review IS NULL OR datetime(next_review) <= datetime('now'))
    `).get().c || 0;
    res.json({ total, mastered, dueToday });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load stats' });
  }
});

router.get('/review', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT id, front, back, module_id, topic, source, difficulty, times_reviewed, last_reviewed, ease_factor, next_review, created_at
      FROM flashcards
      WHERE deleted_at IS NULL AND (next_review IS NULL OR datetime(next_review) <= datetime('now'))
      ORDER BY datetime(COALESCE(next_review, created_at)) ASC, id ASC
      LIMIT 50
    `).all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load review cards' });
  }
});

router.post('/', (req, res) => {
  try {
    const front = req.body?.front != null ? String(req.body.front).trim() : '';
    const back = req.body?.back != null ? String(req.body.back).trim() : '';
    const topic = req.body?.topic != null ? String(req.body.topic).trim() : null;
    const moduleId = req.body?.module_id != null ? String(req.body.module_id).trim() : null;
    if (!front || !back) return res.status(400).json({ error: 'front and back are required' });

    const info = db.prepare(`
      INSERT INTO flashcards (front, back, module_id, topic, source, difficulty, times_reviewed, ease_factor, next_review)
      VALUES (?, ?, ?, ?, 'manual', 'medium', 0, 2.5, datetime('now'))
    `).run(front, back, moduleId || null, topic || null);

    const row = db.prepare(`
      SELECT id, front, back, module_id, topic, source, difficulty, times_reviewed, last_reviewed, ease_factor, next_review, created_at
      FROM flashcards
      WHERE id = ?
    `).get(info.lastInsertRowid);
    res.status(201).json(row);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create flashcard' });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const id = Number(req.params?.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid id' });
    const info = db.prepare(`UPDATE flashcards SET deleted_at = datetime('now') WHERE id = ? AND deleted_at IS NULL`).run(id);
    if (info.changes === 0) return res.status(404).json({ error: 'Card not found' });
    res.json({ ok: true, trashed: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete flashcard' });
  }
});

router.post('/:id/restore', (req, res) => {
  try {
    const id = Number(req.params?.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid id' });
    const info = db.prepare(`UPDATE flashcards SET deleted_at = NULL WHERE id = ? AND deleted_at IS NOT NULL`).run(id);
    if (info.changes === 0) return res.status(404).json({ error: 'Card not found' });
    res.json({ ok: true, restored: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to restore flashcard' });
  }
});

router.delete('/:id/purge', (req, res) => {
  try {
    const id = Number(req.params?.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid id' });
    const info = db.prepare(`DELETE FROM flashcards WHERE id = ?`).run(id);
    if (info.changes === 0) return res.status(404).json({ error: 'Card not found' });
    res.json({ ok: true, purged: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to purge flashcard' });
  }
});

router.post('/:id/review', (req, res) => {
  try {
    const id = Number(req.params?.id);
    const quality = Number(req.body?.quality);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid id' });
    if (!Number.isFinite(quality)) return res.status(400).json({ error: 'quality is required' });

    const card = db.prepare(`
      SELECT id, ease_factor, times_reviewed
      FROM flashcards
      WHERE id = ?
    `).get(id);
    if (!card) return res.status(404).json({ error: 'Card not found' });

    const currentEase = Number(card.ease_factor) || 2.5;
    const nextEase = Math.max(1.3, Math.min(3.0, currentEase + (quality >= 4 ? 0.1 : quality >= 3 ? 0 : -0.2)));
    const timesReviewed = (card.times_reviewed || 0) + 1;

    const days = quality <= 2 ? 1 : quality === 3 ? 2 : quality === 4 ? 4 : 7;
    db.prepare(`
      UPDATE flashcards
      SET times_reviewed = ?,
          last_reviewed = datetime('now'),
          ease_factor = ?,
          next_review = datetime('now', ?)
      WHERE id = ?
    `).run(timesReviewed, nextEase, `+${days} day`, id);

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save review' });
  }
});

router.post('/generate', (req, res) => {
  try {
    const topic = req.body?.topic != null ? String(req.body.topic).trim() : '';
    const countRaw = Number(req.body?.count);
    const count = Number.isFinite(countRaw) ? Math.max(1, Math.min(30, Math.round(countRaw))) : 10;
    if (!topic) return res.status(400).json({ error: 'topic is required' });

    const insert = db.prepare(`
      INSERT INTO flashcards (front, back, topic, source, difficulty, times_reviewed, ease_factor, next_review)
      VALUES (?, ?, ?, 'ai', 'medium', 0, 2.5, datetime('now'))
    `);

    const tx = db.transaction(() => {
      for (let i = 1; i <= count; i += 1) {
        insert.run(
          `${topic}: Key concept ${i}?`,
          `${topic}: Short explanation for concept ${i}.`,
          topic
        );
      }
    });
    tx();

    res.json({ ok: true, count });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate flashcards' });
  }
});

module.exports = router;
