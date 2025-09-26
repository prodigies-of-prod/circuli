exports.up = function(knex) {
  return knex.schema.alterTable('rental_requests', function(table) {
    // Payment related fields
    table.boolean('is_paid').defaultTo(false);
    table.timestamp('payment_date').nullable();
    table.string('payment_method', 50).nullable(); // 'card', 'upi', 'wallet', etc.
    table.string('payment_reference', 100).nullable(); // Mock payment reference
    
    // OTP related fields
    table.string('otp_code', 6).nullable(); // 6-digit OTP
    table.timestamp('otp_generated_at').nullable();
    table.timestamp('otp_verified_at').nullable();
    table.boolean('otp_verified').defaultTo(false);
    
    // Rental status fields
    table.enum('rental_status', ['pending', 'paid', 'otp_verified', 'rented_out', 'returned', 'cancelled']).defaultTo('pending');
    table.timestamp('rented_out_at').nullable();
    table.timestamp('returned_at').nullable();
  });
};

exports.down = function(knex) {
  return knex.schema.alterTable('rental_requests', function(table) {
    table.dropColumn('is_paid');
    table.dropColumn('payment_date');
    table.dropColumn('payment_method');
    table.dropColumn('payment_reference');
    table.dropColumn('otp_code');
    table.dropColumn('otp_generated_at');
    table.dropColumn('otp_verified_at');
    table.dropColumn('otp_verified');
    table.dropColumn('rental_status');
    table.dropColumn('rented_out_at');
    table.dropColumn('returned_at');
  });
};
