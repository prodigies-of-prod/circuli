const db = require('../config/database');

class Category {
  static async create(categoryData) {
    const [category] = await db('categories')
      .insert(categoryData)
      .returning('*');
    return category;
  }

  static async findAll() {
    return await db('categories')
      .where({ is_active: true })
      .select('*')
      .orderBy('name');
  }

  static async findById(id) {
    const [category] = await db('categories')
      .where({ id })
      .select('*');
    return category;
  }

  static async findBySlug(slug) {
    const [category] = await db('categories')
      .where({ slug })
      .select('*');
    return category;
  }

  static async update(id, updates) {
    const [category] = await db('categories')
      .where({ id })
      .update(updates)
      .returning('*');
    return category;
  }

  static async delete(id) {
    return await db('categories')
      .where({ id })
      .del();
  }
}

module.exports = Category;
