exports.up = function(knex) {
  return knex.schema.alterTable('rentals', function(table) {
    table.decimal('total_price', 10, 2).nullable();
  });
};

exports.down = function(knex) {
  return knex.schema.alterTable('rentals', function(table) {
    table.dropColumn('total_price');
  });
};