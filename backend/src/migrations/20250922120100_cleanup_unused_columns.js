exports.up = function(knex) {
  return knex.schema.alterTable('rentals', function(table) {
    // Remove unused columns that are not referenced in the codebase
    table.dropColumn('notes');
    table.dropColumn('confirmed_at');
    table.dropColumn('picked_up_at');
    table.dropColumn('duration_days'); // Can be calculated from dates
  });
};

exports.down = function(knex) {
  return knex.schema.alterTable('rentals', function(table) {
    // Restore columns if needed
    table.text('notes').nullable();
    table.timestamp('confirmed_at').nullable();
    table.timestamp('picked_up_at').nullable();
    table.integer('duration_days').nullable();
  });
};
