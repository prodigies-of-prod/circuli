const db = require('../config/database');

class User {
  static async create(userData) {
    const [user] = await db('users')
      .insert(userData)
      .returning('*');
    return user;
  }

  static async findByEmail(email) {
    const [user] = await db('users')
      .where({ email })
      .select('*');
    return user;
  }

  static async findById(id) {
    const [user] = await db('users')
      .where({ id })
      .select('*');
    return user;
  }

  static async update(id, updates) {
    const [user] = await db('users')
      .where({ id })
      .update(updates)
      .returning('*');
    return user;
  }

  static async delete(id) {
    return await db('users')
      .where({ id })
      .del();
  }

  static async getProductsByOwner(ownerId, page = 1, limit = 10) {
    const offset = (page - 1) * limit;
    
    const products = await db('products')
      .where({ owner_id: ownerId })
      .select('*')
      .limit(limit)
      .offset(offset)
      .orderBy('created_at', 'desc');

    const total = await db('products')
      .where({ owner_id: ownerId })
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

  static async getRentalsByUser(userId, page = 1, limit = 10) {
    const offset = (page - 1) * limit;
    
    const rentals = await db('rentals')
      .where({ renter_id: userId })
      .orWhere({ owner_id: userId })
      .select('*')
      .limit(limit)
      .offset(offset)
      .orderBy('created_at', 'desc');

    const total = await db('rentals')
      .where({ renter_id: userId })
      .orWhere({ owner_id: userId })
      .count('* as count')
      .first();

    return {
      rentals,
      pagination: {
        page,
        limit,
        total: parseInt(total.count),
        pages: Math.ceil(total.count / limit)
      }
    };
  }
}

module.exports = User;
