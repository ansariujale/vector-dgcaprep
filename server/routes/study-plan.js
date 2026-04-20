const express = require('express');
const router = express.Router();

// TODO: Implement study-plan routes
router.get('/', (req, res) => {
  res.json({ message: 'Study plan routes not implemented yet' });
});

module.exports = router;