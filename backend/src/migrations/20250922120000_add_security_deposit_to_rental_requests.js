exports.up = function(knex) {
  return knex.schema.alterTable('rental_requests', function(table) {
    // Add security deposit from product
    table.decimal('security_deposit', 10, 2).nullable();
  });
};

exports.down = function(knex) {
  return knex.schema.alterTable('rental_requests', function(table) {
    table.dropColumn('security_deposit');
  });
};
