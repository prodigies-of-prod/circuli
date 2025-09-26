exports.up = function(knex) {
  return knex.schema
    .createTable('chats', function(table) {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('product_id').references('id').inTable('products').onDelete('CASCADE');
      table.uuid('renter_id').references('id').inTable('users').onDelete('CASCADE');
      table.uuid('owner_id').references('id').inTable('users').onDelete('CASCADE');
      table.timestamp('last_message_at').nullable();
      table.text('last_message_preview').nullable();
      table.uuid('last_message_by').references('id').inTable('users').onDelete('SET NULL');
      table.integer('unread_count_renter').defaultTo(0);
      table.integer('unread_count_owner').defaultTo(0);
      table.timestamps(true, true);
      
      table.index(['product_id']);
      table.index(['renter_id']);
      table.index(['owner_id']);
      table.index(['last_message_at']);
      
      // Ensure one chat per product between renter and owner
      table.unique(['product_id', 'renter_id', 'owner_id']);
    })
    .createTable('chat_messages', function(table) {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('chat_id').references('id').inTable('chats').onDelete('CASCADE');
      table.uuid('sender_id').references('id').inTable('users').onDelete('CASCADE');
      table.text('message').notNullable();
      table.enum('message_type', ['text', 'image', 'system']).defaultTo('text');
      table.boolean('is_read').defaultTo(false);
      table.timestamp('read_at').nullable();
      table.timestamps(true, true);
      
      table.index(['chat_id']);
      table.index(['sender_id']);
      table.index(['created_at']);
      table.index(['is_read']);
    });
};

exports.down = function(knex) {
  return knex.schema
    .dropTable('chat_messages')
    .dropTable('chats');
};
