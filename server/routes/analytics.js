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

router.post('/log-session', (req, res) => {
  try {
    const duration = Number(req.body?.duration);
    const page = req.body?.page != null ? String(req.body.page) : null;
    if (!Number.isFinite(duration) || duration <= 0) return res.json({ ok: true });

    db.prepare('INSERT INTO study_sessions (duration, page) VALUES (?, ?)').run(Math.round(duration), page);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to log session' });
  }
});

router.get('/report', (req, res) => {
  try {
    const totalSeconds = db.prepare('SELECT COALESCE(SUM(duration), 0) AS s FROM study_sessions').get().s || 0;
    const totalHours = Math.round((totalSeconds / 3600) * 10) / 10;

    const today = formatDateUTC(new Date());
    const todaySeconds = db.prepare(`
      SELECT COALESCE(SUM(duration), 0) AS s
      FROM study_sessions
      WHERE date(created_at) = date('now')
    `).get().s || 0;
    const todayMinutes = Math.round(todaySeconds / 60);

    const dayRows = db.prepare(`
      SELECT date(created_at) AS d
      FROM study_sessions
      GROUP BY date(created_at)
      ORDER BY d DESC
      LIMIT 365
    `).all();
    const daysSet = new Set(dayRows.map(r => r.d).filter(Boolean));

    const start = daysSet.has(today) ? today : addDaysUTC(today, -1);
    let streak = 0;
    let cursor = start;
    while (daysSet.has(cursor)) {
      streak += 1;
      cursor = addDaysUTC(cursor, -1);
    }
    const totalStudyDays = daysSet.size;

    const totalTopics = db.prepare('SELECT COUNT(1) AS c FROM topics').get().c || 0;
    const completedTopics = db.prepare(`SELECT COUNT(1) AS c FROM topics WHERE status = 'completed'`).get().c || 0;
    const inProgressTopics = db.prepare(`SELECT COUNT(1) AS c FROM topics WHERE status = 'in_progress'`).get().c || 0;
    const notStartedTopics = Math.max(0, totalTopics - completedTopics - inProgressTopics);

    const totalQuizzes = db.prepare('SELECT COUNT(1) AS c FROM quiz_results').get().c || 0;
    const avgScore = totalQuizzes > 0
      ? Math.round((db.prepare('SELECT COALESCE(AVG(percentage), 0) AS a FROM quiz_results').get().a || 0))
      : 0;

    const subjectRows = db.prepare(`
      SELECT COALESCE(subject, 'General') AS subject,
             COUNT(1) AS quizzes,
             COALESCE(AVG(percentage), 0) AS avgScore
      FROM quiz_results
      GROUP BY COALESCE(subject, 'General')
      ORDER BY quizzes DESC
      LIMIT 12
    `).all();

    const subjectPerformance = subjectRows.map(r => ({
      name: r.subject,
      quizzes: r.quizzes,
      avgScore: Math.round(r.avgScore),
    }));

    const weakAreas = subjectPerformance.filter(s => s.quizzes >= 1 && s.avgScore < 55).slice(0, 6).map(s => s.name);
    const strongAreas = subjectPerformance.filter(s => s.quizzes >= 1 && s.avgScore >= 75).slice(0, 6).map(s => s.name);

    res.json({
      time: { totalHours, todayMinutes, streak, totalStudyDays },
      topics: {
        totalTopics,
        completedTopics,
        coverageData: [
          { name: 'Completed', value: completedTopics, color: '#22c55e' },
          { name: 'Studying', value: inProgressTopics, color: '#f59e0b' },
          { name: 'Pending', value: notStartedTopics, color: '#64748b' },
        ],
      },
      quiz: {
        totalQuizzes,
        avgScore,
        subjectPerformance,
      },
      weakAreas,
      strongAreas,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load analytics' });
  }
});

router.get('/', (req, res) => {
  res.json({ ok: true });
});

module.exports = router;
