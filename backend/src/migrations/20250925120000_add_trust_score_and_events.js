exports.up = function(knex) {
  return knex.schema
    .table('users', function(table) {
      table.integer('trust_score').notNullable().defaultTo(50);
    })
    .createTable('trust_score_events', function(table) {
      table.increments('id').primary();
      // users.id is a uuid in this schema, so user_id should be uuid too
      table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
      table.string('event_type').notNullable();
      table.integer('score_change').notNullable();
      table.text('note');
      table.timestamp('created_at').defaultTo(knex.fn.now());
    });
};

exports.down = function(knex) {
  return knex.schema
    .dropTableIfExists('trust_score_events')
    .table('users', function(table) {
      table.dropColumn('trust_score');
    });
};
