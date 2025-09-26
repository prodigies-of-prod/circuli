#!/usr/bin/env node

/**
 * Database Setup Script
 * Helps configure database connection and run migrations
 */

require('dotenv').config();
const knex = require('knex');
const config = require('./knexfile');

async function setupDatabase() {
  console.log('🚀 Setting up RentHub Database...\n');

  // Check environment variables
  console.log('📋 Environment Variables:');
  console.log(`   NODE_ENV: ${process.env.NODE_ENV || 'development'}`);
  console.log(`   DB_HOST: ${process.env.DB_HOST || 'localhost'}`);
  console.log(`   DB_PORT: ${process.env.DB_PORT || '5432'}`);
  console.log(`   DB_NAME: ${process.env.DB_NAME || 'renthub_db'}`);
  console.log(`   DB_USER: ${process.env.DB_USER || 'postgres'}`);
  console.log(`   DB_PASSWORD: ${process.env.DB_PASSWORD ? '***' : 'NOT SET'}\n`);

  const environment = process.env.NODE_ENV || 'development';
  const dbConfig = config[environment];

  // Create database connection
  const db = knex(dbConfig);

  try {
    // Test connection
    console.log('🔗 Testing database connection...');
    await db.raw('SELECT 1');
    console.log('✅ Database connection successful!\n');

    // Run migrations
    console.log('📦 Running database migrations...');
    await db.migrate.latest();
    console.log('✅ Migrations completed!\n');

    // Run seeds (optional)
    if (process.argv.includes('--seed')) {
      console.log('🌱 Running database seeds...');
      await db.seed.run();
      console.log('✅ Seeds completed!\n');
    }

    console.log('🎉 Database setup completed successfully!');
    console.log('\n📝 Next steps:');
    console.log('   1. Start the server: npm start');
    console.log('   2. Test API endpoints');
    console.log('   3. Check health endpoint: http://localhost:3001/health');

  } catch (error) {
    console.error('❌ Database setup failed:', error.message);
    console.error('\n💡 Troubleshooting tips:');
    console.error('   1. Make sure PostgreSQL is running');
    console.error('   2. Check database credentials in .env file');
    console.error('   3. Ensure database exists');
    console.error('   4. Verify network connectivity');
    process.exit(1);
  } finally {
    await db.destroy();
  }
}

// Run setup
setupDatabase();
