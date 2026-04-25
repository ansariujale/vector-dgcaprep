require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const errorHandler = require('./middleware/error-handler');

// Initialize database (runs migrations)
require('./db/database');
const { isPgConfigured, initPgVectorSchema } = require('./db/pg');

const app = express();
const PORT = process.env.PORT || 5001;

if (isPgConfigured()) {
  initPgVectorSchema().catch(() => {});
}

// Security: CORS with allowed origins
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'DELETE'],
  maxAge: 86400,
}));

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  next();
});

// Logging
app.use(morgan('dev'));

// Body parsing with size limits
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Simple rate limiter for AI routes (in-memory, per-minute)
const rateLimits = {};
function rateLimit(maxPerMinute) {
  return (req, res, next) => {
    const key = req.ip + req.path;
    const now = Date.now();
    if (!rateLimits[key]) rateLimits[key] = [];

    // Remove entries older than 1 minute
    rateLimits[key] = rateLimits[key].filter(t => now - t < 60000);

    if (rateLimits[key].length >= maxPerMinute) {
      return res.status(429).json({ error: 'Too many requests. Please wait a minute.' });
    }
    rateLimits[key].push(now);
    next();
  };
}

// Clean up rate limits every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const key in rateLimits) {
    rateLimits[key] = rateLimits[key].filter(t => now - t < 60000);
    if (rateLimits[key].length === 0) delete rateLimits[key];
  }
}, 300000);

// Routes
app.use('/api/content', require('./routes/content'));
app.use('/api/user', require('./routes/user'));
app.use('/api/generate', rateLimit(10), require('./routes/generate'));
app.use('/api/quiz', require('./routes/quiz'));
app.use('/api/pdfs', require('./routes/pdfs'));
app.use('/api/pdf-merge', require('./routes/pdf-merge'));
app.use('/api/exam', require('./routes/exam'));
app.use('/api/analytics', require('./routes/analytics'));
app.use('/api/flashcards', require('./routes/flashcards'));
app.use('/api/feed-posts', require('./routes/feed-posts'));
app.use('/api/chat', rateLimit(15), require('./routes/chat'));
app.use('/api/question-bank', require('./routes/question-bank'));
app.use('/api/study-materials', require('./routes/study-materials'));
app.use('/api/study-plan', rateLimit(5), require('./routes/study-plan'));
app.use('/api/mnemonics', rateLimit(10), require('./routes/mnemonics'));
app.use('/api/rag', require('./routes/rag'));
app.use('/api/external-pdfs', require('./routes/external-pdfs'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Error handler
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`StudyHub server running on http://localhost:${PORT}`);
});
