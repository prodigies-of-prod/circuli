exports.up = function(knex) {
  return knex.schema.createTable('rentals', function(table) {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('product_id').references('id').inTable('products').onDelete('CASCADE');
    table.uuid('renter_id').references('id').inTable('users').onDelete('CASCADE');
    table.uuid('owner_id').references('id').inTable('users').onDelete('CASCADE');
    table.date('start_date').notNullable();
    table.date('end_date').notNullable();
    table.integer('duration_days').notNullable();
    table.decimal('daily_rate', 10, 2).notNullable();
    table.decimal('total_amount', 10, 2).notNullable();
    table.decimal('security_deposit', 10, 2).nullable();
    table.string('status').defaultTo('pending'); // pending, confirmed, active, completed, cancelled
    table.text('notes').nullable();
    table.timestamp('confirmed_at').nullable();
    table.timestamp('picked_up_at').nullable();
    table.timestamp('returned_at').nullable();
    table.timestamps(true, true);
    
    table.index(['product_id']);
    table.index(['renter_id']);
    table.index(['owner_id']);
    table.index(['status']);
    table.index(['start_date', 'end_date']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('rentals');
};
