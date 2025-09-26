const Product = require('../models/Product');
const Category = require('../models/Category');
const db = require('../config/database');
const visionService = require('../services/visionService');

class ProductController {
  // Get all products with filters
  static async getAllProducts(req, res) {
    try {
      const {
        page = 1,
        limit = 10,
        category_id,
        search,
        min_price,
        max_price,
        latitude,
        longitude,
        radius = 5
      } = req.query;

      const filters = {
        category_id,
        search,
        min_price: min_price ? parseFloat(min_price) : undefined,
        max_price: max_price ? parseFloat(max_price) : undefined,
        location: latitude && longitude,
        latitude: latitude ? parseFloat(latitude) : undefined,
        longitude: longitude ? parseFloat(longitude) : undefined,
        radius: parseFloat(radius)
      };

      // Exclude user's own products if authenticated
      if (req.user) {
        filters.exclude_user_id = req.user.id;
      }

      const result = await Product.findAll(filters, parseInt(page), parseInt(limit));
      
      res.json({
        success: true,
        data: result.products,
        pagination: result.pagination
      });
    } catch (error) {
      console.error('Error fetching products:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch products',
        error: error.message
      });
    }
  }

  // Add: Get owner rental stats with time range
  static async getOwnerRentalStats(req, res) {
    try {
      const userId = req.user.id;
      const { range = '7d', start_date, end_date } = req.query;

      // Helper to safely get first image URL from various shapes
      const getFirstImage = (images) => {
        try {
          if (!images) return null;
          if (Array.isArray(images)) return images[0] || null;
          if (typeof images === 'string') {
            const trimmed = images.trim();
            if (trimmed.startsWith('[')) {
              const arr = JSON.parse(trimmed);
              return Array.isArray(arr) ? (arr[0] || null) : null;
            }
            // Single URL string
            return trimmed;
          }
          // Unknown shape
          return null;
        } catch (_e) {
          return null;
        }
      };

      // Determine date range
      let startDate;
      let endDate = new Date();

      if (start_date && end_date) {
        startDate = new Date(start_date);
        endDate = new Date(end_date);
      } else {
        const now = new Date();
        switch (range) {
          case '1d':
            startDate = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000);
            break;
          case '7d':
            startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
            break;
          case '30d':
          case '1m':
            startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
            break;
          case '90d':
            startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
            break;
          default:
            startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        }
      }

      // Normalize to dates (no time)
      const startISO = new Date(startDate.toISOString().split('T')[0]);
      const endISO = new Date(endDate.toISOString().split('T')[0]);

      // Query rentals linked to this owner within overlapping window
      // We count completed monetization signals based on rental_requests where rental_status in ('rented_out','active','returned')
      // and also include entries from rentals table as source of truth for duration and amounts
      const rentals = await db('rentals')
        .leftJoin('products', 'rentals.product_id', 'products.id')
        .select(
          'rentals.product_id',
          'products.name as product_name',
          'products.images as product_images',
          'rentals.start_date',
          'rentals.end_date',
          'rentals.duration_days',
          'rentals.total_amount'
        )
        .where({ 'rentals.owner_id': userId })
        // Overlap between rental and requested window
        .andWhere(function() {
          this.where('rentals.start_date', '<=', endISO)
              .andWhere('rentals.end_date', '>=', startISO);
        });

      // Aggregate per product
      const productStatsMap = new Map();

      const clampDate = (date) => new Date(new Date(date).toISOString().split('T')[0]);

      for (const r of rentals) {
        const pid = r.product_id;
        const key = pid;
        const existing = productStatsMap.get(key) || {
          product_id: pid,
          product_name: r.product_name,
          product_image: getFirstImage(r.product_images),
          total_revenue: 0,
          total_booked_days: 0,
          bookings_count: 0,
        };

        // Compute overlap days between rental and [startISO, endISO]
        const rentalStart = clampDate(r.start_date);
        const rentalEnd = clampDate(r.end_date);
        const overlapStart = rentalStart > startISO ? rentalStart : startISO;
        const overlapEnd = rentalEnd < endISO ? rentalEnd : endISO;

        let overlapDays = 0;
        if (overlapStart <= overlapEnd) {
          overlapDays = Math.floor((overlapEnd - overlapStart) / (1000 * 60 * 60 * 24)) + 1;
        }

        // Allocate revenue proportionally by overlap days
        const dailyRate = r.duration_days && Number(r.duration_days) > 0
          ? Number(r.total_amount) / Number(r.duration_days)
          : 0;
        const revenueForWindow = dailyRate * overlapDays;

        existing.total_revenue += revenueForWindow;
        existing.total_booked_days += overlapDays;
        existing.bookings_count += 1;
        productStatsMap.set(key, existing);
      }

      const productsArray = Array.from(productStatsMap.values())
        .map(p => ({
          ...p,
          total_revenue: Number(p.total_revenue.toFixed(2)),
        }))
        .sort((a, b) => b.total_revenue - a.total_revenue);

      // Summary totals
      const summary = productsArray.reduce((acc, p) => {
        acc.total_revenue += p.total_revenue;
        acc.total_booked_days += p.total_booked_days;
        acc.total_bookings += p.bookings_count;
        return acc;
      }, { total_revenue: 0, total_booked_days: 0, total_bookings: 0 });

      // Time series (revenue by start_date)
      // Time series: allocate revenue per day across overlapping window
      const revenueByDay = new Map();
      for (const r of rentals) {
        const rentalStart = clampDate(r.start_date);
        const rentalEnd = clampDate(r.end_date);
        const overlapStart = rentalStart > startISO ? rentalStart : startISO;
        const overlapEnd = rentalEnd < endISO ? rentalEnd : endISO;
        if (overlapStart > overlapEnd) continue;

        const dailyRate = r.duration_days && Number(r.duration_days) > 0
          ? Number(r.total_amount) / Number(r.duration_days)
          : 0;

        for (let d = new Date(overlapStart); d <= overlapEnd; d.setDate(d.getDate() + 1)) {
          const key = d.toISOString().split('T')[0];
          const prev = revenueByDay.get(key) || 0;
          revenueByDay.set(key, prev + dailyRate);
        }
      }

      const timeseries = [];
      for (let d = new Date(startISO); d <= endISO; d.setDate(d.getDate() + 1)) {
        const key = d.toISOString().split('T')[0];
        const value = revenueByDay.get(key) || 0;
        timeseries.push({ date: key, revenue: Number(value.toFixed(2)) });
      }

      // Funnel based on bookings overlapping the selected range
      const funnelBase = db('rental_requests')
        .where({ owner_id: userId })
        .andWhere(function() {
          this.where('start_date', '<=', endISO).andWhere('end_date', '>=', startISO);
        });
      const [pendingRow] = await funnelBase.clone().where({ status: 'pending' }).count({ c: '*' });
      const [acceptedRow] = await funnelBase.clone().where({ status: 'accepted' }).count({ c: '*' });
      const [paidRow] = await funnelBase.clone().where({ is_paid: true }).count({ c: '*' });
      const [rentedOutRow] = await funnelBase.clone().whereIn('rental_status', ['rented_out', 'active']).count({ c: '*' });
      const funnel = {
        requests: Number(pendingRow.c || 0),
        accepted: Number(acceptedRow.c || 0),
        paid: Number(paidRow.c || 0),
        rented_out: Number(rentedOutRow.c || 0)
      };

      // Averages from rentals in window
      const [avgRow] = await db('rentals')
        .where({ owner_id: userId })
        .andWhere(function() {
          this.where('start_date', '<=', endISO).andWhere('end_date', '>=', startISO);
        })
        .avg({ avg_duration_days: 'duration_days', avg_daily_rate: 'daily_rate' });
      const averages = {
        avg_duration_days: Number(avgRow?.avg_duration_days || 0),
        avg_daily_rate: Number(avgRow?.avg_daily_rate || 0),
      };

      // Repeat vs new renters in window (based on overall history >1)
      const renterCounts = await db('rentals')
        .where({ owner_id: userId })
        .groupBy('renter_id')
        .select('renter_id')
        .count({ cnt: '*' });
      const repeatSet = new Set(renterCounts.filter(r => Number(r.cnt) > 1).map(r => r.renter_id));
      const windowRenters = await db('rentals')
        .where({ owner_id: userId })
        .andWhere(function() { this.where('start_date', '<=', endISO).andWhere('end_date', '>=', startISO); })
        .distinct('renter_id');
      let repeat = 0, fresh = 0;
      windowRenters.forEach(r => { if (repeatSet.has(r.renter_id)) repeat++; else fresh++; });
      const repeat_renters = { repeat, fresh };

      // Deposits: outstanding vs returned
      const depositsBase = db('rental_requests')
        .where({ owner_id: userId })
        .whereNotNull('security_deposit');
      const [outstandingRow] = await depositsBase.clone().whereIn('rental_status', ['rented_out', 'active']).sum({ sum: 'security_deposit' });
      const [returnedRow] = await depositsBase.clone().where({ rental_status: 'returned' }).sum({ sum: 'security_deposit' });
      const deposits = {
        outstanding: Number(outstandingRow?.sum || 0),
        returned: Number(returnedRow?.sum || 0)
      };

      // Upcoming returns (next 10)
      const todayISO = new Date().toISOString().split('T')[0];
      const upcomingRows = await db('rental_requests')
        .leftJoin('products', 'rental_requests.product_id', 'products.id')
        .leftJoin('users as renters', 'rental_requests.renter_id', 'renters.id')
        .select(
          'rental_requests.id',
          'products.name as product_name',
          'rental_requests.end_date',
          'renters.first_name as renter_first_name',
          'renters.last_name as renter_last_name'
        )
        .where({ 'rental_requests.owner_id': userId })
        .whereIn('rental_requests.rental_status', ['rented_out', 'active'])
        .andWhere('rental_requests.end_date', '>=', todayISO)
        .orderBy('rental_requests.end_date', 'asc')
        .limit(10);
      const upcoming_returns = upcomingRows.map(r => ({
        id: r.id,
        product_name: r.product_name,
        due_date: new Date(r.end_date).toISOString().split('T')[0],
        renter_name: `${r.renter_first_name} ${r.renter_last_name}`
      }));

      res.json({
        success: true,
        data: {
          range: { start_date: startISO.toISOString().split('T')[0], end_date: endISO.toISOString().split('T')[0] },
          summary: {
            total_revenue: Number(summary.total_revenue.toFixed(2)),
            total_booked_days: summary.total_booked_days,
            total_bookings: summary.total_bookings,
          },
          products: productsArray,
          timeseries,
          funnel,
          averages,
          repeat_renters,
          deposits,
          upcoming_returns,
        }
      });
    } catch (error) {
      console.error('Error computing rental stats:', error);
      res.status(500).json({ success: false, message: 'Failed to get rental stats', error: error.message });
    }
  }

  // Get products listed by the authenticated owner
  static async getMyProducts(req, res) {
    try {
      const userId = req.user.id;
      const { page = 1, limit = 20 } = req.query;

      const p = parseInt(page);
      const l = Math.min(50, parseInt(limit));
      const offset = (p - 1) * l;

      const products = await db('products')
        .where({ owner_id: userId })
        .select(
          'id',
          'name',
          'description',
          'daily_rate',
          'security_deposit',
          'images',
          'category_id',
          'condition',
          'created_at'
        )
        .orderBy('created_at', 'desc')
        .limit(l)
        .offset(offset);

      const totalRow = await db('products')
        .where({ owner_id: userId })
        .count('* as count')
        .first();

      res.json({
        success: true,
        data: products,
        pagination: {
          page: p,
          limit: l,
          total: parseInt(totalRow.count),
          pages: Math.ceil(parseInt(totalRow.count) / l) || 1,
        },
      });
    } catch (error) {
      console.error('Error fetching my products:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch your products', error: error.message });
    }
  }

  // Get bookings (rental requests + rentals) for a product (owner only)
  static async getProductBookings(req, res) {
    try {
      const { id } = req.params; // product id
      const userId = req.user.id;

      // Ensure product belongs to user
      const product = await db('products').where({ id }).first();
      if (!product || product.owner_id !== userId) {
        return res.status(404).json({ success: false, message: 'Product not found or unauthorized' });
      }

      // Rental requests for this product
      const requests = await db('rental_requests')
        .leftJoin('users as renters', 'rental_requests.renter_id', 'renters.id')
        .select(
          'rental_requests.*',
          'renters.first_name as renter_first_name',
          'renters.last_name as renter_last_name',
          'renters.profile_image_url as renter_image',
          'renters.trust_score as renter_trust_score',
        )
        .where({ 'rental_requests.product_id': id, 'rental_requests.owner_id': userId })
        .orderBy('rental_requests.created_at', 'desc');

      // Rentals for this product
      const rentals = await db('rentals')
        .leftJoin('users as renters', 'rentals.renter_id', 'renters.id')
        .select(
          'rentals.*',
          'renters.first_name as renter_first_name',
          'renters.last_name as renter_last_name',
          'renters.profile_image_url as renter_image',
          'renters.trust_score as renter_trust_score',
        )
        .where({ 'rentals.product_id': id, 'rentals.owner_id': userId })
        .orderBy('rentals.created_at', 'desc');

      res.json({ success: true, data: { requests, rentals } });
    } catch (error) {
      console.error('Error fetching product bookings:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch product bookings', error: error.message });
    }
  }

  // Get featured products
  static async getFeaturedProducts(req, res) {
    try {
      const products = await Product.getFeatured();
      
      res.json({
        success: true,
        data: products
      });
    } catch (error) {
      console.error('Error fetching featured products:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch featured products',
        error: error.message
      });
    }
  }

  // Get single product by ID
  static async getProductById(req, res) {
    try {
      const { id } = req.params;
      
      // Get product with owner and category details
      const [product] = await db('products')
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
        .where({ 'products.id': id, 'products.is_available': true });

      if (!product) {
        return res.status(404).json({
          success: false,
          message: 'Product not found'
        });
      }

      res.json({
        success: true,
        data: product
      });
    } catch (error) {
      console.error('Error fetching product:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch product',
        error: error.message
      });
    }
  }

  // Create new product
  static async createProduct(req, res) {
    try {
      const productData = {
        ...req.body,
        owner_id: req.user.id
      };

      const product = await Product.create(productData);
      
      res.status(201).json({
        success: true,
        data: product,
        message: 'Product created successfully'
      });
    } catch (error) {
      console.error('Error creating product:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to create product',
        error: error.message
      });
    }
  }

  // Update product
  static async updateProduct(req, res) {
    try {
      const { id } = req.params;
      const product = await Product.findById(id);

      if (!product) {
        return res.status(404).json({
          success: false,
          message: 'Product not found'
        });
      }

      // Check if user owns the product
      if (product.owner_id !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to update this product'
        });
      }

      const updatedProduct = await Product.update(id, req.body);
      
      res.json({
        success: true,
        data: updatedProduct,
        message: 'Product updated successfully'
      });
    } catch (error) {
      console.error('Error updating product:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update product',
        error: error.message
      });
    }
  }

  // Delete product
  static async deleteProduct(req, res) {
    try {
      const { id } = req.params;
      const product = await Product.findById(id);

      if (!product) {
        return res.status(404).json({
          success: false,
          message: 'Product not found'
        });
      }

      // Check if user owns the product
      if (product.owner_id !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to delete this product'
        });
      }

      await Product.delete(id);
      
      res.json({
        success: true,
        message: 'Product deleted successfully'
      });
    } catch (error) {
      console.error('Error deleting product:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to delete product',
        error: error.message
      });
    }
  }

  // Check product availability
  static async checkAvailability(req, res) {
    try {
      const { id } = req.params;
      const { start_date, end_date } = req.query;

      if (!start_date || !end_date) {
        return res.status(400).json({
          success: false,
          message: 'Start date and end date are required'
        });
      }

      const isAvailable = await Product.getAvailability(id, start_date, end_date);
      
      res.json({
        success: true,
        data: { available: isAvailable }
      });
    } catch (error) {
      console.error('Error checking availability:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to check availability',
        error: error.message
      });
    }
  }

  // Check availability for a date range
  static async checkDateRangeAvailability(req, res) {
    try {
      const { id: productId } = req.params;
      const { start_date, end_date } = req.query;

      if (!start_date || !end_date) {
        return res.status(400).json({
          success: false,
          message: 'Start date and end date are required'
        });
      }

      // Get all accepted rentals for this product
      const acceptedRentals = await db('rentals')
        .where({ 
          product_id: productId,
          status: 'confirmed'
        })
        .select('start_date', 'end_date');

      // Get all accepted rental requests for this product
      const acceptedRequests = await db('rental_requests')
        .where({ 
          product_id: productId,
          status: 'accepted'
        })
        .select('start_date', 'end_date');

      // Combine all booked dates
      const allBookings = [...acceptedRentals, ...acceptedRequests];

      // Check if the requested date range conflicts with any existing bookings
      const requestedStart = new Date(start_date);
      const requestedEnd = new Date(end_date);

      const conflicts = allBookings.filter(booking => {
        const bookingStart = new Date(booking.start_date);
        const bookingEnd = new Date(booking.end_date);
        
        // Check for overlap: requested range overlaps with booking range
        return (requestedStart <= bookingEnd && requestedEnd >= bookingStart);
      });

      // Generate list of unavailable dates
      const unavailableDates = [];
      allBookings.forEach(booking => {
        const bookingStart = new Date(booking.start_date);
        const bookingEnd = new Date(booking.end_date);
        
        // Add all dates in this booking range
        for (let d = new Date(bookingStart); d <= bookingEnd; d.setDate(d.getDate() + 1)) {
          unavailableDates.push(d.toISOString().split('T')[0]);
        }
      });

      res.json({
        success: true,
        data: {
          available: conflicts.length === 0,
          conflicts: conflicts.length,
          unavailable_dates: [...new Set(unavailableDates)].sort(),
          message: conflicts.length > 0 ? 'Date range conflicts with existing bookings' : 'Date range is available'
        }
      });
    } catch (error) {
      console.error('Error checking date range availability:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to check availability',
        error: error.message
      });
    }
  }

  // Create a rental request
  static async createRentalRequest(req, res) {
    try {
      const { id: productId } = req.params;
      const { start_date, end_date, total_price, message } = req.body;
      const renterId = req.user.id;

      // Check if product exists and get owner
      const product = await Product.findById(productId);
      if (!product) {
        return res.status(404).json({
          success: false,
          message: 'Product not found'
        });
      }

      // Check if user is trying to rent their own product
      if (product.owner_id === renterId) {
        return res.status(400).json({
          success: false,
          message: 'You cannot rent your own product'
        });
      }

      // Check if product is available for the requested dates
      const isAvailable = await Product.getAvailability(productId, start_date, end_date);
      if (!isAvailable) {
        return res.status(400).json({
          success: false,
          message: 'Product is not available for the selected dates'
        });
      }

      // Check if rental request already exists for this product and dates
      const existingRequest = await db('rental_requests')
        .where({
          product_id: productId,
          renter_id: renterId,
          start_date,
          end_date
        })
        .first();

      if (existingRequest) {
        return res.status(400).json({
          success: false,
          message: 'You have already submitted a rental request for this product and date range'
        });
      }

      // Create rental request
      const rentalRequestData = {
        product_id: productId,
        renter_id: renterId,
        owner_id: product.owner_id,
        start_date,
        end_date,
        total_price,
        security_deposit: product.security_deposit || 0,
        message: message || null,
        status: 'pending'
      };

      const [rentalRequest] = await db('rental_requests')
        .insert(rentalRequestData)
        .returning('*');

      // Get renter details for response
      const renter = await db('users')
        .where({ id: renterId })
        .select('first_name', 'last_name', 'profile_image_url')
        .first();

      res.status(201).json({
        success: true,
        data: {
          ...rentalRequest,
          renter_name: `${renter.first_name} ${renter.last_name}`,
          renter_image: renter.profile_image_url
        },
        message: 'Rental request created successfully'
      });
    } catch (error) {
      console.error('Error creating rental request:', error);
      
      // Handle unique constraint violation
      if (error.code === '23505' && error.constraint === 'rental_requests_product_id_renter_id_start_date_end_date_unique') {
        return res.status(400).json({
          success: false,
          message: 'You have already submitted a rental request for this product and date range'
        });
      }
      
      res.status(500).json({
        success: false,
        message: 'Failed to create rental request',
        error: error.message
      });
    }
  }

  // Get rental requests (for both renters and owners)
  static async getRentalRequests(req, res) {
    try {
      const { type = 'all', status } = req.query;
      const userId = req.user.id;

      let query = db('rental_requests')
        .leftJoin('products', 'rental_requests.product_id', 'products.id')
        .leftJoin('users as renters', 'rental_requests.renter_id', 'renters.id')
        .leftJoin('users as owners', 'rental_requests.owner_id', 'owners.id')
        .select(
          'rental_requests.*',
          'products.name as product_name',
          'products.images as product_images',
          'products.daily_rate',
          'products.security_deposit as product_security_deposit',
          'products.latitude',
          'products.longitude',
          'renters.first_name as renter_first_name',
          'renters.last_name as renter_last_name',
          'renters.profile_image_url as renter_image',
          'renters.trust_score as renter_trust_score',
          'owners.first_name as owner_first_name',
          'owners.last_name as owner_last_name',
          'owners.profile_image_url as owner_image'
        );

      // Filter based on type
      if (type === 'sent') {
        // Requests sent by the user (as renter)
        query = query.where({ 'rental_requests.renter_id': userId });
      } else if (type === 'received') {
        // Requests received by the user (as owner)
        query = query.where({ 'rental_requests.owner_id': userId });
      }
      // If type === 'all', show both

      // Filter by status if provided
      if (status && status !== 'all') {
        query = query.where({ 'rental_requests.status': status });
      }

      const requests = await query
        .orderBy('rental_requests.created_at', 'desc');

      res.json({
        success: true,
        data: requests
      });
    } catch (error) {
      console.error('Error fetching rental requests:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch rental requests',
        error: error.message
      });
    }
  }

  // Update rental request status (accept/decline)
  static async updateRentalRequest(req, res) {
    try {
      const { requestId } = req.params;
      const { status, message, pickup_time_slot } = req.body;
      const userId = req.user.id;

      // Validate status
      if (!['accepted', 'declined'].includes(status)) {
        return res.status(400).json({
          success: false,
          message: 'Status must be either "accepted" or "declined"'
        });
      }

      // Check if request exists and user is the owner
      const request = await db('rental_requests')
        .where({ id: requestId, owner_id: userId })
        .first();

      if (!request) {
        return res.status(404).json({
          success: false,
          message: 'Rental request not found or you are not authorized to update it'
        });
      }

      // Check if request is still pending
      if (request.status !== 'pending') {
        return res.status(400).json({
          success: false,
          message: 'Request has already been processed'
        });
      }

      // Update request
      const updateData = {
        status,
        owner_message: message || null,
        updated_at: new Date()
      };

      // Add pickup time slot if accepting
      if (status === 'accepted' && pickup_time_slot) {
        updateData.pickup_time_slot = pickup_time_slot;
      }

      const [updatedRequest] = await db('rental_requests')
        .where({ id: requestId })
        .update(updateData)
        .returning('*');

      // If accepted, create actual rental
      if (status === 'accepted') {
        // Calculate duration in days
        const startDate = new Date(request.start_date);
        const endDate = new Date(request.end_date);
        const durationDays = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24)) + 1; // +1 to include both start and end days
        
        // Calculate daily rate
        const dailyRate = request.total_price / durationDays;

        const rentalData = {
          product_id: request.product_id,
          renter_id: request.renter_id,
          owner_id: request.owner_id,
          start_date: request.start_date,
          end_date: request.end_date,
          duration_days: durationDays,
          daily_rate: dailyRate,
          total_amount: request.total_price, // Add total_amount field
          status: 'confirmed'
        };

        await db('rentals').insert(rentalData);
      }

      res.json({
        success: true,
        data: updatedRequest,
        message: `Rental request ${status} successfully`
      });
    } catch (error) {
      console.error('Error updating rental request:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update rental request',
        error: error.message
      });
    }
  }

  // Process payment and generate OTP
  static async processPayment(req, res) {
    try {
      const { rentalRequestId } = req.params;
      const { payment_method, amount } = req.body;
      const userId = req.user.id;

      // Check if rental request exists and belongs to the user
      const rentalRequest = await db('rental_requests')
        .where({ id: rentalRequestId, renter_id: userId })
        .first();

      if (!rentalRequest) {
        return res.status(404).json({
          success: false,
          message: 'Rental request not found'
        });
      }

      // Check if already paid
      if (rentalRequest.is_paid) {
        return res.status(400).json({
          success: false,
          message: 'Payment already processed for this request'
        });
      }

      // Generate 6-digit OTP
      const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
      const paymentReference = `PAY_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Update rental request with payment and OTP info
      const [updatedRequest] = await db('rental_requests')
        .where({ id: rentalRequestId })
        .update({
          is_paid: true,
          payment_date: new Date(),
          payment_method: payment_method,
          payment_reference: paymentReference,
          otp_code: otpCode,
          otp_generated_at: new Date(),
          rental_status: 'paid'
        })
        .returning('*');

      res.json({
        success: true,
        data: {
          otp_code: otpCode,
          payment_reference: paymentReference,
          rental_request: updatedRequest
        },
        message: 'Payment processed successfully and OTP generated'
      });

    } catch (error) {
      console.error('Error processing payment:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to process payment',
        error: error.message
      });
    }
  }

  // Verify OTP and rent out product
  static async rentOutProduct(req, res) {
    try {
      const { rentalRequestId } = req.params;
      const { otp_code } = req.body;
      const userId = req.user.id;

      // Check if rental request exists and belongs to the owner
      const rentalRequest = await db('rental_requests')
        .where({ id: rentalRequestId, owner_id: userId })
        .first();

      if (!rentalRequest) {
        return res.status(404).json({
          success: false,
          message: 'Rental request not found'
        });
      }

      // Check if payment is completed
      if (!rentalRequest.is_paid) {
        return res.status(400).json({
          success: false,
          message: 'Payment not completed for this request'
        });
      }

      // Check if already rented out
      if (rentalRequest.rental_status === 'rented_out') {
        return res.status(400).json({
          success: false,
          message: 'Product already rented out'
        });
      }

      // Verify OTP
      if (rentalRequest.otp_code !== otp_code) {
        return res.status(400).json({
          success: false,
          message: 'Invalid OTP code'
        });
      }

      // Check if OTP is expired (24 hours)
      const otpAge = Date.now() - new Date(rentalRequest.otp_generated_at).getTime();
      const otpExpiry = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

      if (otpAge > otpExpiry) {
        return res.status(400).json({
          success: false,
          message: 'OTP has expired. Please request a new payment.'
        });
      }

      // Update rental request status
      const [updatedRequest] = await db('rental_requests')
        .where({ id: rentalRequestId })
        .update({
          otp_verified: true,
          otp_verified_at: new Date(),
          rental_status: 'rented_out',
          rented_out_at: new Date()
        })
        .returning('*');

      // Create rental record
      const rentalData = {
        product_id: rentalRequest.product_id,
        renter_id: rentalRequest.renter_id,
        owner_id: rentalRequest.owner_id,
        start_date: rentalRequest.start_date,
        end_date: rentalRequest.end_date,
        duration_days: Math.ceil((new Date(rentalRequest.end_date) - new Date(rentalRequest.start_date)) / (1000 * 60 * 60 * 24)),
        daily_rate: rentalRequest.total_price / Math.ceil((new Date(rentalRequest.end_date) - new Date(rentalRequest.start_date)) / (1000 * 60 * 60 * 24)),
        total_amount: rentalRequest.total_price,
        status: 'active',
      };

      const [rental] = await db('rentals')
        .insert(rentalData)
        .returning('*');

      res.json({
        success: true,
        data: {
          rental_request: updatedRequest,
          rental: rental
        },
        message: 'Product successfully rented out!'
      });

    } catch (error) {
      console.error('Error renting out product:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to rent out product',
        error: error.message
      });
    }
  }

  // Rentee initiates return: generate return OTP for owner to share back
  static async initiateReturn(req, res) {
    try {
      const { rentalRequestId } = req.params;
      const userId = req.user.id; // rentee

      const rentalRequest = await db('rental_requests')
        .where({ id: rentalRequestId, renter_id: userId })
        .first();

      if (!rentalRequest) {
        return res.status(404).json({ success: false, message: 'Rental request not found' });
      }

      if (rentalRequest.rental_status !== 'rented_out') {
        return res.status(400).json({ success: false, message: 'Return can only be initiated when rented out' });
      }

      // Generate new return OTP
      const returnOtp = Math.floor(100000 + Math.random() * 900000).toString();

      const [updated] = await db('rental_requests')
        .where({ id: rentalRequestId })
        .update({
          return_otp_code: returnOtp,
          return_otp_generated_at: new Date()
        })
        .returning(['id']);

      res.json({ success: true, message: 'Return initiated. Ask owner for the OTP.', data: { id: updated.id } });
    } catch (error) {
      console.error('Error initiating return:', error);
      res.status(500).json({ success: false, message: 'Failed to initiate return', error: error.message });
    }
  }

  // Rentee verifies return OTP to mark as returned
  static async verifyReturnOtp(req, res) {
    try {
      const { rentalRequestId } = req.params;
      const { otp_code } = req.body;
      const userId = req.user.id; // rentee

      const rentalRequest = await db('rental_requests')
        .where({ id: rentalRequestId, renter_id: userId })
        .first();

      if (!rentalRequest) {
        return res.status(404).json({ success: false, message: 'Rental request not found' });
      }

      if (rentalRequest.rental_status !== 'rented_out') {
        return res.status(400).json({ success: false, message: 'Invalid state for return' });
      }

      if (!rentalRequest.return_otp_code || rentalRequest.return_otp_code !== otp_code) {
        return res.status(400).json({ success: false, message: 'Invalid return OTP' });
      }

      // Optional: expiry check similar to pickup
      if (rentalRequest.return_otp_generated_at) {
        const age = Date.now() - new Date(rentalRequest.return_otp_generated_at).getTime();
        const expiry = 24 * 60 * 60 * 1000;
        if (age > expiry) {
          return res.status(400).json({ success: false, message: 'Return OTP expired' });
        }
      }

      const [updatedRequest] = await db('rental_requests')
        .where({ id: rentalRequestId })
        .update({
          rental_status: 'returned',
          return_otp_verified_at: new Date(),
          returned_at: new Date()
        })
        .returning('*');

      // Update rentals row if exists
      await db('rentals')
        .where({ product_id: updatedRequest.product_id, renter_id: updatedRequest.renter_id, owner_id: updatedRequest.owner_id })
        .andWhere('status', 'active')
        .update({ status: 'completed', returned_at: new Date() });

      res.json({ success: true, message: 'Return verified and rental marked as returned', data: updatedRequest });
    } catch (error) {
      console.error('Error verifying return OTP:', error);
      res.status(500).json({ success: false, message: 'Failed to verify return OTP', error: error.message });
    }
  }

  // Get active rentals for a user
  static async getActiveRentals(req, res) {
    try {
      const userId = req.user.id;

      // Consider only currently renting; exclude 'paid' (ready for pickup)
      const activeRequests = await db('rental_requests')
        .leftJoin('products', 'rental_requests.product_id', 'products.id')
        .leftJoin('users as owners', 'rental_requests.owner_id', 'owners.id')
        .select(
          'rental_requests.*',
          'products.name as product_name',
          'products.images as product_images',
          'owners.first_name as owner_first_name',
          'owners.last_name as owner_last_name'
        )
        .where({ 'rental_requests.renter_id': userId })
        .whereIn('rental_requests.rental_status', ['rented_out', 'active']);

      const getFirstImage = (images) => {
        try {
          if (!images) return null;
          if (Array.isArray(images)) return images[0] || null;
          if (typeof images === 'string') {
            const trimmed = images.trim();
            if (trimmed.startsWith('[')) {
              const arr = JSON.parse(trimmed);
              return Array.isArray(arr) ? (arr[0] || null) : null;
            }
            return trimmed;
          }
          return null;
        } catch (_e) {
          return null;
        }
      };

      const formattedRentals = activeRequests.map(request => ({
        id: request.id,
        product_name: request.product_name,
        product_image: getFirstImage(request.product_images),
        start_date: request.start_date,
        end_date: request.end_date,
        status: request.rental_status,
        owner_name: `${request.owner_first_name} ${request.owner_last_name}`,
        otp_code: request.otp_code,
        total_price: request.total_price
      }));

      res.json({ success: true, data: formattedRentals });
    } catch (error) {
      console.error('Error getting active rentals:', error);
      res.status(500).json({ success: false, message: 'Failed to get active rentals', error: error.message });
    }
  }

  // AI Suggest product details from an uploaded image (base64 payload)
  static async aiSuggestProduct(req, res) {
    try {
      // Accept either multipart file (handled by multer) as req.file.buffer
      // or JSON payload with base64 string at req.body.image
      let base64Image = null;

      if (req.file && req.file.buffer) {
        // Buffer to base64
        base64Image = req.file.buffer.toString('base64');
      } else if (req.body && req.body.image) {
        // If the client sends data URI like "data:image/jpeg;base64,..." strip prefix
        const raw = req.body.image;
        base64Image = raw.startsWith('data:') ? raw.split(',')[1] : raw;
      }

      if (!base64Image) {
        return res.status(400).json({ success: false, message: 'No image provided' });
      }

      const suggestion = await visionService.analyzeImage(base64Image);

      return res.json({
        success: true,
        data: {
          name: suggestion.name || null,
          description: suggestion.description || null,
          specifications: suggestion.specifications || null
        }
      });
    } catch (error) {
      console.error('aiSuggestProduct error:', error);
      return res.status(500).json({ success: false, message: 'Failed to process image', error: error.message });
    }
  }

  // Get rented out items for a user (items they own that are rented out)
  static async getRentedOutItems(req, res) {
    try {
      const userId = req.user.id;

      // Get rental requests where user is the owner and status is rented out
      const rentedOutRequests = await db('rental_requests')
        .leftJoin('products', 'rental_requests.product_id', 'products.id')
        .leftJoin('users as renters', 'rental_requests.renter_id', 'renters.id')
        .select(
          'rental_requests.*',
          'products.name as product_name',
          'products.images as product_images',
          'renters.first_name as renter_first_name',
          'renters.last_name as renter_last_name',
          'renters.trust_score as renter_trust_score'
        )
        .where({ 'rental_requests.owner_id': userId })
        .whereIn('rental_requests.rental_status', ['rented_out', 'active']);

      // Format the response
      const formattedItems = rentedOutRequests.map(request => ({
        id: request.id,
        product_name: request.product_name,
        product_image: (() => {
          const imgs = request.product_images;
          if (!imgs) return null;
          if (Array.isArray(imgs)) return imgs[0] || null;
          if (typeof imgs === 'string') {
            const s = imgs.trim();
            if (s.startsWith('[') || s.startsWith('{')) {
              try {
                const parsed = JSON.parse(s);
                if (Array.isArray(parsed)) return parsed[0] || null;
                if (parsed && typeof parsed === 'object' && parsed.url) return parsed.url;
              } catch (e) {
                // fall through to return the raw string
              }
            }
            return s;
          }
          return null;
        })(),
        start_date: request.start_date,
        end_date: request.end_date,
        status: request.rental_status,
        renter_name: `${request.renter_first_name} ${request.renter_last_name}`,
        otp_code: request.otp_code,
        total_price: request.total_price,
        created_at: request.created_at,
        return_otp_code: request.return_otp_code,
        return_otp_generated_at: request.return_otp_generated_at
      }));

      res.json({
        success: true,
        data: formattedItems
      });
    } catch (error) {
      console.error('Error fetching rented out items:', error);
      res.status(500).json({
        success: false,
        message: 'Error fetching rented out items',
        error: error.message
      });
    }
  }

  static async createDispute(req, res) {
    try {
      const { rentalRequestId } = req.params;
      const { reason, description, photos } = req.body;
      const userId = req.user.id;

      const rentalRequest = await db('rental_requests')
        .where({ id: rentalRequestId })
        .first();

      if (!rentalRequest) {
        return res.status(404).json({ success: false, message: 'Rental request not found' });
      }

      // Only owner can raise dispute on return per the flow
      if (rentalRequest.owner_id !== userId) {
        return res.status(403).json({ success: false, message: 'Not authorized to raise dispute' });
      }

      const [dispute] = await db('rental_disputes')
        .insert({
          rental_request_id: rentalRequestId,
          raised_by: 'owner',
          reason,
          description: description || null,
          photos: photos || null,
          status: 'open'
        })
        .returning('*');

      res.json({ success: true, data: dispute, message: 'Dispute created' });
    } catch (error) {
      console.error('Error creating dispute:', error);
      res.status(500).json({ success: false, message: 'Failed to create dispute', error: error.message });
    }
  }
}

module.exports = ProductController;
