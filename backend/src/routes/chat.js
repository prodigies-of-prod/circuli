const express = require('express');
const router = express.Router();
const ChatController = require('../controllers/chatController');
const { authenticateToken } = require('../middleware/auth');
const Joi = require('joi');

// Validation schemas
const sendMessageSchema = Joi.object({
  message: Joi.string().min(1).max(1000).required(),
  messageType: Joi.string().valid('text', 'image', 'system').default('text')
});

// Middleware for validation
const validateSendMessage = (req, res, next) => {
  const { error } = sendMessageSchema.validate(req.body);
  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message
    });
  }
  next();
};

// All routes require authentication
router.use(authenticateToken);

// Get user's chat list
router.get('/', ChatController.getUserChats);

// Get or create chat for a product
router.get('/product/:productId', ChatController.getOrCreateChat);

// Get messages for a specific chat
router.get('/:chatId/messages', ChatController.getChatMessages);

// Send a message
router.post('/:chatId/messages', validateSendMessage, ChatController.sendMessage);

module.exports = router;
