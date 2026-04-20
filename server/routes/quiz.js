const express = require('express');
const router = express.Router();
const db = require('../db/database');

function formatDateUTC(d) {
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDaysUTC(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatDateUTC(dt);
}

router.get('/daily', (req, res) => {
  try {
    const today = formatDateUTC(new Date());
    const row = db.prepare(`
      SELECT date, score, total, completed
      FROM daily_quizzes
      WHERE date = ?
      LIMIT 1
    `).get(today);

    if (!row) return res.json({ date: null });
    res.json({
      date: row.date,
      score: row.score ?? 0,
      total: row.total ?? 10,
      completed: !!row.completed,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load daily quiz' });
  }
});

router.get('/daily/streak', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT date
      FROM daily_quizzes
      WHERE completed = 1
      ORDER BY date DESC
      LIMIT 365
    `).all();

    const completedDates = new Set(rows.map(r => r.date).filter(Boolean));

    const today = formatDateUTC(new Date());
    const start = completedDates.has(today) ? today : addDaysUTC(today, -1);

    let streak = 0;
    let cursor = start;
    while (completedDates.has(cursor)) {
      streak += 1;
      cursor = addDaysUTC(cursor, -1);
    }

    res.json({ streak });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load streak' });
  }
});

router.post('/submit', (req, res) => {
  try {
    const topic = String(req.body?.topic || '').trim() || 'Quiz';
    const subject = req.body?.subject != null ? String(req.body.subject).trim() : null;
    const difficulty = String(req.body?.difficulty || 'medium').trim() || 'medium';
    const questions = Array.isArray(req.body?.questions) ? req.body.questions : [];
    const answers = Array.isArray(req.body?.answers) ? req.body.answers : [];
    const timeTakenRaw = Number(req.body?.timeTaken);
    const timeTaken = Number.isFinite(timeTakenRaw) ? Math.max(0, Math.round(timeTakenRaw)) : 0;

    const normalized = questions.map(q => ({
      question: String(q?.question || ''),
      options: Array.isArray(q?.options) ? q.options.map(o => String(o)) : [],
      correct: Number.isFinite(Number(q?.correct)) ? Number(q.correct) : -1,
      explanation: q?.explanation != null ? String(q.explanation) : '',
    })).filter(q => q.question && q.options.length >= 2 && q.correct >= 0);

    const totalQuestions = normalized.length;
    if (totalQuestions === 0) return res.status(400).json({ error: 'No questions to submit' });

    let correctAnswers = 0;
    const details = normalized.map((q, idx) => {
      const selected = Number.isFinite(Number(answers[idx])) ? Number(answers[idx]) : -1;
      const isCorrect = selected === q.correct;
      if (isCorrect) correctAnswers += 1;
      return {
        question: q.question,
        options: q.options,
        correct: q.correct,
        selected,
        isCorrect,
        explanation: q.explanation || '',
      };
    });

    const percentage = Math.round((correctAnswers / totalQuestions) * 100);

    const info = db.prepare(`
      INSERT INTO quiz_results (topic, subject, difficulty, total_questions, correct_answers, percentage, time_taken, questions_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      topic,
      subject || null,
      difficulty,
      totalQuestions,
      correctAnswers,
      percentage,
      timeTaken,
      JSON.stringify(details)
    );

    const quizId = info.lastInsertRowid;
    const insertMistake = db.prepare(`
      INSERT INTO quiz_mistakes (quiz_id, quiz_topic, question, options, correct, selected, explanation)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const tx = db.transaction(() => {
      for (const d of details) {
        if (d.isCorrect) continue;
        if (d.selected == null || d.selected < 0) continue;
        insertMistake.run(
          quizId,
          topic,
          d.question,
          JSON.stringify(d.options),
          d.correct,
          d.selected,
          d.explanation || null
        );
      }
    });
    tx();

    res.json({ score: correctAnswers, totalQuestions, percentage, timeTaken, details });
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit quiz' });
  }
});

module.exports = router;
