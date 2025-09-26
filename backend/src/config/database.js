const knex = require('knex');
const config = require('../../knexfile');

const environment = process.env.NODE_ENV || 'development';
const dbConfig = config[environment];

// Log database configuration (without password)
console.log('🔗 Database Configuration:');
console.log(`   Environment: ${environment}`);
console.log(`   Host: ${dbConfig.connection.host}`);
console.log(`   Port: ${dbConfig.connection.port}`);
console.log(`   Database: ${dbConfig.connection.database}`);
console.log(`   User: ${dbConfig.connection.user}`);

const db = knex(dbConfig);

// Test database connection with retry logic
const testConnection = async (retries = 5, delay = 2000) => {
  for (let i = 0; i < retries; i++) {
    try {
      await db.raw('SELECT 1');
      console.log('✅ Database connected successfully');
      return;
    } catch (err) {
      console.error(`❌ Database connection attempt ${i + 1}/${retries} failed:`, err.message);
      
      if (i === retries - 1) {
        console.error('❌ All database connection attempts failed');
        console.error('💡 Please check:');
        console.error('   1. PostgreSQL is running');
        console.error('   2. Database credentials in .env file');
        console.error('   3. Database exists');
        console.error('   4. Network connectivity');
        process.exit(1);
      }
      
      console.log(`⏳ Retrying in ${delay/1000} seconds...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
};

// Test connection
testConnection();

module.exports = db;
