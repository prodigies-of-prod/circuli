exports.up = function(knex) {
  return knex.schema.alterTable('products', function(table) {
    // Change specifications column from JSON to TEXT
    table.text('specifications').alter();
  });
};

exports.down = function(knex) {
  return knex.schema.alterTable('products', function(table) {
    // Revert specifications column back to JSON
    table.json('specifications').alter();
  });
};
