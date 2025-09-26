exports.up = async function(knex) {
  const hasDurationDays = await knex.schema.hasColumn('rentals', 'duration_days');
  if (!hasDurationDays) {
    await knex.schema.alterTable('rentals', function(table) {
      table.integer('duration_days').nullable();
    });
  }

  const hasTotalAmount = await knex.schema.hasColumn('rentals', 'total_amount');
  if (!hasTotalAmount) {
    await knex.schema.alterTable('rentals', function(table) {
      table.decimal('total_amount', 10, 2).nullable();
    });
  }
};

exports.down = async function(knex) {
  // No-op: keep columns if added
}; 