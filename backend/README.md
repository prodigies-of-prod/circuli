# RentHub Backend API

A comprehensive backend API for RentHub - Equipment Rental Platform built with Node.js, Express.js, and PostgreSQL.

## 🚀 Features

- **User Authentication**: JWT-based authentication with registration and login
- **Product Management**: CRUD operations for rental products
- **Category System**: Organized product categorization
- **Location-based Search**: Find products near you
- **Image Upload**: Cloudinary integration for product images
- **Reviews & Ratings**: User feedback system
- **Rental Management**: Booking and rental tracking
- **Security**: Rate limiting, CORS, Helmet security headers
- **Database**: PostgreSQL with Knex.js query builder

## 📋 Prerequisites

- Node.js (v16 or higher)
- PostgreSQL (v12 or higher)
- npm or yarn

## 🛠️ Installation

1. **Clone and navigate to backend directory**
   ```bash
   cd rentHub-backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp env.example .env
   ```
   
   Update the `.env` file with your configuration:
   ```env
   PORT=3001
   NODE_ENV=development
   
   # Database Configuration
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=renthub_db
   DB_USER=postgres
   DB_PASSWORD=your_password
   
   # JWT Configuration
   JWT_SECRET=your_super_secret_jwt_key_here
   JWT_EXPIRES_IN=7d
   
   # Cloudinary Configuration (optional)
   CLOUDINARY_CLOUD_NAME=your_cloud_name
   CLOUDINARY_API_KEY=your_api_key
   CLOUDINARY_API_SECRET=your_api_secret
   
   # CORS Configuration
   FRONTEND_URL=http://localhost:8081
   ```

4. **Set up PostgreSQL database**
   ```bash
   # Create database
   createdb renthub_db
   
   # Run migrations
   npm run migrate
   
   # Seed sample data
   npm run seed
   ```

5. **Start the development server**
   ```bash
   npm run dev
   ```

The API will be available at `http://localhost:3001`

## 📚 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `GET /api/auth/profile` - Get user profile (protected)
- `PUT /api/auth/profile` - Update user profile (protected)
- `PUT /api/auth/change-password` - Change password (protected)

### Products
- `GET /api/products` - Get all products (with filters)
- `GET /api/products/featured` - Get featured products
- `GET /api/products/:id` - Get product by ID
- `GET /api/products/:id/availability` - Check product availability
- `POST /api/products` - Create new product (protected)
- `PUT /api/products/:id` - Update product (protected)
- `DELETE /api/products/:id` - Delete product (protected)

### Categories
- `GET /api/categories` - Get all categories
- `GET /api/categories/:id` - Get category by ID

### Health Check
- `GET /health` - API health status

## 🔧 Database Schema

### Users Table
- `id` (UUID, Primary Key)
- `email` (String, Unique)
- `password_hash` (String)
- `first_name` (String)
- `last_name` (String)
- `phone` (String, Optional)
- `profile_image_url` (String, Optional)
- `is_verified` (Boolean)
- `is_active` (Boolean)
- `created_at`, `updated_at` (Timestamps)

### Categories Table
- `id` (UUID, Primary Key)
- `name` (String)
- `slug` (String, Unique)
- `icon` (String, Optional)
- `description` (Text, Optional)
- `is_active` (Boolean)

### Products Table
- `id` (UUID, Primary Key)
- `owner_id` (UUID, Foreign Key to Users)
- `category_id` (UUID, Foreign Key to Categories)
- `name` (String)
- `description` (Text, Optional)
- `daily_rate` (Decimal)
- `security_deposit` (Decimal, Optional)
- `condition` (String: excellent, good, fair, poor)
- `images` (JSON Array)
- `specifications` (JSON Object)
- `location` (JSON Object)
- `latitude`, `longitude` (Decimal)
- `is_available` (Boolean)
- `is_featured` (Boolean)
- `rating` (Decimal)
- `review_count` (Integer)

### Rentals Table
- `id` (UUID, Primary Key)
- `product_id` (UUID, Foreign Key to Products)
- `renter_id` (UUID, Foreign Key to Users)
- `owner_id` (UUID, Foreign Key to Users)
- `start_date`, `end_date` (Date)
- `duration_days` (Integer)
- `daily_rate`, `total_amount` (Decimal)
- `security_deposit` (Decimal, Optional)
- `status` (String: pending, confirmed, active, completed, cancelled)
- `notes` (Text, Optional)

### Reviews Table
- `id` (UUID, Primary Key)
- `product_id` (UUID, Foreign Key to Products)
- `rental_id` (UUID, Foreign Key to Rentals)
- `reviewer_id` (UUID, Foreign Key to Users)
- `reviewee_id` (UUID, Foreign Key to Users)
- `rating` (Integer, 1-5)
- `comment` (Text, Optional)
- `review_type` (String: product, owner, renter)

## 🔐 Authentication

The API uses JWT (JSON Web Tokens) for authentication. Include the token in the Authorization header:

```
Authorization: Bearer <your_jwt_token>
```

## 📝 Example Usage

### Register a new user
```bash
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123",
    "first_name": "John",
    "last_name": "Doe",
    "phone": "+91-9876543210"
  }'
```

### Get products with filters
```bash
curl -X GET "http://localhost:3001/api/products?category_id=<category_id>&search=camera&min_price=100&max_price=1000&latitude=12.9716&longitude=77.5946&radius=5"
```

### Create a new product (authenticated)
```bash
curl -X POST http://localhost:3001/api/products \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <your_jwt_token>" \
  -d '{
    "name": "Canon EOS R5",
    "description": "Professional camera",
    "category_id": "<category_id>",
    "daily_rate": 850.00,
    "security_deposit": 5000.00,
    "condition": "excellent",
    "location": {
      "address": "MG Road, Bengaluru",
      "city": "Bengaluru",
      "state": "Karnataka"
    },
    "latitude": 12.9716,
    "longitude": 77.5946
  }'
```

## 🧪 Testing

Run the test suite:
```bash
npm test
```

## 📦 Production Deployment

1. Set `NODE_ENV=production` in your environment variables
2. Use a production PostgreSQL database
3. Set up proper SSL certificates
4. Configure reverse proxy (nginx)
5. Use PM2 for process management

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License.
