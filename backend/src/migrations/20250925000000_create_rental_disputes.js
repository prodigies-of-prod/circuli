exports.up = function(knex) {
  return knex.schema.createTable('rental_disputes', function(table) {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('rental_request_id').references('id').inTable('rental_requests').onDelete('CASCADE');
    table.enum('raised_by', ['owner', 'rentee']).notNullable();
    table.text('reason').notNullable();
    table.text('description').nullable();
    table.jsonb('photos').nullable();
    table.enum('status', ['open', 'resolved', 'dismissed']).defaultTo('open');
    table.timestamps(true, true);

    table.index(['rental_request_id']);
    table.index(['status']);
    table.index(['created_at']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('rental_disputes');
}; 