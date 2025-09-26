const express = require('express');
const router = express.Router();
const { uploadImage, uploadProfilePicture, uploadMultipleImages, upload } = require('../controllers/uploadController');
const { authenticateToken } = require('../middleware/auth');

// Upload single image (for products)
router.post('/upload', authenticateToken, upload.single('image'), uploadImage);

// Upload profile picture
router.post('/profile-picture', authenticateToken, upload.single('profile_picture'), uploadProfilePicture);

// Upload multiple images (for products)
router.post('/upload-multiple', authenticateToken, upload.array('images', 10), uploadMultipleImages);

module.exports = router;
