exports.up = function(knex) {
  return knex.schema.alterTable('rental_requests', function(table) {
    table.string('pickup_time_slot', 50).nullable();
  });
};

exports.down = function(knex) {
  return knex.schema.alterTable('rental_requests', function(table) {
    table.dropColumn('pickup_time_slot');
  });
};