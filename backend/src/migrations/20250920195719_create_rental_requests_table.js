exports.up = function(knex) {
  return knex.schema.createTable('rental_requests', function(table) {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('product_id').references('id').inTable('products').onDelete('CASCADE');
    table.uuid('renter_id').references('id').inTable('users').onDelete('CASCADE');
    table.uuid('owner_id').references('id').inTable('users').onDelete('CASCADE');
    table.date('start_date').notNullable();
    table.date('end_date').notNullable();
    table.decimal('total_price', 10, 2).notNullable();
    table.text('message').nullable(); // Message from renter
    table.text('owner_message').nullable(); // Response from owner
    table.enum('status', ['pending', 'accepted', 'declined']).defaultTo('pending');
    table.timestamps(true, true);
    
    table.index(['product_id']);
    table.index(['renter_id']);
    table.index(['owner_id']);
    table.index(['status']);
    table.index(['created_at']);
    
    // Ensure no duplicate requests for same product and dates
    table.unique(['product_id', 'renter_id', 'start_date', 'end_date']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('rental_requests');
};