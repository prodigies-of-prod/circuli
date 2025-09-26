# Docker Setup for RentHub Backend

This guide explains how to run RentHub backend using Docker with proper database connection handling.

## Prerequisites

- Docker Engine 20.10+
- Docker Compose 2.0+

## Environment Variables

Create a `.env` file in the backend directory:

```bash
# Server Configuration
PORT=3001
NODE_ENV=production

# Database Configuration
DB_HOST=postgres
DB_PORT=5432
DB_NAME=renthub_db
DB_USER=postgres
DB_PASSWORD=your_secure_password

# JWT Configuration
JWT_SECRET=your_super_secret_jwt_key_here_change_in_production
JWT_EXPIRES_IN=7d

# CORS Configuration
FRONTEND_URL=http://localhost:8081

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# Google Cloud Storage (optional)
GOOGLE_CLOUD_PROJECT_ID=your-project-id
GOOGLE_CLOUD_KEY_FILE=path/to/service-account-key.json
```

## Quick Start

### Production Environment

1. **Create environment file:**
   ```bash
   cp env.example .env
   # Edit .env with your values
   ```

2. **Start services:**
   ```bash
   docker-compose up -d
   ```

3. **Run database migrations:**
   ```bash
   docker-compose exec backend npm run migrate
   ```

4. **Seed database (optional):**
   ```bash
   docker-compose exec backend npm run seed
   ```

### Development Environment

1. **Start development services:**
   ```bash
   docker-compose -f docker-compose.dev.yml up -d
   ```

2. **Run migrations:**
   ```bash
   docker-compose -f docker-compose.dev.yml exec backend-dev npm run migrate
   ```

## Database Connection

### Key Points

- **Service Names**: Docker containers use service names as hostnames
- **Production**: `DB_HOST=postgres` (service name)
- **Development**: `DB_HOST=postgres-dev` (service name)
- **Port Mapping**: External ports differ from internal ports

### Connection Details

| Environment | Service | Internal Host | Internal Port | External Port |
|-------------|---------|---------------|---------------|---------------|
| Production | postgres | postgres | 5432 | 5432 |
| Development | postgres-dev | postgres-dev | 5432 | 5433 |

### Environment Variable Override

Docker Compose automatically sets the correct database host:

```yaml
environment:
  DB_HOST: postgres  # Service name, not localhost
  DB_PORT: 5432      # Internal port
  DB_NAME: ${DB_NAME:-renthub_db}
  DB_USER: ${DB_USER:-postgres}
  DB_PASSWORD: ${DB_PASSWORD:-password}
```

## Services

### Production (`docker-compose.yml`)

- **Backend API**: `http://localhost:3001`
- **PostgreSQL**: `localhost:5432`
- **Health Check**: `http://localhost:3001/health`

### Development (`docker-compose.dev.yml`)

- **Backend API**: `http://localhost:3002`
- **PostgreSQL**: `localhost:5433`
- **Health Check**: `http://localhost:3002/health`

## Docker Commands

### Build and Run

```bash
# Build the image
docker build -t renthub-backend .

# Run with environment file
docker run -p 3001:3001 --env-file .env renthub-backend

# Run with docker-compose
docker-compose up -d
```

### Development

```bash
# Start development environment
docker-compose -f docker-compose.dev.yml up -d

# View logs
docker-compose -f docker-compose.dev.yml logs -f backend-dev

# Execute commands in container
docker-compose -f docker-compose.dev.yml exec backend-dev npm run migrate
```

### Database Operations

```bash
# Run migrations
docker-compose exec backend npm run migrate

# Run seeds
docker-compose exec backend npm run seed

# Access PostgreSQL shell
docker-compose exec postgres psql -U postgres -d renthub_db

# Test database connection
docker-compose exec backend node -e "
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

## Troubleshooting

### Database Connection Issues

1. **Check service names:**
   ```bash
   docker-compose ps
   ```

2. **Verify environment variables:**
   ```bash
   docker-compose exec backend env | grep DB_
   ```

3. **Test database connectivity:**
   ```bash
   docker-compose exec backend ping postgres
   ```

4. **Check database logs:**
   ```bash
   docker-compose logs postgres
   ```

### Common Issues

1. **"Database connection failed"**
   - Ensure PostgreSQL service is healthy
   - Check `DB_HOST` is set to service name (`postgres`)
   - Verify database credentials

2. **"Service not found"**
   - Ensure services are on the same network
   - Check service names in docker-compose.yml

3. **"Port already in use"**
   - Change external ports in docker-compose.yml
   - Stop conflicting services

### Debugging

```bash
# Check container logs
docker-compose logs backend

# Access container shell
docker-compose exec backend sh

# Check network connectivity
docker-compose exec backend nslookup postgres

# Test database connection
docker-compose exec backend psql -h postgres -U postgres -d renthub_db -c "SELECT 1"
```

## Health Checks

Both services include health checks:

- **Backend**: HTTP GET to `/health` endpoint
- **PostgreSQL**: `pg_isready` command

Check health status:
```bash
docker-compose ps
```

## Volumes

### Production
- `postgres_data`: PostgreSQL data persistence
- `uploads`: File uploads directory
- `logs`: Application logs

### Development
- `postgres_dev_data`: PostgreSQL data persistence
- `.:/app`: Source code mounting for hot reload
- `/app/node_modules`: Node modules cache
- `uploads_dev`: File uploads directory
- `logs_dev`: Application logs

## Security Features

- **Non-root user**: Application runs as `nodejs` user (UID 1001)
- **Minimal base image**: Uses Alpine Linux
- **Health checks**: Automatic container health monitoring
- **Network isolation**: Services communicate via Docker network

## Production Deployment

For production deployment:

1. **Use strong passwords** in `.env` file
2. **Set proper JWT secrets**
3. **Configure CORS origins**
4. **Use external PostgreSQL** if needed
5. **Set up SSL/TLS termination**
6. **Configure proper logging**
7. **Use Docker secrets** for sensitive data

## API Endpoints

Once running, the API will be available at:

- **Health Check**: `GET /health`
- **Authentication**: `POST /api/auth/login`, `POST /api/auth/register`
- **Products**: `GET /api/products`, `POST /api/products`
- **Categories**: `GET /api/categories`
- **Reviews**: `GET /api/reviews`, `POST /api/reviews`
- **Upload**: `POST /api/upload`, `POST /api/upload/profile-picture`

## Support

For Docker-related issues:

1. Check Docker logs: `docker-compose logs`
2. Verify service status: `docker-compose ps`
3. Test health checks: `curl http://localhost:3001/health`
4. Check database connectivity: `docker-compose exec postgres pg_isready`