const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { Storage } = require('@google-cloud/storage');

// Initialize Google Cloud Storage
const storage = new Storage({
  projectId: process.env.GOOGLE_CLOUD_PROJECT_ID,
  keyFilename: process.env.GOOGLE_CLOUD_KEY_FILE,
});

const bucketName = 'renthub-storage';
const bucket = storage.bucket(bucketName);

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only images are allowed.'), false);
    }
  },
});

// Upload single image to Google Cloud Storage
const uploadImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No image file provided',
      });
    }

    const file = req.file;
    const fileName = `products/${Date.now()}-${Math.round(Math.random() * 1E9)}${path.extname(file.originalname)}`;
    
    // Upload to Google Cloud Storage
    const fileUpload = bucket.file(fileName);
    
    const stream = fileUpload.createWriteStream({
      metadata: {
        contentType: file.mimetype,
      },
      resumable: false,
    });

    stream.on('error', (error) => {
      console.error('Upload stream error:', error);
      res.status(500).json({
        success: false,
        message: 'Upload failed',
        error: error.message,
      });
    });

    stream.on('finish', async () => {
      try {
        // Make the file publicly accessible
        await fileUpload.makePublic();
        
        // Get the public URL
        const publicUrl = `https://storage.googleapis.com/${bucketName}/${fileName}`;
        
        res.json({
          success: true,
          message: 'Image uploaded successfully',
          data: {
            url: publicUrl,
            fileName: fileName,
          },
        });
      } catch (error) {
        console.error('Error making file public:', error);
        res.status(500).json({
          success: false,
          message: 'Failed to make file public',
          error: error.message,
        });
      }
    });

    stream.end(file.buffer);

  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message,
    });
  }
};

// Upload profile picture to Google Cloud Storage
const uploadProfilePicture = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No profile picture file provided',
      });
    }

    const file = req.file;
    const userId = req.user.id;
    const fileName = `profiles/${userId}-${Date.now()}${path.extname(file.originalname)}`;
    
    // Upload to Google Cloud Storage
    const fileUpload = bucket.file(fileName);
    
    const stream = fileUpload.createWriteStream({
      metadata: {
        contentType: file.mimetype,
      },
      resumable: false,
    });

    stream.on('error', (error) => {
      console.error('Profile upload stream error:', error);
      res.status(500).json({
        success: false,
        message: 'Profile picture upload failed',
        error: error.message,
      });
    });

    stream.on('finish', async () => {
      try {
        // Make the file publicly accessible
        await fileUpload.makePublic();
        
        // Get the public URL
        const publicUrl = `https://storage.googleapis.com/${bucketName}/${fileName}`;
        
        // Update user's profile_image_url in database
        const User = require('../models/User');
        await User.update(userId, { profile_image_url: publicUrl });
        
        res.json({
          success: true,
          message: 'Profile picture uploaded successfully',
          data: {
            url: publicUrl,
            fileName: fileName,
          },
        });
      } catch (error) {
        console.error('Error updating profile picture:', error);
        res.status(500).json({
          success: false,
          message: 'Failed to update profile picture',
          error: error.message,
        });
      }
    });

    stream.end(file.buffer);

  } catch (error) {
    console.error('Profile picture upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message,
    });
  }
};

// Upload multiple images to Google Cloud Storage
const uploadMultipleImages = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No image files provided',
      });
    }

    const uploadPromises = req.files.map(async (file) => {
      const fileName = `products/${Date.now()}-${Math.round(Math.random() * 1E9)}${path.extname(file.originalname)}`;
      
      // Upload to Google Cloud Storage
      const fileUpload = bucket.file(fileName);
      
      return new Promise((resolve, reject) => {
        const stream = fileUpload.createWriteStream({
          metadata: {
            contentType: file.mimetype,
          },
          resumable: false,
        });

        stream.on('error', (error) => {
          console.error('Upload stream error:', error);
          reject(error);
        });

        stream.on('finish', async () => {
          try {
            // Make the file publicly accessible
            await fileUpload.makePublic();
            
            // Get the public URL
            const publicUrl = `https://storage.googleapis.com/${bucketName}/${fileName}`;
            
            resolve({
              url: publicUrl,
              fileName: fileName,
            });
          } catch (error) {
            console.error('Error making file public:', error);
            reject(error);
          }
        });

        stream.end(file.buffer);
      });
    });

    const results = await Promise.all(uploadPromises);

    res.json({
      success: true,
      message: 'Images uploaded successfully',
      data: results,
    });

  } catch (error) {
    console.error('Multiple upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message,
    });
  }
};

module.exports = {
  uploadImage,
  uploadProfilePicture,
  uploadMultipleImages,
  upload,
};
