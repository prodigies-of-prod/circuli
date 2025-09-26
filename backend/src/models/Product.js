const db = require('../config/database');

class Product {
  static async create(productData) {
    // Ensure JSON fields are properly formatted
    const formattedData = {
      ...productData,
      images: productData.images ? JSON.stringify(productData.images) : null,
      location: productData.location ? JSON.stringify(productData.location) : null,
      specifications: productData.specifications && productData.specifications.trim() !== '' ? productData.specifications.trim() : null, // Store as plain text
      // tags is a PostgreSQL array, not JSON - pass as array directly
      tags: productData.tags || null
    };

    const [product] = await db('products')
      .insert(formattedData)
      .returning('*');
    return product;
  }

  static async findById(id) {
    const [product] = await db('products')
      .where({ id })
      .select('*');
    return product;
  }

  static async findAll(filters = {}, page = 1, limit = 10) {
    const offset = (page - 1) * limit;
    let query = db('products')
      .leftJoin('categories', 'products.category_id', 'categories.id')
      .leftJoin('users', 'products.owner_id', 'users.id')
      .select(
        'products.*',
        'categories.name as category_name',
        'categories.slug as category_slug',
        'users.first_name as owner_first_name',
        'users.last_name as owner_last_name',
        'users.profile_image_url as owner_image'
      )
      .where({ 'products.is_available': true });

    // Apply filters
    if (filters.category_id) {
      query = query.where({ 'products.category_id': filters.category_id });
    }

    if (filters.search) {
      query = query.where(function() {
        this.where('products.name', 'ilike', `%${filters.search}%`)
          .orWhere('products.description', 'ilike', `%${filters.search}%`);
      });
    }

    if (filters.min_price) {
      query = query.where('products.daily_rate', '>=', filters.min_price);
    }

    if (filters.max_price) {
      query = query.where('products.daily_rate', '<=', filters.max_price);
    }

    if (filters.location && filters.radius) {
      // Simple radius search (for production, use PostGIS)
      query = query.where(function() {
        this.whereRaw(`
          ST_DWithin(
            ST_Point(products.longitude, products.latitude)::geography,
            ST_Point(?, ?)::geography,
            ?
          )
        `, [filters.longitude, filters.latitude, filters.radius * 1000]);
      });
    }

    // Exclude user's own products
    if (filters.exclude_user_id) {
      query = query.where('products.owner_id', '!=', filters.exclude_user_id);
    }

    const products = await query
      .limit(limit)
      .offset(offset)
      .orderBy('products.created_at', 'desc');

    const total = await db('products')
      .where({ is_available: true })
      .count('* as count')
      .first();

    return {
      products,
      pagination: {
        page,
        limit,
        total: parseInt(total.count),
        pages: Math.ceil(total.count / limit)
      }
    };
  }

  static async getFeatured() {
    return await db('products')
      .leftJoin('categories', 'products.category_id', 'categories.id')
      .leftJoin('users', 'products.owner_id', 'users.id')
      .select(
        'products.*',
        'categories.name as category_name',
        'users.first_name as owner_first_name',
        'users.last_name as owner_last_name',
        'users.profile_image_url as owner_image'
      )
      .where({ 
        'products.is_available': true,
        'products.is_featured': true 
      })
      .orderBy('products.rating', 'desc')
      .limit(10);
  }

  static async update(id, updates) {
    // Ensure JSON fields are properly formatted
    const formattedUpdates = {
      ...updates,
      images: updates.images ? JSON.stringify(updates.images) : updates.images,
      location: updates.location ? JSON.stringify(updates.location) : updates.location,
      specifications: updates.specifications, // Store as plain text
      // tags is a PostgreSQL array, not JSON - pass as array directly
      tags: updates.tags
    };

    const [product] = await db('products')
      .where({ id })
      .update(formattedUpdates)
      .returning('*');
    return product;
  }

  static async delete(id) {
    return await db('products')
      .where({ id })
      .del();
  }

  static async updateRating(id) {
    const reviews = await db('reviews')
      .where({ product_id: id })
      .select('rating');

    if (reviews.length === 0) return;

    const avgRating = reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;
    
    await db('products')
      .where({ id })
      .update({
        rating: Math.round(avgRating * 100) / 100,
        review_count: reviews.length
      });
  }

  static async getAvailability(id, startDate, endDate) {
    const conflictingRentals = await db('rentals')
      .where({ product_id: id })
      .where(function() {
        this.whereBetween('start_date', [startDate, endDate])
          .orWhereBetween('end_date', [startDate, endDate])
          .orWhere(function() {
            this.where('start_date', '<=', startDate)
              .andWhere('end_date', '>=', endDate);
          });
      })
      .whereIn('status', ['confirmed', 'active'])
      .select('*');

    return conflictingRentals.length === 0;
  }
}

module.exports = Product;
