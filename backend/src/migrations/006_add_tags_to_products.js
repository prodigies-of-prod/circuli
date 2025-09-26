exports.up = function(knex) {
  return knex.schema.alterTable('products', function(table) {
    table.specificType('tags', 'text[]').nullable().comment('Array of predefined tags');
  });
};

exports.down = function(knex) {
  return knex.schema.alterTable('products', function(table) {
    table.dropColumn('tags');
  });
};
