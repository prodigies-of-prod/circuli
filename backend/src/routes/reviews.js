const express = require('express');
const router = express.Router();
const ReviewController = require('../controllers/reviewController');
const { authenticateToken } = require('../middleware/auth');

// Public routes
router.get('/product/:productId', ReviewController.getProductReviews);

// Protected routes
router.post('/product/:productId', authenticateToken, ReviewController.createReview);

module.exports = router;
