const db = require('../config/database');

class ReviewController {
  // Get reviews for a product
  static async getProductReviews(req, res) {
    try {
      const { productId } = req.params;
      const { page = 1, limit = 10 } = req.query;

      const offset = (page - 1) * limit;

      // Get reviews with reviewer details
      const reviews = await db('reviews')
        .leftJoin('users', 'reviews.reviewer_id', 'users.id')
        .select(
          'reviews.*',
          'users.first_name as reviewer_first_name',
          'users.last_name as reviewer_last_name',
          'users.profile_image_url as reviewer_image'
        )
        .where({ 
          'reviews.product_id': productId,
          'reviews.review_type': 'product'
        })
        .orderBy('reviews.created_at', 'desc')
        .limit(limit)
        .offset(offset);

      // Get total count
      const [{ count }] = await db('reviews')
        .where({ 
          'reviews.product_id': productId,
          'reviews.review_type': 'product'
        })
        .count('* as count');

      res.json({
        success: true,
        data: reviews,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(count),
          pages: Math.ceil(count / limit)
        }
      });
    } catch (error) {
      console.error('Error fetching product reviews:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch reviews',
        error: error.message
      });
    }
  }

  // Create a new review
  static async createReview(req, res) {
    try {
      const { productId } = req.params;
      const { rental_id, rating, comment, review_type = 'product' } = req.body;

      // Validate required fields - only rating is required now
      if (!rating) {
        return res.status(400).json({
          success: false,
          message: 'Rating is required'
        });
      }

      if (rating < 1 || rating > 5) {
        return res.status(400).json({
          success: false,
          message: 'Rating must be between 1 and 5'
        });
      }

      // Get product owner for reviewee_id
      const product = await db('products')
        .where({ id: productId })
        .first();

      if (!product) {
        return res.status(404).json({
          success: false,
          message: 'Product not found'
        });
      }

      // Check if user already reviewed this product (if no rental_id)
      if (!rental_id) {
        const existingReview = await db('reviews')
          .where({ 
            product_id: productId,
            reviewer_id: req.user.id, 
            review_type,
            rental_id: null
          })
          .first();

        if (existingReview) {
          return res.status(400).json({
            success: false,
            message: 'You have already reviewed this product'
          });
        }
      } else {
        // Check if review already exists for this rental
        const existingReview = await db('reviews')
          .where({ 
            rental_id, 
            reviewer_id: req.user.id, 
            review_type 
          })
          .first();

        if (existingReview) {
          return res.status(400).json({
            success: false,
            message: 'Review already exists for this rental'
          });
        }
      }

      // Determine reviewee based on review type
      let reviewee_id;
      if (review_type === 'product') {
        reviewee_id = product.owner_id; // Reviewing the product owner
      } else if (review_type === 'renter' && rental_id) {
        // Get rental details to determine renter
        const rental = await db('rentals')
          .where({ id: rental_id })
          .first();
        
        if (!rental) {
          return res.status(404).json({
            success: false,
            message: 'Rental not found'
          });
        }
        
        reviewee_id = rental.renter_id; // Reviewing the renter
      }

      const reviewData = {
        product_id: productId,
        rental_id: rental_id || null, // Allow null rental_id
        reviewer_id: req.user.id,
        reviewee_id,
        rating,
        comment,
        review_type
      };

      const [review] = await db('reviews')
        .insert(reviewData)
        .returning('*');

      // Update product rating and review count
      await db('products')
        .where({ id: productId })
        .update({
          rating: db.raw('(SELECT AVG(rating) FROM reviews WHERE product_id = ? AND review_type = ?)', [productId, 'product']),
          review_count: db.raw('(SELECT COUNT(*) FROM reviews WHERE product_id = ? AND review_type = ?)', [productId, 'product'])
        });

      res.status(201).json({
        success: true,
        data: review,
        message: 'Review created successfully'
      });
    } catch (error) {
      console.error('Error creating review:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to create review',
        error: error.message
      });
    }
  }
}

module.exports = ReviewController;
