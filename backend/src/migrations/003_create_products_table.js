exports.up = function(knex) {
  return knex.schema.createTable('products', function(table) {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('owner_id').references('id').inTable('users').onDelete('CASCADE');
    table.uuid('category_id').references('id').inTable('categories').onDelete('SET NULL');
    table.string('name').notNullable();
    table.text('description').nullable();
    table.decimal('daily_rate', 10, 2).notNullable();
    table.decimal('security_deposit', 10, 2).nullable();
    table.string('condition').defaultTo('good'); // excellent, good, fair, poor
    table.json('images').nullable(); // Array of image URLs
    table.json('specifications').nullable(); // JSON object for specs
    table.json('location').nullable(); // { address, city, state, coordinates }
    table.decimal('latitude', 10, 8).nullable();
    table.decimal('longitude', 11, 8).nullable();
    table.boolean('is_available').defaultTo(true);
    table.boolean('is_featured').defaultTo(false);
    table.decimal('rating', 3, 2).defaultTo(0);
    table.integer('review_count').defaultTo(0);
    table.timestamps(true, true);
    
    table.index(['owner_id']);
    table.index(['category_id']);
    table.index(['is_available']);
    table.index(['is_featured']);
    table.index(['latitude', 'longitude']);
    table.index(['rating']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('products');
};
