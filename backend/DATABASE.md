# Database Setup Guide

This guide helps you set up the PostgreSQL database for RentHub Backend.

## Prerequisites

- PostgreSQL 12+ installed and running
- Node.js 16+ installed
- Environment variables configured

## Quick Setup

### 1. Create Environment File

```bash
# Copy the example environment file
cp env.example .env

# Edit the .env file with your database credentials
nano .env
```

### 2. Configure Database Settings

Edit your `.env` file with the correct database settings:

```bash
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=renthub_db
DB_USER=postgres
DB_PASSWORD=your_password_here
```

### 3. Create Database

```bash
# Create the database (if it doesn't exist)
npm run db:create

# Or manually with psql
createdb renthub_db
```

### 4. Run Setup Script

```bash
# Run migrations and setup
npm run setup-db

# Run migrations with sample data
npm run setup-db-seed
```

## Manual Setup

### 1. Install PostgreSQL

**macOS (Homebrew):**
```bash
brew install postgresql
brew services start postgresql
```

**Ubuntu/Debian:**
```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

**Windows:**
Download from [postgresql.org](https://www.postgresql.org/download/windows/)

### 2. Create Database and User

```sql
-- Connect to PostgreSQL as superuser
psql -U postgres

-- Create database
CREATE DATABASE renthub_db;

-- Create user (optional)
CREATE USER renthub_user WITH PASSWORD 'your_password';

-- Grant privileges
GRANT ALL PRIVILEGES ON DATABASE renthub_db TO renthub_user;

-- Exit psql
\q
```

### 3. Run Migrations

```bash
# Run all migrations
npm run migrate

# Run seeds (sample data)
npm run seed
```

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run setup-db` | Run migrations and setup database |
| `npm run setup-db-seed` | Run migrations with sample data |
| `npm run migrate` | Run database migrations |
| `npm run seed` | Run database seeds |
| `npm run db:create` | Create database |
| `npm run db:drop` | Drop database |
| `npm run db:reset` | Reset database (drop, create, migrate, seed) |

## Environment Variables

### Required Variables

```bash
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=renthub_db
DB_USER=postgres
DB_PASSWORD=your_password

# Server
NODE_ENV=development
PORT=3001
```

### Optional Variables

```bash
# JWT
JWT_SECRET=your_super_secret_jwt_key_here
JWT_EXPIRES_IN=7d

# CORS
FRONTEND_URL=http://localhost:8081

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

## Database Schema

The database includes the following tables:

- **users** - User accounts and profiles
- **categories** - Product categories
- **products** - Rental equipment listings
- **rentals** - Confirmed rental transactions
- **rental_requests** - Pending rental requests
- **reviews** - Product and user reviews

## Troubleshooting

### Connection Issues

1. **Check PostgreSQL is running:**
   ```bash
   # macOS
   brew services list | grep postgresql
   
   # Linux
   sudo systemctl status postgresql
   ```

2. **Test connection:**
   ```bash
   psql -h localhost -p 5432 -U postgres -d renthub_db
   ```

3. **Check environment variables:**
   ```bash
   node -e "require('dotenv').config(); console.log(process.env.DB_HOST)"
   ```

### Permission Issues

1. **Grant database privileges:**
   ```sql
   GRANT ALL PRIVILEGES ON DATABASE renthub_db TO your_user;
   ```

2. **Check user permissions:**
   ```sql
   \du your_user
   ```

### Migration Issues

1. **Reset migrations:**
   ```bash
   npm run db:reset
   ```

2. **Check migration status:**
   ```bash
   npx knex migrate:status
   ```

3. **Rollback migrations:**
   ```bash
   npx knex migrate:rollback
   ```

## Production Setup

### 1. Environment Variables

Set production environment variables:

```bash
NODE_ENV=production
DB_HOST=your_production_host
DB_PORT=5432
DB_NAME=renthub_prod_db
DB_USER=renthub_prod_user
DB_PASSWORD=secure_production_password
```

### 2. SSL Configuration

For production, ensure SSL is configured:

```bash
# In knexfile.js production config
ssl: { rejectUnauthorized: false }
```

### 3. Connection Pooling

Production uses optimized connection pooling:

```javascript
pool: {
  min: 2,
  max: 10,
  acquireTimeoutMillis: 10000,
  createTimeoutMillis: 10000,
  destroyTimeoutMillis: 5000,
  idleTimeoutMillis: 30000
}
```

## Backup and Restore

### Backup Database

```bash
# Create backup
pg_dump -h localhost -U postgres renthub_db > backup_$(date +%Y%m%d_%H%M%S).sql

# Compressed backup
pg_dump -h localhost -U postgres renthub_db | gzip > backup_$(date +%Y%m%d_%H%M%S).sql.gz
```

### Restore Database

```bash
# Restore from backup
psql -h localhost -U postgres renthub_db < backup_file.sql

# Restore compressed backup
gunzip -c backup_file.sql.gz | psql -h localhost -U postgres renthub_db
```

## Health Check

Test database connectivity:

```bash
# Check health endpoint
curl http://localhost:3001/health

# Test database connection
node -e "
const db = require('./src/config/database');
db.raw('SELECT 1').then(() => {
  console.log('✅ Database connection OK');
  process.exit(0);
}).catch(err => {
  console.error('❌ Database connection failed:', err.message);
  process.exit(1);
});
"
```

## Support

For database-related issues:

1. Check PostgreSQL logs
2. Verify environment variables
3. Test network connectivity
4. Check user permissions
5. Review migration status

Common error codes:
- `28000` - Authentication failed
- `3D000` - Database does not exist
- `08006` - Connection failure
