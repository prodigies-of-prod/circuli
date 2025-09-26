exports.up = function(knex) {
  return knex.schema.alterTable('rental_requests', function(table) {
    table.string('return_otp_code', 6).nullable();
    table.timestamp('return_otp_generated_at').nullable();
    table.timestamp('return_otp_verified_at').nullable();
  });
};

exports.down = function(knex) {
  return knex.schema.alterTable('rental_requests', function(table) {
    table.dropColumn('return_otp_code');
    table.dropColumn('return_otp_generated_at');
    table.dropColumn('return_otp_verified_at');
  });
}; 