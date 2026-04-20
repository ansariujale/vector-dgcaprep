function errorHandler(err, req, res, next) {
  console.error(`[${new Date().toISOString()}] ${req.method} ${req.path} - Error:`, err.message);

  // Multer errors
  if (err.message === 'Only PDF files are allowed') {
    return res.status(400).json({ error: err.message });
  }
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'File too large. Max 50MB.' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body too large.' });
  }

  // JSON parse errors
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON in request body.' });
  }

  // SQLite constraint errors
  if (err.message?.includes('UNIQUE constraint')) {
    return res.status(409).json({ error: 'Duplicate entry.' });
  }
  if (err.message?.includes('FOREIGN KEY constraint')) {
    return res.status(400).json({ error: 'Referenced resource not found.' });
  }

  // Default
  res.status(500).json({ error: 'Internal server error' });
}

module.exports = errorHandler;
