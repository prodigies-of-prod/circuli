exports.up = function(knex) {
  return knex.schema.createTable('reviews', function(table) {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('product_id').references('id').inTable('products').onDelete('CASCADE');
    table.uuid('rental_id').references('id').inTable('rentals').onDelete('CASCADE');
    table.uuid('reviewer_id').references('id').inTable('users').onDelete('CASCADE');
    table.uuid('reviewee_id').references('id').inTable('users').onDelete('CASCADE');
    table.integer('rating').notNullable(); // 1-5 stars
    table.text('comment').nullable();
    table.string('review_type').defaultTo('product'); // product, owner, renter
    table.timestamps(true, true);
    
    table.index(['product_id']);
    table.index(['rental_id']);
    table.index(['reviewer_id']);
    table.index(['reviewee_id']);
    table.index(['review_type']);
    
    // Ensure one review per rental
    table.unique(['rental_id', 'reviewer_id', 'review_type']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('reviews');
};
