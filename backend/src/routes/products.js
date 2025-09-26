const express = require('express');
const router = express.Router();
const ProductController = require('../controllers/productController');
const { validate, schemas } = require('../middleware/validation');
const { authenticateToken, optionalAuth } = require('../middleware/auth');
const multer = require('multer');
const upload = multer();

// Public routes
router.get('/', optionalAuth, ProductController.getAllProducts);
router.get('/featured', ProductController.getFeaturedProducts);

// Rental request routes (must be before /:id routes)
router.get('/rental-requests', authenticateToken, ProductController.getRentalRequests);
router.put('/rental-requests/:requestId', authenticateToken, validate(schemas.rentalRequestUpdate), ProductController.updateRentalRequest);

// Payment and OTP routes
router.post('/rental-requests/:rentalRequestId/payment', authenticateToken, ProductController.processPayment);
router.post('/rental-requests/:rentalRequestId/rent-out', authenticateToken, ProductController.rentOutProduct);
// Return flow
router.post('/rental-requests/:rentalRequestId/return-initiate', authenticateToken, ProductController.initiateReturn);
router.post('/rental-requests/:rentalRequestId/return-verify', authenticateToken, ProductController.verifyReturnOtp);
// Disputes
router.post('/rental-requests/:rentalRequestId/disputes', authenticateToken, ProductController.createDispute);

// Active rentals route (must be before /:id routes)
router.get('/rentals/active', authenticateToken, ProductController.getActiveRentals);
// AI-assisted suggestion route - authenticated
router.post('/ai-suggest', authenticateToken, upload.single('image'), ProductController.aiSuggestProduct);
router.get('/rentals/rented-out', authenticateToken, ProductController.getRentedOutItems);
router.get('/rentals/stats', authenticateToken, ProductController.getOwnerRentalStats);
router.get('/my', authenticateToken, ProductController.getMyProducts);

// Product-specific routes
router.get('/:id', ProductController.getProductById);
router.get('/:id/availability', ProductController.checkAvailability);
router.get('/:id/availability/range', ProductController.checkDateRangeAvailability);
router.get('/:id/bookings', authenticateToken, ProductController.getProductBookings);

// Protected routes
router.post('/', authenticateToken, validate(schemas.product), ProductController.createProduct);
router.put('/:id', authenticateToken, ProductController.updateProduct);
router.delete('/:id', authenticateToken, ProductController.deleteProduct);
router.post('/:id/rental-request', authenticateToken, validate(schemas.rentalRequest), ProductController.createRentalRequest);

module.exports = router;
