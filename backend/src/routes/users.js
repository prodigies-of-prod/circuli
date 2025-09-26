const express = require('express');
const router = express.Router();
const TrustScoreController = require('../controllers/trustScoreController');
const { authenticateToken } = require('../middleware/auth');

// GET /api/v1/users/me/trust-score
router.get('/me/trust-score', authenticateToken, TrustScoreController.getMyTrustScore);

module.exports = router;
