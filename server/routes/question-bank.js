const express = require('express');
const router = express.Router();

// TODO: Implement question-bank routes
router.get('/', (req, res) => {
  res.json({ message: 'Question bank routes not implemented yet' });
});

module.exports = router;