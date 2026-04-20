const express = require('express');
const router = express.Router();
const db = require('../db/database');

function pickTerms(text) {
  const words = String(text || '')
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .map(w => w.trim())
    .filter(w => w.length >= 5 && w.length <= 18);
  const unique = [];
  const seen = new Set();
  for (const w of words) {
    const key = w.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(w);
    if (unique.length >= 24) break;
  }
  return unique;
}

function makeMcq(topic, subject, i, terms) {
  const term = terms[i % Math.max(1, terms.length)] || topic;
  const stem = subject ? `${subject}: ` : '';
  const question = `${stem}${topic} — Which option best matches “${term}”?`;
  const options = [
    `${term} (correct)`,
    `${term} (distractor A)`,
    `${term} (distractor B)`,
    `${term} (distractor C)`,
  ];
  return {
    question,
    options,
    correct: 0,
    explanation: `Review the definition and usage of “${term}” within ${topic}.`,
  };
}

router.post('/mcqs', (req, res) => {
  try {
    const topic = String(req.body?.topic || '').trim();
    const subject = String(req.body?.subject || '').trim();
    const difficulty = String(req.body?.difficulty || 'medium').trim();
    const countRaw = Number(req.body?.count);
    const count = Number.isFinite(countRaw) ? Math.max(5, Math.min(30, Math.round(countRaw))) : 10;
    const content = req.body?.content != null ? String(req.body.content) : '';

    if (!topic) return res.status(400).json({ error: 'Topic is required' });

    const terms = pickTerms(content);
    const mcqs = Array.from({ length: count }, (_, idx) => makeMcq(topic, subject, idx, terms));

    res.json({ mcqs, topic, subject, difficulty });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate MCQs' });
  }
});

router.post('/notes', (req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});

router.post('/', (req, res) => {
  res.json({ ok: true });
});

module.exports = router;
