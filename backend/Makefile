# RentHub Backend Docker Makefile
# Provides convenient commands for Docker operations

.PHONY: help build up down logs shell migrate seed clean restart dev prod test-db

# Default target
help:
	@echo "RentHub Backend Docker Commands:"
	@echo ""
	@echo "Development:"
	@echo "  dev          Start development environment"
	@echo "  dev-logs      View development logs"
	@echo "  dev-shell     Access development container shell"
	@echo "  dev-migrate   Run migrations in development"
	@echo "  dev-seed      Run seeds in development"
	@echo ""
	@echo "Production:"
	@echo "  prod         Start production environment"
	@echo "  prod-logs     View production logs"
	@echo "  prod-shell    Access production container shell"
	@echo "  prod-migrate  Run migrations in production"
	@echo "  prod-seed     Run seeds in production"
	@echo ""
	@echo "General:"
	@echo "  build        Build Docker images"
	@echo "  clean        Clean up containers and volumes"
	@echo "  restart      Restart services"
	@echo "  health       Check service health"
	@echo "  test-db      Test database connection"

# Development commands
dev:
	@echo "Starting development environment..."
	docker-compose -f docker-compose.dev.yml up -d
	@echo "Development environment started!"
	@echo "Backend: http://localhost:3002"
	@echo "PostgreSQL: localhost:5433"

dev-logs:
	docker-compose -f docker-compose.dev.yml logs -f

dev-shell:
	docker-compose -f docker-compose.dev.yml exec backend-dev sh

dev-migrate:
	docker-compose -f docker-compose.dev.yml exec backend-dev npm run migrate

dev-seed:
	docker-compose -f docker-compose.dev.yml exec backend-dev npm run seed

dev-down:
	docker-compose -f docker-compose.dev.yml down

# Production commands
prod:
	@echo "Starting production environment..."
	docker-compose up -d
	@echo "Production environment started!"
	@echo "Backend: http://localhost:3001"
	@echo "PostgreSQL: localhost:5432"

prod-logs:
	docker-compose logs -f

prod-shell:
	docker-compose exec backend sh

prod-migrate:
	docker-compose exec backend npm run migrate

prod-seed:
	docker-compose exec backend npm run seed

prod-down:
	docker-compose down

# General commands
build:
	@echo "Building Docker images..."
	docker-compose build

clean:
	@echo "Cleaning up containers and volumes..."
	docker-compose -f docker-compose.dev.yml down -v
	docker-compose down -v
	docker system prune -f
	@echo "Cleanup complete!"

restart:
	@echo "Restarting services..."
	docker-compose restart

health:
	@echo "Checking service health..."
	@echo "Backend Health:"
	@curl -s http://localhost:3001/health || echo "Backend not responding"
	@echo ""
	@echo "PostgreSQL Health:"
	@docker-compose exec postgres pg_isready -U postgres || echo "PostgreSQL not responding"

test-db:
	@echo "Testing database connection..."
	docker-compose exec backend node -e "\
		const db = require('./src/config/database'); \
		db.raw('SELECT 1').then(() => { \
			console.log('✅ Database connection OK'); \
			process.exit(0); \
		}).catch(err => { \
			console.error('❌ Database connection failed:', err.message); \
			process.exit(1); \
		});"

# Database operations
db-backup:
	@echo "Creating database backup..."
	docker-compose exec postgres pg_dump -U postgres renthub_db > backup_$(shell date +%Y%m%d_%H%M%S).sql
	@echo "Backup created!"

db-restore:
	@echo "Restoring database from backup..."
	@read -p "Enter backup filename: " backup_file; \
	docker-compose exec -T postgres psql -U postgres renthub_db < $$backup_file
	@echo "Database restored!"

# Setup commands
setup:
	@echo "Setting up RentHub Backend..."
	@if [ ! -f .env ]; then \
		cp env.example .env; \
		echo "Created .env file from template. Please edit it with your values."; \
	fi
	@echo "Setup complete!"

setup-dev: setup
	@echo "Setting up development environment..."
	make dev
	sleep 10
	make dev-migrate
	make dev-seed
	@echo "Development setup complete!"

setup-prod: setup
	@echo "Setting up production environment..."
	make prod
	sleep 10
	make prod-migrate
	make prod-seed
	@echo "Production setup complete!"

# Debug commands
debug-env:
	@echo "Environment variables in container:"
	docker-compose exec backend env | grep -E "(DB_|NODE_ENV|PORT)"

debug-network:
	@echo "Network connectivity test:"
	docker-compose exec backend ping -c 3 postgres

debug-logs:
	@echo "Recent logs:"
	docker-compose logs --tail=50 backend